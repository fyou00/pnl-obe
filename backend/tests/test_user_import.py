"""Tests for NIM/NIDN login, Excel (.xlsx) & CSV bulk user import, and mandatory password change."""

import io
from uuid import UUID

from openpyxl import Workbook, load_workbook
from sqlalchemy import func, select

from app.core.security import create_access_token
from app.models import Angkatan, AuditLog, Kurikulum, Mahasiswa, Prodi, User


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _xlsx_bytes(rows: list[list[object]]) -> bytes:
    wb = Workbook()
    ws = wb.active
    assert ws is not None
    for row in rows:
        ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_download_import_templates_xlsx_and_csv(client, dataset, settings):
    admin_headers = _bearer(create_access_token(dataset["admin"], settings))
    dosen_headers = _bearer(create_access_token(dataset["dosen"], settings))
    mhs_headers = _bearer(create_access_token(dataset["mahasiswa"], settings))

    for role, expected_headers in (
        ("Mahasiswa", ["nim", "nama", "email", "angkatan"]),
        ("Dosen", ["nidn", "nama", "email"]),
    ):
        xlsx_res = client.get(
            "/api/v1/pengguna/impor/template",
            params={"role": role, "format": "xlsx"},
            headers=admin_headers,
        )
        assert xlsx_res.status_code == 200
        assert f"template_impor_{role.lower()}.xlsx" in xlsx_res.headers["content-disposition"]
        wb = load_workbook(io.BytesIO(xlsx_res.content))
        ws = wb.active
        assert ws is not None
        assert [cell.value for cell in next(ws.iter_rows(max_row=1))] == expected_headers
        assert ws.cell(row=2, column=1).number_format == "@"
        wb.close()

        csv_res = client.get(
            "/api/v1/pengguna/impor/template",
            params={"role": role, "format": "csv"},
            headers=admin_headers,
        )
        assert csv_res.status_code == 200
        assert csv_res.content.startswith(b"\xef\xbb\xbf")
        assert expected_headers[0] in csv_res.content.decode("utf-8-sig")

    for hdrs in (dosen_headers, mhs_headers):
        assert (
            client.get(
                "/api/v1/pengguna/impor/template",
                params={"role": "Mahasiswa", "format": "xlsx"},
                headers=hdrs,
            ).status_code
            == 403
        )


def test_login_using_nim_nidn_or_email(client, dataset, seed_config):
    for role in ("dosen", "mahasiswa"):
        user = dataset[role]
        password = getattr(seed_config, f"seed_{role}_password").get_secret_value()
        for identifier in (user.nim_nidn, user.nim_nidn.lower(), user.email.upper()):
            login = client.post(
                "/api/v1/auth/token", data={"username": identifier, "password": password}
            )
            assert login.status_code == 200, login.text
            me = client.get("/api/v1/auth/me", headers=_bearer(login.json()["access_token"]))
            assert me.status_code == 200
            assert me.json()["id"] == str(user.id)
            assert me.json()["wajib_ganti_password"] is False

    assert (
        client.post(
            "/api/v1/auth/token", data={"username": "UNKNOWN-NIM", "password": "anything"}
        ).status_code
        == 401
    )


