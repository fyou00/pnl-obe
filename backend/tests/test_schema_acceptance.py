"""End-to-end integration tests explicitly covering SCHEMA.md §4 scenarios 1–12."""

from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select

from app.core.security import create_access_token
from app.models import (
    CPMK,
    MKCPL,
    AuditLog,
    InstrumenPenilaian,
    KelasMK,
    KelasPeriode,
    KurikulumMK,
    Mahasiswa,
    MahasiswaPeriode,
    MasterCPL,
    MataKuliah,
    NilaiMahasiswa,
    PeriodeAkademik,
    PesertaKelasMK,
    Prodi,
    RancanganPenilaian,
    User,
)
from app.services.seed import ensure_user


def _auth(user: User, settings) -> dict[str, str]:
    return {"Authorization": "Bearer " + create_access_token(user, settings)}


def test_s1_s2_labels_uuid_uniqueness_and_full_ae_package_with_k_statuses(
    client, dataset, settings, db, seed_config
):
    admin_headers = _auth(dataset["admin"], settings)
    dosen_headers = _auth(dataset["dosen"], settings)
    kur_id = str(dataset["angkatan"].kurikulum_id)
    cpl = db.scalar(select(MasterCPL).where(MasterCPL.kurikulum_id == UUID(kur_id)))
    assert cpl is not None

    # Add a 2nd semester-1 MK and a semester-5 MK while curriculum is Draft, then activate.
    mk_s1 = client.post(
        "/api/v1/mata-kuliah",
        json={"kode_mk": "TI002", "nama_mk": "Algoritma"},
        headers=admin_headers,
    )
    assert mk_s1.status_code == 201, mk_s1.text
    kmk_s1 = client.post(
        f"/api/v1/kurikulum/{kur_id}/mata-kuliah",
        json={"mk_id": mk_s1.json()["id"], "nama_mk": "Algoritma", "sks": 3, "semester": 1},
        headers=admin_headers,
    )
    assert kmk_s1.status_code == 201, kmk_s1.text
    assert (
        client.put(
            f"/api/v1/kurikulum/{kur_id}/mata-kuliah/{kmk_s1.json()['id']}/cpl",
            json={"items": [{"cpl_id": str(cpl.id)}]},
            headers=admin_headers,
        ).status_code
        == 200
    )

    mk_s5 = client.post(
        "/api/v1/mata-kuliah",
        json={"kode_mk": "TI501", "nama_mk": "Kecerdasan Buatan"},
        headers=admin_headers,
    )
    assert mk_s5.status_code == 201, mk_s5.text
    kmk_s5 = client.post(
        f"/api/v1/kurikulum/{kur_id}/mata-kuliah",
        json={"mk_id": mk_s5.json()["id"], "nama_mk": "Kecerdasan Buatan", "sks": 3, "semester": 5},
        headers=admin_headers,
    )
    assert kmk_s5.status_code == 201, kmk_s5.text
    assert (
        client.put(
            f"/api/v1/kurikulum/{kur_id}/mata-kuliah/{kmk_s5.json()['id']}/cpl",
            json={"items": [{"cpl_id": str(cpl.id)}]},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.post(f"/api/v1/kurikulum/{kur_id}/aktifkan", headers=admin_headers).status_code
        == 200
    )

    # Skenario 1: labels across cohorts/semesters + distinct UUIDs for matching labels.
    cohort_2024 = client.post(
        "/api/v1/angkatan",
        json={"tahun_masuk": 2024, "kurikulum_id": kur_id},
        headers=admin_headers,
    )
    assert cohort_2024.status_code == 201, cohort_2024.text
    a2024_id = cohort_2024.json()["id"]
    a2026_id = str(dataset["angkatan"].id)
    p2026_id = str(dataset["period"].id)

    c_2024_s5 = client.post(
        f"/api/v1/periode-akademik/{p2026_id}/kelas",
        json={"angkatan_id": a2024_id, "kode_kelas": "C", "semester_studi": 5},
        headers=admin_headers,
    )
    assert c_2024_s5.status_code == 201, c_2024_s5.text
    assert c_2024_s5.json()["label"] == "TI-3C"
    assert c_2024_s5.json()["tingkat"] == 3

    classes_2026: dict[str, dict] = {}
    for code in ["C", "D", "E", "K"]:
        res = client.post(
            f"/api/v1/periode-akademik/{p2026_id}/kelas",
            json={
                "angkatan_id": a2026_id,
                "kode_kelas": code,
                "semester_studi": None if code == "K" else 1,
            },
            headers=admin_headers,
        )
        assert res.status_code == 201, res.text
        classes_2026[code] = res.json()

    listed_2026 = client.get(
        f"/api/v1/periode-akademik/{p2026_id}/kelas?angkatan_id={a2026_id}",
        headers=admin_headers,
    )
    assert listed_2026.status_code == 200
    for row in listed_2026.json():
        classes_2026[row["kode_kelas"]] = row
        if row["kode_kelas"] == "K":
            assert row["label"] == "TI-K" and row["tingkat"] is None
        else:
            assert row["label"] == f"TI-1{row['kode_kelas']}" and row["tingkat"] == 1

    p2027_g = client.post(
        "/api/v1/periode-akademik",
        json={"tahun_mulai": 2027, "semester": "Ganjil"},
        headers=admin_headers,
    ).json()
    p2027_p = client.post(
        "/api/v1/periode-akademik",
        json={"tahun_mulai": 2027, "semester": "Genap"},
        headers=admin_headers,
    ).json()
    ti4a_s7 = client.post(
        f"/api/v1/periode-akademik/{p2027_g['id']}/kelas",
        json={"angkatan_id": a2024_id, "kode_kelas": "A", "semester_studi": 7},
        headers=admin_headers,
    )
    ti4a_s8 = client.post(
        f"/api/v1/periode-akademik/{p2027_p['id']}/kelas",
        json={"angkatan_id": a2024_id, "kode_kelas": "A", "semester_studi": 8},
        headers=admin_headers,
    )
    assert ti4a_s7.status_code == 201 and ti4a_s8.status_code == 201
    assert ti4a_s7.json()["label"] == "TI-4A" and ti4a_s7.json()["tingkat"] == 4
    assert ti4a_s8.json()["label"] == "TI-4A" and ti4a_s8.json()["tingkat"] == 4
    assert ti4a_s7.json()["id"] != ti4a_s8.json()["id"]

    cohort_2027 = client.post(
        "/api/v1/angkatan",
        json={"tahun_masuk": 2027, "kurikulum_id": kur_id},
        headers=admin_headers,
    ).json()
    ti1a_2027 = client.post(
        f"/api/v1/periode-akademik/{p2027_g['id']}/kelas",
        json={"angkatan_id": cohort_2027["id"], "kode_kelas": "A", "semester_studi": 1},
        headers=admin_headers,
    ).json()
    assert ti1a_2027["label"] == "TI-1A"
    assert ti1a_2027["id"] != classes_2026["A"]["id"]

    # Skenario 2: place Aktif students in B-E (A already has dataset["mahasiswa"]) + Cuti & Nonaktif in K.
    for code in ["B", "C", "D", "E"]:
        acc = ensure_user(
            db,
            dataset["prodi"],
            nama=f"Mahasiswa {code}",
            nim_nidn=f"S12-{code}",
            email=f"s12-{code.lower()}@example.com",
            password=seed_config.seed_mahasiswa_password,
            role="Mahasiswa",
        )
        db.commit()
        assert (
            client.post(
                f"/api/v1/angkatan/{a2026_id}/mahasiswa",
                json={"user_id": str(acc.id)},
                headers=admin_headers,
            ).status_code
            == 201
        )
        assert (
            client.post(
                f"/api/v1/periode-akademik/{p2026_id}/mahasiswa",
                json={
                    "mahasiswa_id": str(acc.id),
                    "kelas_periode_id": classes_2026[code]["id"],
                    "status": "Aktif",
                },
                headers=admin_headers,
            ).status_code
            == 201
        )

    k_students: dict[str, User] = {}
    for idx, status in enumerate(["Cuti", "Nonaktif"], start=1):
        acc = ensure_user(
            db,
            dataset["prodi"],
            nama=f"Mahasiswa {status}",
            nim_nidn=f"S12-K{idx}",
            email=f"s12-k{idx}@example.com",
            password=seed_config.seed_mahasiswa_password,
            role="Mahasiswa",
        )
        db.commit()
        assert (
            client.post(
                f"/api/v1/angkatan/{a2026_id}/mahasiswa",
                json={"user_id": str(acc.id)},
                headers=admin_headers,
            ).status_code
            == 201
        )
        assert (
            client.post(
                f"/api/v1/periode-akademik/{p2026_id}/mahasiswa",
                json={
                    "mahasiswa_id": str(acc.id),
                    "kelas_periode_id": classes_2026["K"]["id"],
                    "status": status,
                },
                headers=admin_headers,
            ).status_code
            == 201
        )
        k_students[status] = acc

    preview = client.get(
        f"/api/v1/periode-akademik/{p2026_id}/angkatan/{a2026_id}/paket",
        headers=admin_headers,
    )
    assert preview.status_code == 200, preview.text
    preview_json = preview.json()
    assert len(preview_json["kelas"]) == 5
    assert {c["kode_kelas"] for c in preview_json["kelas"]} == {"A", "B", "C", "D", "E"}
    assert len(preview_json["mata_kuliah"]) == 2
    assert len(preview_json["penugasan"]) == 10

    apply_res = client.post(
        f"/api/v1/periode-akademik/{p2026_id}/angkatan/{a2026_id}/paket/terapkan",
        json={
            "penugasan": [
                {
                    "kelas_periode_id": pair["kelas_periode_id"],
                    "kurikulum_mk_id": pair["kurikulum_mk_id"],
                    "dosen_id": str(dataset["dosen"].id),
                }
                for pair in preview_json["penugasan"]
            ]
        },
        headers=admin_headers,
    )
    assert apply_res.status_code == 200, apply_res.text
    assert apply_res.json()["total_kelas_mk"] == 10

    expected_kmks = {str(dataset["kurikulum_mk"].id), kmk_s1.json()["id"]}
    for code in ["A", "B", "C", "D", "E"]:
        kmk_ids = {
            str(row)
            for row in db.scalars(
                select(KelasMK.kurikulum_mk_id).where(
                    KelasMK.kelas_periode_id == UUID(classes_2026[code]["id"])
                )
            )
        }
        assert kmk_ids == expected_kmks

    # K class never receives KelasMK or PesertaKelasMK, and Cuti vs Nonaktif remain distinct.
    assert (
        db.scalar(
            select(KelasMK.id).where(KelasMK.kelas_periode_id == UUID(classes_2026["K"]["id"]))
        )
        is None
    )
    for status, acc in k_students.items():
        assert (
            db.scalar(
                select(PesertaKelasMK.kelas_mk_id).where(PesertaKelasMK.mahasiswa_id == acc.id)
            )
            is None
        )
        roster_row = client.get(
            f"/api/v1/periode-akademik/{p2026_id}/mahasiswa/{acc.id}",
            headers=admin_headers,
        )
        assert roster_row.status_code == 200
        assert roster_row.json()["status"] == status

    assert client.get("/api/v1/rancangan-penilaian", headers=dosen_headers).status_code == 200


def test_s3_cross_period_k_reactivation_preserves_history_and_blocks_repeat_mk(
    client, dataset, settings, db
):
    admin_headers = _auth(dataset["admin"], settings)
    dosen_headers = _auth(dataset["dosen"], settings)
    kur_id = str(dataset["angkatan"].kurikulum_id)
    assert (
        client.post(f"/api/v1/kurikulum/{kur_id}/aktifkan", headers=admin_headers).status_code
        == 200
    )

    p1_id = str(dataset["period"].id)
    course_a_id = str(dataset["course_a"].id)
    student_id = str(dataset["mahasiswa"].id)
    cohort_id = str(dataset["angkatan"].id)

    # Period 1 grade.
    grade_res = client.put(
        f"/api/v1/kelas-mk/{course_a_id}/nilai",
        json={
            "items": [
                {
                    "instrumen_id": str(dataset["instrument"].id),
                    "mahasiswa_id": student_id,
                    "nilai_mentah": "85.00",
                }
            ]
        },
        headers=dosen_headers,
    )
    assert grade_res.status_code == 200, grade_res.text
    student_count_before = db.scalar(select(func.count()).select_from(Mahasiswa))

    # Period 2: move student to TI-K Cuti.
    p2 = client.post(
        "/api/v1/periode-akademik",
        json={"tahun_mulai": 2026, "semester": "Genap"},
        headers=admin_headers,
    ).json()
    p2_k = client.post(
        f"/api/v1/periode-akademik/{p2['id']}/kelas",
        json={"angkatan_id": cohort_id, "kode_kelas": "K", "semester_studi": None},
        headers=admin_headers,
    ).json()
    assert (
        client.post(
            f"/api/v1/periode-akademik/{p2['id']}/mahasiswa",
            json={"mahasiswa_id": student_id, "kelas_periode_id": p2_k["id"], "status": "Cuti"},
            headers=admin_headers,
        ).status_code
        == 201
    )
    assert (
        client.get(
            f"/api/v1/periode-akademik/{p1_id}/mahasiswa/{student_id}", headers=admin_headers
        ).json()["status"]
        == "Aktif"
    )
    assert db.scalar(select(NilaiMahasiswa.nilai_mentah)) == Decimal("85.00")

    # Period 3: reactivate existing student on TI-2A without creating a duplicate Mahasiswa row.
    p3 = client.post(
        "/api/v1/periode-akademik",
        json={"tahun_mulai": 2027, "semester": "Ganjil"},
        headers=admin_headers,
    ).json()
    p3_a = client.post(
        f"/api/v1/periode-akademik/{p3['id']}/kelas",
        json={"angkatan_id": cohort_id, "kode_kelas": "A", "semester_studi": 3},
        headers=admin_headers,
    ).json()
    assert (
        client.post(
            f"/api/v1/periode-akademik/{p3['id']}/mahasiswa",
            json={"mahasiswa_id": student_id, "kelas_periode_id": p3_a["id"], "status": "Aktif"},
            headers=admin_headers,
        ).status_code
        == 201
    )
    assert db.scalar(select(func.count()).select_from(Mahasiswa)) == student_count_before
    assert (
        client.get(
            f"/api/v1/periode-akademik/{p1_id}/mahasiswa/{student_id}", headers=admin_headers
        ).json()["status"]
        == "Aktif"
    )
    assert (
        client.get(
            f"/api/v1/periode-akademik/{p2['id']}/mahasiswa/{student_id}", headers=admin_headers
        ).json()["status"]
        == "Cuti"
    )
    assert db.scalar(select(NilaiMahasiswa.nilai_mentah)) == Decimal("85.00")

    # Period 4: attempt applying package containing TI001 already taken by student -> 409 & clean rollback.
    p4 = client.post(
        "/api/v1/periode-akademik",
        json={"tahun_mulai": 2028, "semester": "Ganjil"},
        headers=admin_headers,
    ).json()
    p4_a = client.post(
        f"/api/v1/periode-akademik/{p4['id']}/kelas",
        json={"angkatan_id": cohort_id, "kode_kelas": "A", "semester_studi": 1},
        headers=admin_headers,
    ).json()
    assert (
        client.post(
            f"/api/v1/periode-akademik/{p4['id']}/mahasiswa",
            json={"mahasiswa_id": student_id, "kelas_periode_id": p4_a["id"], "status": "Aktif"},
            headers=admin_headers,
        ).status_code
        == 201
    )
    p4_preview = client.get(
        f"/api/v1/periode-akademik/{p4['id']}/angkatan/{cohort_id}/paket",
        headers=admin_headers,
    ).json()
    repeat_apply = client.post(
        f"/api/v1/periode-akademik/{p4['id']}/angkatan/{cohort_id}/paket/terapkan",
        json={
            "penugasan": [
                {
                    "kelas_periode_id": pair["kelas_periode_id"],
                    "kurikulum_mk_id": pair["kurikulum_mk_id"],
                    "dosen_id": str(dataset["dosen"].id),
                }
                for pair in p4_preview["penugasan"]
            ]
        },
        headers=admin_headers,
    )
    assert repeat_apply.status_code == 409
    assert db.scalar(select(KelasMK.id).where(KelasMK.kelas_periode_id == UUID(p4_a["id"]))) is None
    assert (
        db.scalar(
            select(PesertaKelasMK.kelas_mk_id)
            .join(KelasMK, PesertaKelasMK.kelas_mk_id == KelasMK.id)
            .where(KelasMK.kelas_periode_id == UUID(p4_a["id"]))
        )
        is None
    )


def test_s4_s5_shared_vs_separate_designs_and_same_mk_cross_design_grade_reject(
    client, dataset, settings, db, seed_config
):
    dosen_x_headers = _auth(dataset["dosen"], settings)
    dosen_y_headers = _auth(dataset["outsider"], settings)

    # Enroll other_student in course_b (Dosen X shared design with course_a).
    db.add(
        MahasiswaPeriode(
            mahasiswa_id=dataset["other_student"].id,
            periode_id=dataset["period"].id,
            kelas_periode_id=dataset["course_b"].kelas_periode_id,
            status="Aktif",
        )
    )
    db.add(
        PesertaKelasMK(
            kelas_mk_id=dataset["course_b"].id,
            mahasiswa_id=dataset["other_student"].id,
            mk_id=dataset["mk"].id,
        )
    )

    # Create class C + student C + Dosen Y separate design on the exact same kurikulum_mk & period.
    class_c = KelasPeriode(
        periode_id=dataset["period"].id,
        angkatan_id=dataset["angkatan"].id,
        kode_kelas="C",
        semester_studi=1,
    )
    db.add(class_c)
    db.flush()
    stu_c = ensure_user(
        db,
        dataset["prodi"],
        nama="Student C",
        nim_nidn="MHS-C",
        email="mhs-c@example.com",
        password=seed_config.seed_mahasiswa_password,
        role="Mahasiswa",
    )
    db.add(Mahasiswa(id=stu_c.id, angkatan_id=dataset["angkatan"].id))
    db.flush()
    db.add(
        MahasiswaPeriode(
            mahasiswa_id=stu_c.id,
            periode_id=dataset["period"].id,
            kelas_periode_id=class_c.id,
            status="Aktif",
        )
    )
    design_y = RancanganPenilaian(
        periode_id=dataset["period"].id,
        kurikulum_mk_id=dataset["kurikulum_mk"].id,
        dosen_id=dataset["outsider"].id,
    )
    db.add(design_y)
    db.flush()
    course_c = KelasMK(
        kelas_periode_id=class_c.id,
        kurikulum_mk_id=dataset["kurikulum_mk"].id,
        rancangan_id=design_y.id,
    )
    db.add(course_c)
    db.flush()
    db.add(PesertaKelasMK(kelas_mk_id=course_c.id, mahasiswa_id=stu_c.id, mk_id=dataset["mk"].id))
    db.commit()

    assert dataset["course_a"].rancangan_id == dataset["course_b"].rancangan_id
    assert design_y.id != dataset["design"].id

    # Dosen Y builds design Y via API.
    cpl = db.scalar(
        select(MasterCPL).where(MasterCPL.kurikulum_id == dataset["angkatan"].kurikulum_id)
    )
    assert cpl is not None
    dy_base = f"/api/v1/rancangan-penilaian/{design_y.id}"
    cpmk_y = client.post(
        f"{dy_base}/cpmk",
        json={"kode_cpmk": "CPMK-Y1", "deskripsi": "CPMK Dosen Y", "cpl_ids": [str(cpl.id)]},
        headers=dosen_y_headers,
    ).json()
    sub_y = client.post(
        f"{dy_base}/cpmk/{cpmk_y['id']}/sub-cpmk",
        json={"kode_sub": "SUB-Y1", "deskripsi": "Sub Dosen Y"},
        headers=dosen_y_headers,
    ).json()
    inst_y = client.post(
        f"{dy_base}/cpmk/{cpmk_y['id']}/sub-cpmk/{sub_y['id']}/instrumen",
        json={"nama_instrumen": "UAS Y", "jenis_instrumen": "UAS", "bobot_persentase": "100.00"},
        headers=dosen_y_headers,
    ).json()
    detail_y_before = client.get(dy_base, headers=dosen_y_headers).json()

    # Dosen X edits design X via API -> must not affect design Y.
    cpmk_x = db.scalar(select(CPMK).where(CPMK.rancangan_id == dataset["design"].id))
    assert cpmk_x is not None
    dx_base = f"/api/v1/rancangan-penilaian/{dataset['design'].id}"
    sub_x_id = str(dataset["instrument"].sub_cpmk_id)
    inst_x_1 = str(dataset["instrument"].id)
    assert (
        client.patch(
            f"{dx_base}/cpmk/{cpmk_x.id}/sub-cpmk/{sub_x_id}/instrumen/{inst_x_1}",
            json={"bobot_persentase": "60.00"},
            headers=dosen_x_headers,
        ).status_code
        == 200
    )
    inst_x_2_res = client.post(
        f"{dx_base}/cpmk/{cpmk_x.id}/sub-cpmk/{sub_x_id}/instrumen",
        json={"nama_instrumen": "UTS X", "jenis_instrumen": "UTS", "bobot_persentase": "40.00"},
        headers=dosen_x_headers,
    )
    assert inst_x_2_res.status_code == 201, inst_x_2_res.text
    inst_x_2 = inst_x_2_res.json()["id"]
    assert client.get(dy_base, headers=dosen_y_headers).json() == detail_y_before

    # Grade A=90, B=50 (Dosen X) and C=70 (Dosen Y).
    for course_id, stu_id, score in [
        (dataset["course_a"].id, dataset["mahasiswa"].id, "90.00"),
        (dataset["course_b"].id, dataset["other_student"].id, "50.00"),
    ]:
        assert (
            client.put(
                f"/api/v1/kelas-mk/{course_id}/nilai",
                json={
                    "items": [
                        {
                            "instrumen_id": inst_x_1,
                            "mahasiswa_id": str(stu_id),
                            "nilai_mentah": score,
                        },
                        {
                            "instrumen_id": inst_x_2,
                            "mahasiswa_id": str(stu_id),
                            "nilai_mentah": score,
                        },
                    ]
                },
                headers=dosen_x_headers,
            ).status_code
            == 200
        )
    assert (
        client.put(
            f"/api/v1/kelas-mk/{course_c.id}/nilai",
            json={
                "items": [
                    {
                        "instrumen_id": inst_y["id"],
                        "mahasiswa_id": str(stu_c.id),
                        "nilai_mentah": "70.00",
                    }
                ]
            },
            headers=dosen_y_headers,
        ).status_code
        == 200
    )

    def _cpl_mean(course_id: UUID, headers: dict[str, str]) -> tuple[str, int, int]:
        body = client.get(f"/api/v1/kelas-mk/{course_id}/capaian", headers=headers).json()
        assert len(body["peserta"]) == 1
        cpl_row = next(r for r in body["rekap"] if r["jenis"] == "CPL")
        return cpl_row["capaian"], cpl_row["mahasiswa_lengkap"], cpl_row["total_mahasiswa"]

    assert _cpl_mean(dataset["course_a"].id, dosen_x_headers) == ("90.00", 1, 1)
    assert _cpl_mean(dataset["course_b"].id, dosen_x_headers) == ("50.00", 1, 1)
    assert _cpl_mean(course_c.id, dosen_y_headers) == ("70.00", 1, 1)

    # Updating class A does not leak to B or C.
    assert (
        client.put(
            f"/api/v1/kelas-mk/{dataset['course_a'].id}/nilai",
            json={
                "items": [
                    {
                        "instrumen_id": inst_x_1,
                        "mahasiswa_id": str(dataset["mahasiswa"].id),
                        "nilai_mentah": "95.00",
                    },
                    {
                        "instrumen_id": inst_x_2,
                        "mahasiswa_id": str(dataset["mahasiswa"].id),
                        "nilai_mentah": "95.00",
                    },
                ]
            },
            headers=dosen_x_headers,
        ).status_code
        == 200
    )
    assert _cpl_mean(dataset["course_a"].id, dosen_x_headers) == ("95.00", 1, 1)
    assert _cpl_mean(dataset["course_b"].id, dosen_x_headers) == ("50.00", 1, 1)
    assert _cpl_mean(course_c.id, dosen_y_headers) == ("70.00", 1, 1)

    # Skenario 5: instrument from Dosen X's design on the SAME MK code rejected for Dosen Y atomically.
    reject_y = client.put(
        f"/api/v1/kelas-mk/{course_c.id}/nilai",
        json={
            "items": [
                {
                    "instrumen_id": inst_y["id"],
                    "mahasiswa_id": str(stu_c.id),
                    "nilai_mentah": "88.00",
                },
                {
                    "instrumen_id": inst_x_1,
                    "mahasiswa_id": str(stu_c.id),
                    "nilai_mentah": "88.00",
                },
            ]
        },
        headers=dosen_y_headers,
    )
    assert reject_y.status_code == 404
    assert _cpl_mean(course_c.id, dosen_y_headers) == ("70.00", 1, 1)

    reject_x = client.put(
        f"/api/v1/kelas-mk/{dataset['course_a'].id}/nilai",
        json={
            "items": [
                {
                    "instrumen_id": inst_y["id"],
                    "mahasiswa_id": str(dataset["mahasiswa"].id),
                    "nilai_mentah": "60.00",
                }
            ]
        },
        headers=dosen_x_headers,
    )
    assert reject_x.status_code == 404
    assert _cpl_mean(dataset["course_a"].id, dosen_x_headers) == ("95.00", 1, 1)


def test_s6_curriculum_v2_immutability_cross_version_cpmk_cpl_and_report_isolation(
    client, dataset, settings, db
):
    admin_headers = _auth(dataset["admin"], settings)
    dosen_headers = _auth(dataset["dosen"], settings)
    v1_id = str(dataset["angkatan"].kurikulum_id)
    period_id = str(dataset["period"].id)
    kmk_v1_id = str(dataset["kurikulum_mk"].id)

    assert (
        client.post(f"/api/v1/kurikulum/{v1_id}/aktifkan", headers=admin_headers).status_code == 200
    )
    assert (
        client.put(
            f"/api/v1/kelas-mk/{dataset['course_a'].id}/nilai",
            json={
                "items": [
                    {
                        "instrumen_id": str(dataset["instrument"].id),
                        "mahasiswa_id": str(dataset["mahasiswa"].id),
                        "nilai_mentah": "80.00",
                    }
                ]
            },
            headers=dosen_headers,
        ).status_code
        == 200
    )

    v1_paket_before = client.get(
        f"/api/v1/kurikulum/{v1_id}/mata-kuliah/{kmk_v1_id}", headers=admin_headers
    ).json()
    v1_cpl_before = client.get(f"/api/v1/kurikulum/{v1_id}/cpl", headers=admin_headers).json()
    v1_matrix_before = client.get(
        f"/api/v1/kurikulum/{v1_id}/mata-kuliah/{kmk_v1_id}/cpl", headers=admin_headers
    ).json()
    v1_capaian_before = client.get(
        f"/api/v1/kelas-mk/{dataset['course_a'].id}/capaian", headers=dosen_headers
    ).json()
    v1_prodi_before = client.get(
        "/api/v1/laporan/prodi",
        params={"periode_id": period_id, "kurikulum_id": v1_id},
        headers=admin_headers,
    ).json()

    # Clone v1 -> v2, mutate MK SKS/nama, CPL deskripsi, matrix, and activate v2.
    v2 = client.post(
        f"/api/v1/kurikulum/{v1_id}/salin",
        json={"kode_kurikulum": "TI-2024-V2", "nama": "Kurikulum V2"},
        headers=admin_headers,
    )
    assert v2.status_code == 201, v2.text
    v2_id = v2.json()["id"]
    kmk_v2 = client.get(f"/api/v1/kurikulum/{v2_id}/mata-kuliah", headers=admin_headers).json()[0]
    cpl1_v2 = client.get(f"/api/v1/kurikulum/{v2_id}/cpl", headers=admin_headers).json()[0]

    assert (
        client.patch(
            f"/api/v1/kurikulum/{v2_id}/mata-kuliah/{kmk_v2['id']}",
            json={"sks": 4, "nama_mk": "Basis Data v2", "deskripsi": "Revisi v2"},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/kurikulum/{v2_id}/cpl/{cpl1_v2['id']}",
            json={"deskripsi": "Deskripsi CPL v2"},
            headers=admin_headers,
        ).status_code
        == 200
    )
    cpl2_v2 = client.post(
        f"/api/v1/kurikulum/{v2_id}/cpl",
        json={"kode_cpl": "CPL-02", "kategori": "P", "deskripsi": "CPL tambahan v2"},
        headers=admin_headers,
    ).json()
    assert (
        client.put(
            f"/api/v1/kurikulum/{v2_id}/mata-kuliah/{kmk_v2['id']}/cpl",
            json={"items": [{"cpl_id": cpl1_v2["id"]}, {"cpl_id": cpl2_v2["id"]}]},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.post(f"/api/v1/kurikulum/{v2_id}/aktifkan", headers=admin_headers).status_code == 200
    )

    # Historical v1 definitions, matrix, attainment, and prodi report remain untouched.
    assert (
        client.get(
            f"/api/v1/kurikulum/{v1_id}/mata-kuliah/{kmk_v1_id}", headers=admin_headers
        ).json()
        == v1_paket_before
    )
    assert (
        client.get(f"/api/v1/kurikulum/{v1_id}/cpl", headers=admin_headers).json() == v1_cpl_before
    )
    assert (
        client.get(
            f"/api/v1/kurikulum/{v1_id}/mata-kuliah/{kmk_v1_id}/cpl", headers=admin_headers
        ).json()
        == v1_matrix_before
    )
    assert (
        client.get(
            f"/api/v1/kelas-mk/{dataset['course_a'].id}/capaian", headers=dosen_headers
        ).json()
        == v1_capaian_before
    )
    assert (
        client.get(
            "/api/v1/laporan/prodi",
            params={"periode_id": period_id, "kurikulum_id": v1_id},
            headers=admin_headers,
        ).json()
        == v1_prodi_before
    )

    # Cross-version CPL rejected in cpmk_cpl even when kode_cpl ("CPL-01") matches.
    p_new = PeriodeAkademik(prodi_id=dataset["prodi"].id, tahun_mulai=2027, semester="Ganjil")
    db.add(p_new)
    db.flush()
    klass_new = KelasPeriode(
        periode_id=p_new.id, angkatan_id=dataset["angkatan"].id, kode_kelas="A", semester_studi=1
    )
    draft_design = RancanganPenilaian(
        periode_id=p_new.id,
        kurikulum_mk_id=dataset["kurikulum_mk"].id,
        dosen_id=dataset["dosen"].id,
    )
    db.add_all([klass_new, draft_design])
    db.flush()
    db.add(
        KelasMK(
            kelas_periode_id=klass_new.id,
            kurikulum_mk_id=dataset["kurikulum_mk"].id,
            rancangan_id=draft_design.id,
        )
    )
    db.commit()

    cpmk_draft = client.post(
        f"/api/v1/rancangan-penilaian/{draft_design.id}/cpmk",
        json={"kode_cpmk": "CPMK-DRAFT", "deskripsi": "Draft ungraded"},
        headers=dosen_headers,
    ).json()
    cross_map = client.put(
        f"/api/v1/rancangan-penilaian/{draft_design.id}/cpmk/{cpmk_draft['id']}/cpl",
        json={"cpl_ids": [cpl1_v2["id"]]},
        headers=dosen_headers,
    )
    assert cross_map.status_code == 404

    v2_prodi = client.get(
        "/api/v1/laporan/prodi",
        params={"periode_id": period_id, "kurikulum_id": v2_id},
        headers=admin_headers,
    )
    assert v2_prodi.status_code == 200
    assert v2_prodi.json()["total_kelas_mk"] == 0 and v2_prodi.json()["rekap_cpl"] == []


def test_s7_s8_s9_rbac_prodi_isolation_weight_101_mixed_batch_and_reopen_guards(
    client, dataset, settings, db, seed_config
):
    admin_ti = _auth(dataset["admin"], settings)
    dosen_ti = _auth(dataset["dosen"], settings)
    mhs_ti = _auth(dataset["mahasiswa"], settings)

    # Foreign Prodi SI actors.
    prodi_si = Prodi(kode_prodi="SI", nama_prodi="Sistem Informasi", jenjang="D4")
    db.add(prodi_si)
    db.flush()
    admin_si_u = ensure_user(
        db,
        prodi_si,
        nama="Admin SI",
        nim_nidn="ADM-SI",
        email="adm-si@example.com",
        password=seed_config.seed_admin_password,
        role="Admin",
    )
    dosen_si_u = ensure_user(
        db,
        prodi_si,
        nama="Dosen SI",
        nim_nidn="DSN-SI",
        email="dsn-si@example.com",
        password=seed_config.seed_dosen_password,
        role="Dosen",
    )
    db.commit()
    admin_si = _auth(admin_si_u, settings)
    dosen_si = _auth(dosen_si_u, settings)

    course_a_id = str(dataset["course_a"].id)
    period_id = str(dataset["period"].id)
    design_id = str(dataset["design"].id)
    inst_id = str(dataset["instrument"].id)
    mhs_id = str(dataset["mahasiswa"].id)
    other_id = str(dataset["other_student"].id)

    # Skenario 7: foreign prodi & cross-role guards.
    assert client.get(f"/api/v1/kelas-mk/{course_a_id}/nilai", headers=admin_si).status_code == 404
    assert (
        client.get(f"/api/v1/kelas-mk/{course_a_id}/capaian", headers=admin_si).status_code == 404
    )
    assert (
        client.post(f"/api/v1/periode-akademik/{period_id}/tutup", headers=admin_si).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/periode-akademik/{period_id}/buka-kembali",
            json={"alasan": "Luar prodi"},
            headers=admin_si,
        ).status_code
        == 404
    )
    assert (
        client.put(
            f"/api/v1/kelas-mk/{course_a_id}/nilai",
            json={
                "items": [{"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "80"}]
            },
            headers=dosen_si,
        ).status_code
        == 404
    )
    assert (
        client.get(f"/api/v1/kelas-mk/{course_a_id}/capaian", headers=dosen_si).status_code == 404
    )
    assert (
        client.post(f"/api/v1/periode-akademik/{period_id}/tutup", headers=dosen_si).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/v1/kelas-mk/{course_a_id}/nilai",
            json={
                "items": [{"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "80"}]
            },
            headers=admin_ti,
        ).status_code
        == 403
    )
    assert (
        client.get(
            "/api/v1/capaian/saya", params={"periode_id": period_id}, headers=admin_ti
        ).status_code
        == 403
    )
    assert client.get("/api/v1/mahasiswa/periode", headers=admin_ti).status_code == 403
    for hdrs in (dosen_ti, mhs_ti):
        assert (
            client.post(f"/api/v1/periode-akademik/{period_id}/tutup", headers=hdrs).status_code
            == 403
        )
        assert (
            client.post(
                f"/api/v1/periode-akademik/{period_id}/buka-kembali",
                json={"alasan": "Bukan admin"},
                headers=hdrs,
            ).status_code
            == 403
        )

    # Skenario 8: total weight 101 -> 409; mixed batch -> 422 atomic rollback; 0 != NULL.
    extra_inst = InstrumenPenilaian(
        sub_cpmk_id=dataset["instrument"].sub_cpmk_id,
        nama_instrumen="Extra",
        jenis_instrumen="Kuis",
        bobot_persentase=Decimal("1.00"),
    )
    db.add(extra_inst)
    db.commit()
    over_weight = client.put(
        f"/api/v1/kelas-mk/{course_a_id}/nilai",
        json={"items": [{"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "80"}]},
        headers=dosen_ti,
    )
    assert over_weight.status_code == 409
    assert db.scalar(select(func.count()).select_from(NilaiMahasiswa)) == 0
    db.delete(extra_inst)
    db.commit()

    db.add(
        MahasiswaPeriode(
            mahasiswa_id=dataset["other_student"].id,
            periode_id=dataset["period"].id,
            kelas_periode_id=dataset["course_a"].kelas_periode_id,
            status="Aktif",
        )
    )
    db.add(
        PesertaKelasMK(
            kelas_mk_id=dataset["course_a"].id,
            mahasiswa_id=dataset["other_student"].id,
            mk_id=dataset["mk"].id,
        )
    )
    db.commit()

    mixed_bad = client.put(
        f"/api/v1/kelas-mk/{course_a_id}/nilai",
        json={
            "items": [
                {"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "80"},
                {"instrumen_id": inst_id, "mahasiswa_id": other_id, "nilai_mentah": "105"},
            ]
        },
        headers=dosen_ti,
    )
    assert mixed_bad.status_code == 422
    assert db.scalar(select(func.count()).select_from(NilaiMahasiswa)) == 0

    zero_save = client.put(
        f"/api/v1/kelas-mk/{course_a_id}/nilai",
        json={"items": [{"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "0"}]},
        headers=dosen_ti,
    )
    assert zero_save.status_code == 200
    capaian = client.get(f"/api/v1/kelas-mk/{course_a_id}/capaian", headers=dosen_ti).json()
    p_mhs = next(p for p in capaian["peserta"] if p["mahasiswa_id"] == mhs_id)
    p_other = next(p for p in capaian["peserta"] if p["mahasiswa_id"] == other_id)
    assert next(r for r in p_mhs["hasil"] if r["jenis"] == "CPL")["capaian"] == "0.00"
    other_cpl = next(r for r in p_other["hasil"] if r["jenis"] == "CPL")
    assert other_cpl["capaian"] is None and other_cpl["status"] == "Belum lengkap"
    rekap_cpl = next(r for r in capaian["rekap"] if r["jenis"] == "CPL")
    assert (rekap_cpl["mahasiswa_lengkap"], rekap_cpl["total_mahasiswa"], rekap_cpl["capaian"]) == (
        1,
        2,
        "0.00",
    )

    # Skenario 9: shared structure frozen on both A & B; close blocks writes; reopen with reason unlocks grades only.
    for cid in (course_a_id, str(dataset["course_b"].id)):
        state = client.get(f"/api/v1/kelas-mk/{cid}/rancangan-penilaian", headers=dosen_ti).json()
        assert state["struktur_terkunci"] is True and state["sudah_ada_nilai"] is True

    assert (
        client.post(f"/api/v1/periode-akademik/{period_id}/tutup", headers=admin_ti).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/v1/kelas-mk/{course_a_id}/nilai",
            json={
                "items": [{"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "88"}]
            },
            headers=dosen_ti,
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/v1/periode-akademik/{period_id}/buka-kembali",
            json={"alasan": "Koreksi pasca audit"},
            headers=admin_ti,
        ).status_code
        == 200
    )
    reopen_audit = db.scalar(select(AuditLog).where(AuditLog.aksi == "reopen"))
    assert reopen_audit is not None and reopen_audit.alasan == "Koreksi pasca audit"

    assert (
        client.put(
            f"/api/v1/kelas-mk/{course_a_id}/nilai",
            json={
                "items": [
                    {"instrumen_id": inst_id, "mahasiswa_id": mhs_id, "nilai_mentah": "88.00"}
                ]
            },
            headers=dosen_ti,
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/rancangan-penilaian/{design_id}/cpmk",
            json={"kode_cpmk": "BARU", "deskripsi": "Tetap terkunci"},
            headers=dosen_ti,
        ).status_code
        == 409
    )


def test_s11_s12_copy_preserves_source_report_and_future_period_without_package_not_missing(
    client, dataset, settings, db
):
    admin_headers = _auth(dataset["admin"], settings)
    dosen_headers = _auth(dataset["dosen"], settings)
    mhs_headers = _auth(dataset["mahasiswa"], settings)

    # Skenario 11: grade course_a, close period, copy design to new period, edit copy -> source report unchanged.
    assert (
        client.put(
            f"/api/v1/kelas-mk/{dataset['course_a'].id}/nilai",
            json={
                "items": [
                    {
                        "instrumen_id": str(dataset["instrument"].id),
                        "mahasiswa_id": str(dataset["mahasiswa"].id),
                        "nilai_mentah": "80.00",
                    }
                ]
            },
            headers=dosen_headers,
        ).status_code
        == 200
    )
    assert (
        client.post(
            f"/api/v1/periode-akademik/{dataset['period'].id}/tutup", headers=admin_headers
        ).status_code
        == 200
    )
    source_report_before = client.get(
        f"/api/v1/kelas-mk/{dataset['course_a'].id}/capaian", headers=dosen_headers
    ).json()
    grades_count_before = db.scalar(select(func.count()).select_from(NilaiMahasiswa))

    p_next = PeriodeAkademik(prodi_id=dataset["prodi"].id, tahun_mulai=2027, semester="Ganjil")
    db.add(p_next)
    db.flush()
    klass_next = KelasPeriode(
        periode_id=p_next.id, angkatan_id=dataset["angkatan"].id, kode_kelas="A", semester_studi=1
    )
    target_design = RancanganPenilaian(
        periode_id=p_next.id,
        kurikulum_mk_id=dataset["kurikulum_mk"].id,
        dosen_id=dataset["dosen"].id,
    )
    db.add_all([klass_next, target_design])
    db.flush()
    db.add(
        KelasMK(
            kelas_periode_id=klass_next.id,
            kurikulum_mk_id=dataset["kurikulum_mk"].id,
            rancangan_id=target_design.id,
        )
    )
    db.commit()

    copied = client.post(
        f"/api/v1/rancangan-penilaian/{target_design.id}/salin",
        json={"sumber_rancangan_id": str(dataset["design"].id)},
        headers=dosen_headers,
    )
    assert copied.status_code == 200, copied.text
    c_json = copied.json()
    c_cpmk = c_json["cpmk"][0]
    c_sub = c_cpmk["sub_cpmk"][0]
    c_inst = c_sub["instrumen"][0]
    assert c_inst["id"] != str(dataset["instrument"].id)
    assert db.scalar(select(func.count()).select_from(NilaiMahasiswa)) == grades_count_before
    assert (
        client.patch(
            f"/api/v1/rancangan-penilaian/{target_design.id}/cpmk/{c_cpmk['id']}"
            f"/sub-cpmk/{c_sub['id']}/instrumen/{c_inst['id']}",
            json={"bobot_persentase": "75.00"},
            headers=dosen_headers,
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/v1/kelas-mk/{dataset['course_a'].id}/capaian", headers=dosen_headers
        ).json()
        == source_report_before
    )

    # Skenario 12: future period with a semester-2 MK mapped in curriculum & student roster,
    # WITHOUT applied package/kelas_mk -> NOT treated as missing score!
    cpl = db.scalar(
        select(MasterCPL).where(MasterCPL.kurikulum_id == dataset["angkatan"].kurikulum_id)
    )
    assert cpl is not None
    mk_s2 = MataKuliah(prodi_id=dataset["prodi"].id, kode_mk="TI201", nama_mk="Struktur Data")
    db.add(mk_s2)
    db.flush()
    kmk_s2 = KurikulumMK(
        kurikulum_id=dataset["angkatan"].kurikulum_id,
        mk_id=mk_s2.id,
        nama_mk="Struktur Data",
        sks=3,
        semester=2,
    )
    db.add(kmk_s2)
    db.flush()
    db.add(MKCPL(kurikulum_mk_id=kmk_s2.id, cpl_id=cpl.id))

    p_future = PeriodeAkademik(prodi_id=dataset["prodi"].id, tahun_mulai=2026, semester="Genap")
    db.add(p_future)
    db.flush()
    klass_future = KelasPeriode(
        periode_id=p_future.id,
        angkatan_id=dataset["angkatan"].id,
        kode_kelas="A",
        semester_studi=2,
    )
    db.add(klass_future)
    db.flush()
    db.add(
        MahasiswaPeriode(
            mahasiswa_id=dataset["mahasiswa"].id,
            periode_id=p_future.id,
            kelas_periode_id=klass_future.id,
            status="Aktif",
        )
    )
    db.commit()

    cum_future = client.get(
        "/api/v1/capaian/saya",
        params={"periode_id": str(p_future.id), "kumulatif": True},
        headers=mhs_headers,
    )
    assert cum_future.status_code == 200, cum_future.text
    cum_cpl = cum_future.json()["hasil"][0]
    assert cum_cpl["capaian"] == "80.00"
    assert cum_cpl["status"] == "Lengkap"
    assert cum_cpl["instrumen_lengkap"] == 1 and cum_cpl["total_instrumen"] == 1

    per_future = client.get(
        "/api/v1/capaian/saya",
        params={"periode_id": str(p_future.id), "kumulatif": False},
        headers=mhs_headers,
    )
    assert per_future.status_code == 200
    assert per_future.json()["kelas_mk_ids"] == [] and per_future.json()["hasil"] == []

    prodi_future = client.get(
        "/api/v1/laporan/prodi",
        params={
            "periode_id": str(p_future.id),
            "kurikulum_id": str(dataset["angkatan"].kurikulum_id),
        },
        headers=admin_headers,
    )
    assert prodi_future.status_code == 200
    assert prodi_future.json()["total_kelas_mk"] == 0 and prodi_future.json()["total_peserta"] == 0
