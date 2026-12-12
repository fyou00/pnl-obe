from decimal import Decimal
from uuid import uuid4

from sqlalchemy import select

from app.core.security import create_access_token
from app.models import (
    CPMK,
    InstrumenPenilaian,
    KelasMK,
    KelasPeriode,
    NilaiMahasiswa,
    PeriodeAkademik,
    RancanganPenilaian,
    SubCPMK,
    User,
)


def _auth(user: User, settings) -> dict[str, str]:
    return {"Authorization": "Bearer " + create_access_token(user, settings)}


def _setup_full_four_kind_instruments(db, dataset):
    """Ensure the dataset design has all 4 fixed kinds (Tugas 10, Kuis 15, UTS 35, UAS 40)."""
    design = dataset["design"]
    cpmk = db.scalar(select(CPMK).where(CPMK.rancangan_id == design.id))
    sub1 = db.get(SubCPMK, dataset["instrument"].sub_cpmk_id)

    sub2 = SubCPMK(
        cpmk_id=cpmk.id,
        kode_sub="SUB-1.2",
        deskripsi="Mampu menerapkan class dan objek pada Java",
    )
    db.add(sub2)
    db.flush()

    # Existing dataset instrument is Tugas; adjust its weight to 10.00 and add Kuis/UTS/UAS
    dataset["instrument"].jenis_instrumen = "Tugas"
    dataset["instrument"].bobot_persentase = Decimal("10.00")
    db.add_all(
        [
            InstrumenPenilaian(
                sub_cpmk_id=sub2.id,
                nama_instrumen="Kuis 1",
                jenis_instrumen="Kuis",
                bobot_persentase=Decimal("15.00"),
            ),
            InstrumenPenilaian(
                sub_cpmk_id=sub1.id,
                nama_instrumen="UTS",
                jenis_instrumen="UTS",
                bobot_persentase=Decimal("35.00"),
            ),
            InstrumenPenilaian(
                sub_cpmk_id=sub2.id,
                nama_instrumen="UAS",
                jenis_instrumen="UAS",
                bobot_persentase=Decimal("40.00"),
            ),
        ]
    )
    db.commit()
    return sub1, sub2


def _sample_payload(sub1_id, sub2_id):
    return {
        "kode_dokumen": "RPS-TI-24101",
        "rumpun_mk": "Pemrograman & Rekayasa Perangkat Lunak",
        "jenis_mk": "Teori & Praktek",
        "tanggal_penyusunan": "2026-09-01",
        "ketua_rmk_nama": "Dr. Koordinator RMK",
        "ketua_prodi_nama": "M. Khadafi, S.T., M.T.",
        "deskripsi_singkat": "Mata kuliah membahas konsep PBO menggunakan Java.",
        "bahan_kajian": [
            "Konsep dan struktur pemrograman berorientasi objek",
            "Class, objek, inheritance, dan polimorfisme pada Java",
        ],
        "pustaka_utama": ["Deitel & Deitel, Java How to Program, 11th Ed."],
        "pustaka_pendukung": ["Modul JENI Pemrograman Berorientasi Objek"],
        "mata_kuliah_syarat": "Algoritma dan Pemrograman Dasar",
        "pertemuan": [
            {
                "minggu_mulai": 1,
                "minggu_selesai": 3,
                "tipe_pertemuan": "Reguler",
                "sub_cpmk_id": str(sub1_id),
                "indikator": [
                    "1.1 Ketepatan menjelaskan konsep PBO",
                    "1.2 Ketepatan menyusun struktur program dasar",
                ],
                "kriteria_bentuk": "Rubrik ringkasan & latihan terstruktur",
                "metode_scl": ["Small Group Discussion", "Discovery Learning"],
                "pengalaman_belajar_luring": "Kuliah interaktif dan latihan kelas",
                "estimasi_waktu": "TM: 2x50 menit, BT: 2x60 menit",
                "media_daring": "Google Classroom, Modul JENI",
                "materi_pembelajaran": "Pengantar PBO dan struktur kontrol [Pustaka 1]",
            },
            {
                "minggu_mulai": 4,
                "minggu_selesai": 7,
                "tipe_pertemuan": "Reguler",
                "sub_cpmk_id": str(sub1_id),
                "indikator": ["1.3 Ketepatan menulis fungsi dan modularisasi"],
                "kriteria_bentuk": "Unjuk kerja koding",
                "metode_scl": ["Problem Based Learning"],
                "pengalaman_belajar_luring": "Studi kasus mini di laboratorium",
                "estimasi_waktu": "TM: 2x50 menit",
                "media_daring": "Google Classroom",
                "materi_pembelajaran": "Modularisasi dan abstraksi [Pustaka 1]",
            },
            {
                "minggu_mulai": 8,
                "minggu_selesai": 8,
                "tipe_pertemuan": "UTS",
                "kemampuan_akhir": "Evaluasi Tengah Semester / Ujian Tengah Semester",
            },
            {
                "minggu_mulai": 9,
                "minggu_selesai": 15,
                "tipe_pertemuan": "Reguler",
                "sub_cpmk_id": str(sub2_id),
                "indikator": ["2.1 Ketepatan menerapkan class dan objek"],
                "kriteria_bentuk": "Laporan praktikum & kuis",
                "metode_scl": ["Project Based Learning"],
                "pengalaman_belajar_luring": "Membangun aplikasi mini berbasis PBO",
                "estimasi_waktu": "TM: 2x50 menit, Praktikum: 2x170 menit",
                "media_daring": "GitHub Classroom, Modul JENI",
                "materi_pembelajaran": "Class, objek, inheritance, polimorfisme [Pustaka 1, 2]",
            },
            {
                "minggu_mulai": 16,
                "minggu_selesai": 16,
                "tipe_pertemuan": "UAS",
                "kemampuan_akhir": "Evaluasi Akhir Semester / Ujian Akhir Semester",
            },
        ],
    }