def test_excel_xlsx_import_dosen_and_mahasiswa_auto_email_angkatan_and_idempotency(
    client, db, dataset, settings
):
    admin_headers = _bearer(create_access_token(dataset["admin"], settings))
    existing_dosen_hash = dataset["dosen"].password_hash
    existing_mhs_hash = dataset["mahasiswa"].password_hash

    angkatan_2025 = Angkatan(
        prodi_id=dataset["prodi"].id,
        tahun_masuk=2025,
        kurikulum_id=dataset["angkatan"].kurikulum_id,
    )
    db.add(angkatan_2025)
    db.commit()

    dosen_xlsx = _xlsx_bytes(
        [
            ["NIDN", "Nama Lengkap", "Email"],
            ["0015048501", "Dr. Budi Santoso", None],
            ["0022038902", "Siti Rahma, M.T.", "Siti.Rahma@PNL.AC.ID"],
            [1234567, "Dosen Angka Pendek", ""],
            [dataset["dosen"].nim_nidn, "Sudah Terdaftar", ""],
        ]
    )

    users_before = db.scalar(select(func.count()).select_from(User))
    preview_res = client.post(
        "/api/v1/pengguna/impor/pratinjau",
        headers=admin_headers,
        data={"role": "Dosen"},
        files={
            "file": (
                "dosen.xlsx",
                dosen_xlsx,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert preview_res.status_code == 200, preview_res.text
    preview = preview_res.json()
    assert (
        preview["total_baris"],
        preview["siap_impor"],
        preview["dilewati"],
        preview["gagal"],
    ) == (
        4,
        3,
        1,
        0,
    )
    assert preview["baris"][0]["email"] == "0015048501@pnl.ac.id"
    assert preview["baris"][0]["email_otomatis"] is True
    assert preview["baris"][1]["email"] == "siti.rahma@pnl.ac.id"
    assert preview["baris"][1]["email_otomatis"] is False
    assert preview["baris"][2]["peringatan"] is not None
    assert preview["baris"][3]["status"] == "lewati"
    assert db.scalar(select(func.count()).select_from(User)) == users_before

    commit_res = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Dosen"},
        files={
            "file": (
                "dosen.xlsx",
                dosen_xlsx,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert commit_res.status_code == 200, commit_res.text
    commit_data = commit_res.json()
    assert (commit_data["dibuat"], commit_data["dilewati"], commit_data["gagal"]) == (3, 1, 0)
    assert len(commit_data["akun_dibuat"]) == 3
    assert all(row["wajib_ganti_password"] is True for row in commit_data["akun_dibuat"])
    assert "password_hash" not in commit_res.text

    db.expire_all()
    assert db.get(User, dataset["dosen"].id).password_hash == existing_dosen_hash

    # Re-importing the exact same file skips all 4 rows cleanly.
    reimport_res = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Dosen"},
        files={
            "file": (
                "dosen.xlsx",
                dosen_xlsx,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert reimport_res.status_code == 200
    assert (reimport_res.json()["dibuat"], reimport_res.json()["dilewati"]) == (0, 4)

    # Import Mahasiswa using numeric NIM, auto-email, Excel angkatan + default_angkatan_id fallback.
    mhs_xlsx = _xlsx_bytes(
        [
            ["NIM", "Nama", "Email", "Angkatan"],
            [202457301099, "Mahasiswa Baru Default", None, None],
            ["202557301088", "Mahasiswa Angkatan 2025", "custom.mhs@pnl.ac.id", 2025],
            [dataset["mahasiswa"].nim_nidn, "Dup Mahasiswa", "", 2026],
        ]
    )
    mhs_commit = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Mahasiswa", "default_angkatan_id": str(dataset["angkatan"].id)},
        files={
            "file": (
                "mahasiswa.xlsx",
                mhs_xlsx,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert mhs_commit.status_code == 200, mhs_commit.text
    mhs_data = mhs_commit.json()
    assert (mhs_data["dibuat"], mhs_data["dilewati"], mhs_data["gagal"]) == (2, 1, 0)
    created_by_nim = {row["nim_nidn"]: row for row in mhs_data["akun_dibuat"]}
    assert created_by_nim["202457301099"]["email"] == "202457301099@student.pnl.ac.id"
    assert created_by_nim["202457301099"]["tahun_masuk"] == dataset["angkatan"].tahun_masuk
    assert created_by_nim["202557301088"]["tahun_masuk"] == 2025

    db.expire_all()
    assert db.get(User, dataset["mahasiswa"].id).password_hash == existing_mhs_hash
    assert (
        db.get(Mahasiswa, UUID(created_by_nim["202557301088"]["id"])).angkatan_id
        == angkatan_2025.id
    )

    audits = list(db.scalars(select(AuditLog).where(AuditLog.aksi == "bulk_import")))
    assert len(audits) == 2
    assert "password_hash" not in str([a.sesudah for a in audits])


def test_csv_semicolon_bom_and_validation_rollbacks_partial_commit(client, db, dataset, settings):
    admin_headers = _bearer(create_access_token(dataset["admin"], settings))
    dosen_headers = _bearer(create_access_token(dataset["dosen"], settings))

    # Foreign prodi cohort check (404) & Dosen + default_angkatan_id (422)
    other_prodi = Prodi(kode_prodi="TM", nama_prodi="Teknik Mesin", jenjang="D4")
    db.add(other_prodi)
    db.flush()
    other_kur = Kurikulum(prodi_id=other_prodi.id, kode_kurikulum="TM-24", nama="TM")
    db.add(other_kur)
    db.flush()
    other_angkatan = Angkatan(prodi_id=other_prodi.id, tahun_masuk=2025, kurikulum_id=other_kur.id)
    db.add(other_angkatan)
    db.commit()

    valid_csv = "\ufeffnim;nama;email;angkatan\n202457301077;CSV Semicolon;;2026\n".encode()
    assert (
        client.post(
            "/api/v1/pengguna/impor/pratinjau",
            headers=admin_headers,
            data={"role": "Dosen", "default_angkatan_id": str(dataset["angkatan"].id)},
            files={"file": ("d.csv", valid_csv, "text/csv")},
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/v1/pengguna/impor/pratinjau",
            headers=admin_headers,
            data={"role": "Mahasiswa", "default_angkatan_id": str(other_angkatan.id)},
            files={"file": ("m.csv", valid_csv, "text/csv")},
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/api/v1/pengguna/impor/pratinjau",
            headers=dosen_headers,
            data={"role": "Mahasiswa"},
            files={"file": ("m.csv", valid_csv, "text/csv")},
        ).status_code
        == 403
    )

    # Semicolon UTF-8 BOM commit succeeds
    ok_csv = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Mahasiswa"},
        files={"file": ("m.csv", valid_csv, "text/csv")},
    )
    assert ok_csv.status_code == 200, ok_csv.text
    assert ok_csv.json()["dibuat"] == 1

    # Mixed errors: valid row + in-file duplicate + unknown cohort + cross-role collision + email collision
    mixed_csv = (
        "nim,nama,email,angkatan\n"
        "202457301051,Valid Satu,,2026\n"
        "202457301051,Dup Dalam File,dup@pnl.ac.id,2026\n"
        "202457301052,Angkatan Tidak Ada,,2099\n"
        f"{dataset['dosen'].nim_nidn},Bentrok Role,,2026\n"
        f"202457301053,Bentrok Email,{dataset['admin'].email},2026\n"
    ).encode()

    users_before = db.scalar(select(func.count()).select_from(User))
    bad_commit = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Mahasiswa"},
        files={"file": ("mixed.csv", mixed_csv, "text/csv")},
    )
    assert bad_commit.status_code == 409
    assert db.scalar(select(func.count()).select_from(User)) == users_before

    partial_commit = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Mahasiswa", "abaikan_baris_error": "true"},
        files={"file": ("mixed.csv", mixed_csv, "text/csv")},
    )
    assert partial_commit.status_code == 200, partial_commit.text
    p_data = partial_commit.json()
    assert (p_data["dibuat"], p_data["dilewati"], p_data["gagal"]) == (1, 0, 4)

    # File-level rejections -> 422
    too_many = "nim,nama\n" + "".join(f"2024000{i:04d},User {i}\n" for i in range(301))
    for fname, body in [
        ("bad.txt", b"nim,nama\n1234,A\n"),
        ("empty.csv", b""),
        ("broken.xlsx", b"not-a-zip"),
        ("no_nama.csv", b"nim,email\n12345,a@pnl.ac.id\n"),
        ("over300.csv", too_many.encode("utf-8")),
    ]:
        res = client.post(
            "/api/v1/pengguna/impor/pratinjau",
            headers=admin_headers,
            data={"role": "Mahasiswa"},
            files={"file": (fname, body, "application/octet-stream")},
        )
        assert res.status_code == 422, (fname, res.status_code, res.text)


def test_wajib_ganti_password_gate_and_admin_reset_ke_nim_nidn(client, db, dataset, settings):
    admin_headers = _bearer(create_access_token(dataset["admin"], settings))

    # Import 1 Dosen (10-digit NIDN) and 1 Mahasiswa (12-digit NIM)
    dosen_res = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Dosen"},
        files={
            "file": (
                "d.xlsx",
                _xlsx_bytes([["nidn", "nama"], ["0015048501", "Dosen Impor"]]),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert dosen_res.status_code == 200
    dosen_id = dosen_res.json()["akun_dibuat"][0]["id"]

    mhs_res = client.post(
        "/api/v1/pengguna/impor",
        headers=admin_headers,
        data={"role": "Mahasiswa", "default_angkatan_id": str(dataset["angkatan"].id)},
        files={
            "file": (
                "m.xlsx",
                _xlsx_bytes([["nim", "nama"], ["202457301099", "Mahasiswa Impor"]]),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert mhs_res.status_code == 200

    # Mahasiswa signs in using NIM as username & password
    mhs_login = client.post(
        "/api/v1/auth/token", data={"username": "202457301099", "password": "202457301099"}
    )
    assert mhs_login.status_code == 200
    mhs_tok = mhs_login.json()["access_token"]
    assert (
        client.get("/api/v1/auth/me", headers=_bearer(mhs_tok)).json()["wajib_ganti_password"]
        is True
    )

    # Blocked from portal endpoints until password changed
    assert client.get("/api/v1/mahasiswa/periode", headers=_bearer(mhs_tok)).status_code == 403
    assert (
        client.get(
            "/api/v1/capaian/saya",
            params={"periode_id": str(dataset["period"].id)},
            headers=_bearer(mhs_tok),
        ).status_code
        == 403
    )

    # Cannot reuse NIM/NIDN as "new" password (422 if identical to password_lama, 400 if different casing/other check)
    assert client.post(
        "/api/v1/auth/ganti-password",
        headers=_bearer(mhs_tok),
        json={"password_lama": "202457301099", "password_baru": "202457301099"},
    ).status_code in (400, 422)

    # 7-char password rejected; 8-char password accepted
    assert (
        client.post(
            "/api/v1/auth/ganti-password",
            headers=_bearer(mhs_tok),
            json={"password_lama": "202457301099", "password_baru": "1234567"},
        ).status_code
        == 422
    )

    mhs_changed = client.post(
        "/api/v1/auth/ganti-password",
        headers=_bearer(mhs_tok),
        json={"password_lama": "202457301099", "password_baru": "Sandi8OK"},
    )
    assert mhs_changed.status_code == 200
    mhs_new_tok = mhs_changed.json()["access_token"]
    assert client.get("/api/v1/auth/me", headers=_bearer(mhs_tok)).status_code == 401
    assert (
        client.get("/api/v1/auth/me", headers=_bearer(mhs_new_tok)).json()["wajib_ganti_password"]
        is False
    )
    assert client.get("/api/v1/mahasiswa/periode", headers=_bearer(mhs_new_tok)).status_code == 200

    # Dosen signs in using 10-digit NIDN as username & initial password
    dosen_login = client.post(
        "/api/v1/auth/token", data={"username": "0015048501", "password": "0015048501"}
    )
    assert dosen_login.status_code == 200
    dosen_tok = dosen_login.json()["access_token"]
    assert client.get("/api/v1/rancangan-penilaian", headers=_bearer(dosen_tok)).status_code == 403

    dosen_changed = client.post(
        "/api/v1/auth/ganti-password",
        headers=_bearer(dosen_tok),
        json={"password_lama": "0015048501", "password_baru": "SandiKuatDosen2026!"},
    )
    assert dosen_changed.status_code == 200
    dosen_new_tok = dosen_changed.json()["access_token"]
    assert (
        client.get("/api/v1/rancangan-penilaian", headers=_bearer(dosen_new_tok)).status_code == 200
    )

    # Admin resets Dosen password back to NIDN -> revokes token, sets wajib_ganti_password=True
    reset_default = client.post(
        f"/api/v1/pengguna/{dosen_id}/reset-password",
        headers=admin_headers,
        json={"reset_ke_nim_nidn": True, "alasan": "Reset darurat ke NIDN"},
    )
    assert reset_default.status_code == 200, reset_default.text
    assert reset_default.json()["wajib_ganti_password"] is True
    assert client.get("/api/v1/auth/me", headers=_bearer(dosen_new_tok)).status_code == 401

    relogin_nidn = client.post(
        "/api/v1/auth/token", data={"username": "0015048501", "password": "0015048501"}
    )
    assert relogin_nidn.status_code == 200
    assert (
        client.get(
            "/api/v1/rancangan-penilaian", headers=_bearer(relogin_nidn.json()["access_token"])
        ).status_code
        == 403
    )

    # Cannot combine reset_ke_nim_nidn=True and password_baru
    assert (
        client.post(
            f"/api/v1/pengguna/{dosen_id}/reset-password",
            headers=admin_headers,
            json={"reset_ke_nim_nidn": True, "password_baru": "Konflik123456"},
        ).status_code
        == 422
    )
