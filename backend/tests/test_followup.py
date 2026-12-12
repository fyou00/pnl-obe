from sqlalchemy import select

from app.core.security import create_access_token
from app.models import CPMK, AuditLog, NilaiMahasiswa


def auth(dataset, settings, role="dosen"):
    return {"Authorization": "Bearer " + create_access_token(dataset[role], settings)}


def test_followup_end_to_end_with_notifications_and_grade_update(client, dataset, settings, db):
    course_id = dataset["course_a"].id
    student_id = dataset["mahasiswa"].id
    cpmk = db.scalar(select(CPMK).where(CPMK.rancangan_id == dataset["design"].id))
    cpmk_id = cpmk.id
    instrument_id = dataset["instrument"].id

    # 1. Seed initial low grade (45.00)
    grade_res = client.put(
        f"/api/v1/kelas-mk/{course_id}/nilai",
        json={
            "items": [
                {
                    "instrumen_id": str(instrument_id),
                    "mahasiswa_id": str(student_id),
                    "nilai_mentah": "45.00",
                }
            ]
        },
        headers=auth(dataset, settings, "dosen"),
    )
    assert grade_res.status_code == 200, grade_res.text

    # 2. Lecturer creates follow-up assignment targeting that CPMK + instrument
    create_res = client.post(
        f"/api/v1/kelas-mk/{course_id}/tindak-lanjut",
        json={
            "mahasiswa_id": str(student_id),
            "cpmk_id": str(cpmk_id),
            "instrumen_id": str(instrument_id),
            "judul": "Tugas Perbaikan CPMK-1",
            "instruksi": "Kerjakan ulang studi kasus normalisasi dan unggah link dokumen.",
            "tautan_referensi": "https://drive.google.com/file/d/contoh",
        },
        headers=auth(dataset, settings, "dosen"),
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    assert created["status"] == "Dikirim"
    assert created["nilai_sebelum"] == "45.00"
    assert created["nilai_sesudah"] is None
    assert created["kode_cpmk"] == cpmk.kode_cpmk
    assert created["instrumen_nama"] == dataset["instrument"].nama_instrumen

    # 3. Student receives unread notification
    notif_mhs = client.get("/api/v1/notifikasi", headers=auth(dataset, settings, "mahasiswa"))
    assert notif_mhs.status_code == 200
    feed = notif_mhs.json()
    assert feed["unread_count"] == 1
    assert feed["items"][0]["jenis"] == "tindak_lanjut_baru"
    assert feed["items"][0]["dibaca"] is False

    # Mark single notification read
    read_res = client.patch(
        f"/api/v1/notifikasi/{feed['items'][0]['id']}/baca",
        headers=auth(dataset, settings, "mahasiswa"),
    )
    assert read_res.status_code == 200
    assert read_res.json()["dibaca"] is True

    # 4. Student lists own follow-ups and submits link + note
    list_mhs = client.get(
        "/api/v1/mahasiswa/tindak-lanjut",
        headers=auth(dataset, settings, "mahasiswa"),
    )
    assert list_mhs.status_code == 200
    assert len(list_mhs.json()) == 1

    submit_res = client.post(
        f"/api/v1/mahasiswa/tindak-lanjut/{created['id']}/serahkan",
        json={
            "tautan_hasil": "https://github.com/mahasiswa/perbaikan-cpmk1",
            "catatan_mahasiswa": "Sudah saya perbaiki bagian ERD dan query join.",
        },
        headers=auth(dataset, settings, "mahasiswa"),
    )
    assert submit_res.status_code == 200, submit_res.text
    submitted = submit_res.json()
    assert submitted["status"] == "Diserahkan"
    assert submitted["tautan_hasil"] == "https://github.com/mahasiswa/perbaikan-cpmk1"
    assert submitted["waktu_serah"] is not None

    # 5. Lecturer receives unread notification of submission
    notif_dosen = client.get("/api/v1/notifikasi", headers=auth(dataset, settings, "dosen"))
    assert notif_dosen.status_code == 200
    assert notif_dosen.json()["unread_count"] == 1
    assert notif_dosen.json()["items"][0]["jenis"] == "tindak_lanjut_diserahkan"

    # Mark all read for lecturer
    mark_all = client.post(
        "/api/v1/notifikasi/baca-semua", headers=auth(dataset, settings, "dosen")
    )
    assert mark_all.status_code == 200
    assert (
        client.get("/api/v1/notifikasi", headers=auth(dataset, settings, "dosen")).json()[
            "unread_count"
        ]
        == 0
    )

    # 6. Lecturer reviews and updates instrument score to 78.50
    review_res = client.patch(
        f"/api/v1/tindak-lanjut/{created['id']}/review",
        json={
            "nilai_sesudah": "78.50",
            "catatan_dosen": "Perbaikan sudah tepat, nilai diperbarui.",
        },
        headers=auth(dataset, settings, "dosen"),
    )
    assert review_res.status_code == 200, review_res.text
    reviewed = review_res.json()
    assert reviewed["status"] == "Selesai"
    assert reviewed["nilai_sebelum"] == "45.00"
    assert reviewed["nilai_sesudah"] == "78.50"
    assert reviewed["waktu_review"] is not None

    # Verify NilaiMahasiswa updated atomically + audited
    grade_row = db.scalar(
        select(NilaiMahasiswa).where(
            NilaiMahasiswa.kelas_mk_id == course_id,
            NilaiMahasiswa.mahasiswa_id == student_id,
            NilaiMahasiswa.instrumen_id == instrument_id,
        )
    )
    assert grade_row is not None
    assert format(grade_row.nilai_mentah, ".2f") == "78.50"

    audit_entries = list(
        db.scalars(select(AuditLog).where(AuditLog.entitas == "tindak_lanjut_nilai"))
    )
    assert len(audit_entries) == 3  # create, submit, review

    # Student gets review notification
    notif_mhs_after = client.get(
        "/api/v1/notifikasi", headers=auth(dataset, settings, "mahasiswa")
    ).json()
    assert notif_mhs_after["unread_count"] == 1
    assert notif_mhs_after["items"][0]["jenis"] == "tindak_lanjut_selesai"
    assert "78,50" in notif_mhs_after["items"][0]["pesan"]


def test_followup_rbac_validation_and_period_lock(client, dataset, settings, db):
    course_id = dataset["course_a"].id
    student_id = dataset["mahasiswa"].id
    cpmk = db.scalar(select(CPMK).where(CPMK.rancangan_id == dataset["design"].id))
    cpmk_id = cpmk.id
    instrument_id = dataset["instrument"].id

    # Reject javascript: URL
    bad_url = client.post(
        f"/api/v1/kelas-mk/{course_id}/tindak-lanjut",
        json={
            "mahasiswa_id": str(student_id),
            "cpmk_id": str(cpmk_id),
            "judul": "Test XSS",
            "instruksi": "Instruksi",
            "tautan_referensi": "javascript:alert(1)",
        },
        headers=auth(dataset, settings, "dosen"),
    )
    assert bad_url.status_code == 422

    # Student cannot create follow-up
    forbidden_create = client.post(
        f"/api/v1/kelas-mk/{course_id}/tindak-lanjut",
        json={
            "mahasiswa_id": str(student_id),
            "cpmk_id": str(cpmk_id),
            "judul": "Unauthorized",
            "instruksi": "Instruksi",
        },
        headers=auth(dataset, settings, "mahasiswa"),
    )
    assert forbidden_create.status_code == 403

    # Create valid follow-up
    created = client.post(
        f"/api/v1/kelas-mk/{course_id}/tindak-lanjut",
        json={
            "mahasiswa_id": str(student_id),
            "cpmk_id": str(cpmk_id),
            "instrumen_id": str(instrument_id),
            "judul": "Tugas Tambahan 2",
            "instruksi": "Ringkas materi CPMK-1.",
        },
        headers=auth(dataset, settings, "dosen"),
    ).json()

    # Empty submission rejected
    empty_submit = client.post(
        f"/api/v1/mahasiswa/tindak-lanjut/{created['id']}/serahkan",
        json={"tautan_hasil": "   ", "catatan_mahasiswa": ""},
        headers=auth(dataset, settings, "mahasiswa"),
    )
    assert empty_submit.status_code == 422

    # Another student cannot view or submit this follow-up
    other_list = client.get(
        "/api/v1/mahasiswa/tindak-lanjut",
        headers=auth(dataset, settings, "other_student"),
    )
    assert other_list.status_code == 200
    assert other_list.json() == []

    other_submit = client.post(
        f"/api/v1/mahasiswa/tindak-lanjut/{created['id']}/serahkan",
        json={"catatan_mahasiswa": "Coba submit punya orang"},
        headers=auth(dataset, settings, "other_student"),
    )
    assert other_submit.status_code == 404

    # Close period -> blocks submit, review, cancel, create
    close_res = client.post(
        f"/api/v1/periode-akademik/{dataset['period'].id}/tutup",
        headers=auth(dataset, settings, "admin"),
    )
    assert close_res.status_code == 200

    assert (
        client.post(
            f"/api/v1/mahasiswa/tindak-lanjut/{created['id']}/serahkan",
            json={"catatan_mahasiswa": "Terlambat"},
            headers=auth(dataset, settings, "mahasiswa"),
        ).status_code
        == 409
    )
    assert (
        client.patch(
            f"/api/v1/tindak-lanjut/{created['id']}/review",
            json={"nilai_sesudah": "80.00"},
            headers=auth(dataset, settings, "dosen"),
        ).status_code
        == 409
    )
    assert (
        client.delete(
            f"/api/v1/tindak-lanjut/{created['id']}",
            headers=auth(dataset, settings, "dosen"),
        ).status_code
        == 409
    )