def test_rps_upsert_auto_weight_and_edit_allowed_after_grades(client, db, dataset, settings):
    sub1, sub2 = _setup_full_four_kind_instruments(db, dataset)
    dosen_headers = _auth(dataset["dosen"], settings)
    design_id = dataset["design"].id

    # Default GET before first save returns starter template with auto weights
    initial = client.get(f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers)
    assert initial.status_code == 200, initial.text
    init_body = initial.json()
    assert init_body["tersimpan"] is False
    assert init_body["status_rps"] == "Draft"
    assert init_body["dapat_diedit"] is True
    assert init_body["dapat_diajukan"] is False
    assert len(init_body["cpl_dibebankan"]) >= 1
    assert Decimal(init_body["total_bobot_rancangan"]) == Decimal("100.00")

    # Save full RPS where sub1 (Tugas 10%) is referenced by 2 Reguler rows -> 5.00% each
    payload = _sample_payload(sub1.id, sub2.id)
    saved = client.put(f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers, json=payload)
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["tersimpan"] is True
    assert body["kode_dokumen"] == "RPS-TI-24101"
    assert body["dapat_diajukan"] is True
    assert [row["minggu_label"] for row in body["pertemuan"]] == ["1-3", "4-7", "8", "9-15", "16"]
    assert [Decimal(row["bobot_penilaian"]) for row in body["pertemuan"]] == [
        Decimal("5.00"),
        Decimal("5.00"),
        Decimal("35.00"),
        Decimal("15.00"),
        Decimal("40.00"),
    ]
    assert Decimal(body["total_bobot_pertemuan"]) == Decimal("100.00")

    # Input a grade -> assessment structure freezes, but RPS narrative stays editable (Q2 Opsi A)
    db.add(
        NilaiMahasiswa(
            instrumen_id=dataset["instrument"].id,
            kelas_mk_id=dataset["course_a"].id,
            mahasiswa_id=dataset["mahasiswa"].id,
            nilai_mentah=Decimal("85.00"),
            diubah_oleh=dataset["dosen"].id,
        )
    )
    db.commit()

    payload["pustaka_pendukung"].append("Oracle Java SE Official Tutorials")
    edited_after_grade = client.put(
        f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers, json=payload
    )
    assert edited_after_grade.status_code == 200, edited_after_grade.text
    assert edited_after_grade.json()["ada_nilai"] is True
    assert len(edited_after_grade.json()["pustaka_pendukung"]) == 2


def test_rps_validation_rejects_overlap_and_foreign_sub_cpmk(client, db, dataset, settings):
    sub1, sub2 = _setup_full_four_kind_instruments(db, dataset)
    dosen_headers = _auth(dataset["dosen"], settings)
    design_id = dataset["design"].id

    # Overlapping week 3
    bad_overlap = _sample_payload(sub1.id, sub2.id)
    bad_overlap["pertemuan"][1]["minggu_mulai"] = 3
    resp = client.put(f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers, json=bad_overlap)
    assert resp.status_code == 422

    # Duplicate UTS row
    bad_uts = _sample_payload(sub1.id, sub2.id)
    bad_uts["pertemuan"][1]["tipe_pertemuan"] = "UTS"
    resp = client.put(f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers, json=bad_uts)
    assert resp.status_code == 422

    # Foreign / unknown Sub-CPMK UUID
    bad_sub = _sample_payload(uuid4(), sub2.id)
    resp = client.put(f"/api/v1/rancangan/{design_id}/rps", headers=dosen_headers, json=bad_sub)
    assert resp.status_code == 404


def test_rps_approval_workflow_rbac_and_pdf_export(client, db, dataset, settings):
    sub1, sub2 = _setup_full_four_kind_instruments(db, dataset)
    dosen_headers = _auth(dataset["dosen"], settings)
    admin_headers = _auth(dataset["admin"], settings)
    mhs_headers = _auth(dataset["mahasiswa"], settings)
    other_mhs_headers = _auth(dataset["other_student"], settings)
    design_id = dataset["design"].id
    period_id = dataset["period"].id
    course_a_id = dataset["course_a"].id

    # Save draft RPS
    resp = client.put(
        f"/api/v1/rancangan/{design_id}/rps",
        headers=dosen_headers,
        json=_sample_payload(sub1.id, sub2.id),
    )
    assert resp.status_code == 200

    # Dosen submits for Kaprodi approval
    submitted = client.post(f"/api/v1/rancangan/{design_id}/rps/ajukan", headers=dosen_headers)
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["status_rps"] == "Diajukan"

    # Admin lists period RPS
    listed = client.get(
        f"/api/v1/periode-akademik/{period_id}/rps",
        headers=admin_headers,
        params={"status_rps": "Diajukan"},
    )
    assert listed.status_code == 200, listed.text
    assert len(listed.json()) == 1
    assert listed.json()[0]["status_rps"] == "Diajukan"

    # Admin requests revision without note -> 422
    no_note = client.post(
        f"/api/v1/rancangan/{design_id}/rps/tinjau",
        headers=admin_headers,
        json={"aksi": "minta_revisi"},
    )
    assert no_note.status_code == 422

    # Admin requests revision with note -> Perlu Revisi
    rev = client.post(
        f"/api/v1/rancangan/{design_id}/rps/tinjau",
        headers=admin_headers,
        json={"aksi": "minta_revisi", "catatan_revisi": "Lengkapi pustaka utama 5 tahun terakhir"},
    )
    assert rev.status_code == 200, rev.text
    assert rev.json()["status_rps"] == "Perlu Revisi"
    assert rev.json()["catatan_revisi"] == "Lengkapi pustaka utama 5 tahun terakhir"

    # Dosen re-submits, then Admin approves -> Disahkan
    assert (
        client.post(f"/api/v1/rancangan/{design_id}/rps/ajukan", headers=dosen_headers).status_code
        == 200
    )
    approved = client.post(
        f"/api/v1/rancangan/{design_id}/rps/tinjau",
        headers=admin_headers,
        json={"aksi": "sahkan"},
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status_rps"] == "Disahkan"
    assert approved.json()["disahkan_oleh"] == str(dataset["admin"].id)

    # Once Disahkan, lecturer edit is blocked (409)
    blocked = client.put(
        f"/api/v1/rancangan/{design_id}/rps",
        headers=dosen_headers,
        json=_sample_payload(sub1.id, sub2.id),
    )
    assert blocked.status_code == 409

    # RBAC: Mahasiswa cannot hit /rancangan/{id}/rps directly (403)
    assert client.get(f"/api/v1/rancangan/{design_id}/rps", headers=mhs_headers).status_code == 403

    # Enrolled Mahasiswa CAN read /kelas-mk/{id}/rps & download PDF
    mhs_rps = client.get(f"/api/v1/kelas-mk/{course_a_id}/rps", headers=mhs_headers)
    assert mhs_rps.status_code == 200, mhs_rps.text
    assert mhs_rps.json()["status_rps"] == "Disahkan"
    assert mhs_rps.json()["dapat_diedit"] is False

    mhs_pdf = client.get(f"/api/v1/kelas-mk/{course_a_id}/rps/pdf", headers=mhs_headers)
    assert mhs_pdf.status_code == 200
    assert mhs_pdf.headers["content-type"] == "application/pdf"
    assert mhs_pdf.content.startswith(b"%PDF-1.4")

    # Non-enrolled Mahasiswa gets 404
    assert (
        client.get(f"/api/v1/kelas-mk/{course_a_id}/rps", headers=other_mhs_headers).status_code
        == 404
    )

    # Dosen & Admin PDF download works
    dosen_pdf = client.get(f"/api/v1/rancangan/{design_id}/rps/pdf", headers=dosen_headers)
    assert dosen_pdf.status_code == 200
    assert dosen_pdf.content.startswith(b"%PDF-1.4")
    admin_pdf = client.get(f"/api/v1/rancangan/{design_id}/rps/pdf", headers=admin_headers)
    assert admin_pdf.status_code == 200


def test_copy_design_clones_rps_as_fresh_draft(client, db, dataset, settings):
    sub1, sub2 = _setup_full_four_kind_instruments(db, dataset)
    dosen_headers = _auth(dataset["dosen"], settings)
    admin_headers = _auth(dataset["admin"], settings)
    source_id = dataset["design"].id

    # Save & approve source RPS
    assert (
        client.put(
            f"/api/v1/rancangan/{source_id}/rps",
            headers=dosen_headers,
            json=_sample_payload(sub1.id, sub2.id),
        ).status_code
        == 200
    )
    assert (
        client.post(f"/api/v1/rancangan/{source_id}/rps/ajukan", headers=dosen_headers).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/rancangan/{source_id}/rps/tinjau",
            headers=admin_headers,
            json={"aksi": "sahkan"},
        ).status_code
        == 200
    )

    # Create target empty design in next academic year
    next_period = PeriodeAkademik(prodi_id=dataset["prodi"].id, tahun_mulai=2028, semester="Ganjil")
    db.add(next_period)
    db.flush()
    next_class = KelasPeriode(
        periode_id=next_period.id,
        angkatan_id=dataset["angkatan"].id,
        kode_kelas="A",
        semester_studi=1,
    )
    target = RancanganPenilaian(
        periode_id=next_period.id,
        kurikulum_mk_id=dataset["kurikulum_mk"].id,
        dosen_id=dataset["dosen"].id,
    )
    db.add_all([next_class, target])
    db.flush()
    db.add(
        KelasMK(
            kelas_periode_id=next_class.id,
            kurikulum_mk_id=target.kurikulum_mk_id,
            rancangan_id=target.id,
        )
    )
    db.commit()

    # Copy design
    copied = client.post(
        f"/api/v1/rancangan-penilaian/{target.id}/salin",
        headers=dosen_headers,
        json={"sumber_rancangan_id": str(source_id)},
    )
    assert copied.status_code == 200, copied.text

    # Target RPS should be cloned, reset to Draft, and linked to newly-created Sub-CPMK UUIDs
    target_rps = client.get(f"/api/v1/rancangan/{target.id}/rps", headers=dosen_headers)
    assert target_rps.status_code == 200, target_rps.text
    tb = target_rps.json()
    assert tb["tersimpan"] is True
    assert tb["status_rps"] == "Draft"
    assert tb["disahkan_oleh"] is None
    assert tb["kode_dokumen"] == "RPS-TI-24101"
    assert len(tb["pertemuan"]) == 5
    new_sub_ids = {s["id"] for s in tb["sub_cpmk_tersedia"]}
    assert str(sub1.id) not in new_sub_ids
    for row in tb["pertemuan"]:
        if row["tipe_pertemuan"] == "Reguler":
            assert row["sub_cpmk_id"] in new_sub_ids
    assert Decimal(tb["total_bobot_pertemuan"]) == Decimal("100.00")
