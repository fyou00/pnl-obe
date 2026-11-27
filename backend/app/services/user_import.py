"""Bulk Excel (.xlsx) and CSV import service for Dosen and Mahasiswa accounts."""

import csv
import io
import math
import re
from dataclasses import dataclass
from typing import Any, Literal
from uuid import UUID

from fastapi import HTTPException
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_initial_default_password
from app.models import Angkatan, AuditLog, Mahasiswa, User
from app.schemas.users import (
    ImportRowStatus,
    ManageableRole,
    UserImportCommitResponse,
    UserImportPreviewResponse,
    UserImportRowResult,
    UserManageResponse,
)
from app.services.curriculum import conflict, owned, transaction

MAX_IMPORT_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMPORT_ROWS = 300
_MAX_SCAN_ROWS = 2000

MAHASISWA_EMAIL_DOMAIN = "student.pnl.ac.id"
DOSEN_EMAIL_DOMAIN = "pnl.ac.id"

_HEADER_ALIASES = {
    "nim": "nim_nidn",
    "nidn": "nim_nidn",
    "nip": "nim_nidn",
    "nim_nidn": "nim_nidn",
    "nidn_nip": "nim_nidn",
    "nip_nidn": "nim_nidn",
    "username": "nim_nidn",
    "nama": "nama",
    "nama_lengkap": "nama",
    "nama_dosen": "nama",
    "nama_mahasiswa": "nama",
    "name": "nama",
    "email": "email",
    "email_institusi": "email",
    "surel": "email",
    "angkatan": "angkatan",
    "tahun_masuk": "angkatan",
}

_EMAIL_ADAPTER = TypeAdapter(EmailStr)
_EMAIL_LOCAL_SANITIZE = re.compile(r"[^a-z0-9._-]+")
_HEADER_NORMALIZE = re.compile(r"[\s/\-]+")


@dataclass
class _ParsedRow:
    nomor_baris: int
    nim_nidn: str
    nim_valid: bool
    nama: str
    email: str | None
    email_otomatis: bool
    tahun_masuk: int | None
    angkatan_id: UUID | None
    errors: list[str]
    peringatan: str | None


def _invalid_file(message: str) -> HTTPException:
    return HTTPException(422, message)


def _normalize_header(raw: Any) -> str:
    if raw is None or isinstance(raw, bool):
        return ""
    text = str(raw).strip().lower()
    return _HEADER_NORMALIZE.sub("_", text).strip("_")


def _coerce_text_cell(value: Any) -> tuple[str, str | None]:
    if value is None:
        return "", None
    if isinstance(value, bool):
        return "", "Nilai boolean tidak valid pada sel teks"
    if isinstance(value, int):
        return str(value), None
    if isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            return "", "Angka desimal tidak valid; gunakan format teks"
        return str(int(value)), None
    if isinstance(value, str):
        return value.strip(), None
    return "", "Format sel tidak didukung; ubah sel menjadi teks"


def _coerce_year_cell(value: Any) -> tuple[int | None, str | None]:
    if value is None:
        return None, None
    if isinstance(value, bool):
        return None, "Format tahun angkatan tidak valid"
    if isinstance(value, int):
        year = value
    elif isinstance(value, float):
        if not math.isfinite(value) or not value.is_integer():
            return None, "Tahun angkatan harus bilangan bulat"
        year = int(value)
    elif isinstance(value, str):
        cleaned = value.strip()
        if not cleaned:
            return None, None
        if not cleaned.isdigit():
            return None, f"Tahun angkatan tidak valid: {cleaned}"
        year = int(cleaned)
    else:
        return None, "Format sel tahun angkatan tidak valid"

    if not 2000 <= year <= 2100:
        return None, f"Tahun angkatan di luar rentang 2000–2100: {year}"
    return year, None


def _auto_email(role: ManageableRole, nim_nidn: str) -> str:
    local = _EMAIL_LOCAL_SANITIZE.sub(".", nim_nidn.strip().lower()).strip(".") or "user"
    domain = MAHASISWA_EMAIL_DOMAIN if role == "Mahasiswa" else DOSEN_EMAIL_DOMAIN
    candidate = f"{local}@{domain}"
    return str(_EMAIL_ADAPTER.validate_python(candidate)).lower()


def _map_headers(raw_header: list[Any]) -> dict[int, str]:
    mapped: dict[int, str] = {}
    seen_fields: set[str] = set()
    for idx, cell in enumerate(raw_header):
        key = _HEADER_ALIASES.get(_normalize_header(cell))
        if not key:
            continue
        if key in seen_fields:
            raise _invalid_file(f"Kolom duplikat terdeteksi untuk bidang '{key}'")
        seen_fields.add(key)
        mapped[idx] = key
    if "nim_nidn" not in seen_fields or "nama" not in seen_fields:
        raise _invalid_file("Header wajib minimal memiliki kolom 'nim'/'nidn' dan 'nama'")
    return mapped


def _is_blank_row(values: list[Any]) -> bool:
    for val in values:
        if val is None:
            continue
        if isinstance(val, str):
            if val.strip():
                return False
        else:
            return False
    return True


def _extract_rows_from_grid(
    raw_rows: list[tuple[int, list[Any]]],
) -> list[tuple[int, dict[str, Any]]]:
    header_idx: int | None = None
    col_map: dict[int, str] = {}
    for pos, (_, cells) in enumerate(raw_rows):
        if _is_blank_row(cells):
            continue
        col_map = _map_headers(cells)
        header_idx = pos
        break

    if header_idx is None:
        raise _invalid_file("Berkas impor kosong atau tidak memiliki baris header")

    data_rows: list[tuple[int, dict[str, Any]]] = []
    for row_num, cells in raw_rows[header_idx + 1 :]:
        if _is_blank_row(cells):
            continue
        record: dict[str, Any] = {}
        for idx, field in col_map.items():
            record[field] = cells[idx] if idx < len(cells) else None
        data_rows.append((row_num, record))
        if len(data_rows) > MAX_IMPORT_ROWS:
            raise _invalid_file(
                f"Maksimal {MAX_IMPORT_ROWS} baris data per unggahan; pecah berkas menjadi beberapa bagian"
            )

    if not data_rows:
        raise _invalid_file("Berkas impor tidak berisi baris data pengguna")
    return data_rows


def _parse_xlsx(content: bytes) -> list[tuple[int, dict[str, Any]]]:
    wb = None
    try:
        wb = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        ws = wb.active
        if ws is None:
            raise _invalid_file("Worksheet Excel tidak ditemukan")
        raw_rows: list[tuple[int, list[Any]]] = []
        for idx, row in enumerate(ws.iter_rows(values_only=True), start=1):
            if idx > _MAX_SCAN_ROWS:
                raise _invalid_file(f"Berkas melebihi batas pemindaian {_MAX_SCAN_ROWS} baris")
            raw_rows.append((idx, list(row)))
    except HTTPException:
        raise
    except Exception as exc:
        raise _invalid_file("Berkas Excel (.xlsx) tidak valid atau rusak") from exc
    finally:
        if wb is not None:
            wb.close()
    return _extract_rows_from_grid(raw_rows)


def _parse_csv(content: bytes) -> list[tuple[int, dict[str, Any]]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise _invalid_file("Berkas CSV harus berencoding UTF-8") from exc

    first_non_empty = next((line for line in text.splitlines() if line.strip()), "")
    delimiter = ";" if first_non_empty.count(";") > first_non_empty.count(",") else ","
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    raw_rows: list[tuple[int, list[Any]]] = []
    for idx, row in enumerate(reader, start=1):
        if idx > _MAX_SCAN_ROWS:
            raise _invalid_file(f"Berkas melebihi batas pemindaian {_MAX_SCAN_ROWS} baris")
        raw_rows.append((idx, list(row)))
    return _extract_rows_from_grid(raw_rows)


def parse_tabular_file(filename: str | None, content: bytes) -> list[tuple[int, dict[str, Any]]]:
    if not content:
        raise _invalid_file("Berkas impor kosong")
    if len(content) > MAX_IMPORT_BYTES:
        raise _invalid_file("Ukuran berkas maksimal 5 MB")

    ext = (filename or "").rsplit(".", 1)[-1].lower() if "." in (filename or "") else ""
    if ext == "xlsx":
        return _parse_xlsx(content)
    if ext == "csv":
        return _parse_csv(content)
    raise _invalid_file("Format berkas harus Excel (.xlsx) atau CSV (.csv)")


def build_import_template(
    role: ManageableRole, fmt: Literal["xlsx", "csv"]
) -> tuple[bytes, str, str]:
    headers = (
        ["nim", "nama", "email", "angkatan"] if role == "Mahasiswa" else ["nidn", "nama", "email"]
    )
    sample = (
        ["202457301001", "Contoh Mahasiswa Satu", "", "2024"]
        if role == "Mahasiswa"
        else ["0015048501", "Contoh Dosen Satu, S.Kom., M.Cs.", ""]
    )
    role_slug = role.lower()
    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(headers)
        writer.writerow(sample)
        return (
            ("\ufeff" + buf.getvalue()).encode("utf-8"),
            "text/csv; charset=utf-8",
            f"template_impor_{role_slug}.csv",
        )

    wb = Workbook()
    ws = wb.active
    assert ws is not None
    ws.title = "Daftar " + role
    ws.append(headers)
    ws.append(sample)

    header_fill = PatternFill(start_color="15333A", end_color="15333A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")

    # Format column A (nim/nidn) as Text so Excel keeps leading zeros (e.g. NIDN 00...).
    for row_idx in range(2, 501):
        ws.cell(row=row_idx, column=1).number_format = "@"

    widths = [20, 34, 34, 14] if role == "Mahasiswa" else [20, 36, 34]
    for idx, width in enumerate(widths, start=1):
        ws.column_dimensions[chr(64 + idx)].width = width

    out = io.BytesIO()
    wb.save(out)
    return (
        out.getvalue(),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        f"template_impor_{role_slug}.xlsx",
    )


def _resolve_import_rows(
    db: Session,
    admin: User,
    filename: str | None,
    content: bytes,
    role: ManageableRole,
    default_angkatan_id: UUID | None,
    *,
    lock_cohort: bool = False,
) -> tuple[list[UserImportRowResult], list[_ParsedRow], dict[UUID, int]]:
    if role != "Mahasiswa" and default_angkatan_id is not None:
        raise HTTPException(422, "default_angkatan_id hanya berlaku untuk peran Mahasiswa")

    raw_rows = parse_tabular_file(filename, content)

    if default_angkatan_id is not None:
        owned(db, Angkatan, default_angkatan_id, admin, lock=lock_cohort)

    cohort_query = select(Angkatan).where(Angkatan.prodi_id == admin.prodi_id)
    if lock_cohort:
        cohort_query = cohort_query.with_for_update()
    cohorts = list(db.scalars(cohort_query))
    angkatan_by_year = {row.tahun_masuk: row.id for row in cohorts}
    year_by_angkatan_id = {row.id: row.tahun_masuk for row in cohorts}

    parsed_rows: list[_ParsedRow] = []
    for row_num, raw in raw_rows:
        errors: list[str] = []
        peringatan: str | None = None

        nim_text, nim_err = _coerce_text_cell(raw.get("nim_nidn"))
        nim_valid = False
        if nim_err:
            errors.append(nim_err)
        elif not nim_text:
            errors.append("NIM/NIDN wajib diisi")
        elif not 4 <= len(nim_text) <= 20:
            errors.append("NIM/NIDN harus 4–20 karakter agar valid sebagai kata sandi awal")
        else:
            nim_valid = True
            if role == "Dosen" and nim_text.isdigit() and len(nim_text) < 10:
                peringatan = (
                    "NIDN kurang dari 10 digit; pastikan angka nol di depan tidak terpotong Excel."
                )

        nama_text, nama_err = _coerce_text_cell(raw.get("nama"))
        if nama_err:
            errors.append(nama_err)
        elif not nama_text:
            errors.append("Nama wajib diisi")
        elif len(nama_text) > 100:
            errors.append("Nama maksimal 100 karakter")

        email_raw, email_err = _coerce_text_cell(raw.get("email"))
        email_val: str | None = None
        email_auto = False
        if email_err:
            errors.append(email_err)
        elif email_raw:
            if len(email_raw) > 100:
                errors.append("Email maksimal 100 karakter")
            else:
                try:
                    email_val = str(_EMAIL_ADAPTER.validate_python(email_raw)).lower()
                except ValidationError:
                    errors.append(f"Format email tidak valid: {email_raw}")
        elif nim_valid:
            try:
                email_val = _auto_email(role, nim_text)
                email_auto = True
            except ValidationError:
                errors.append("NIM/NIDN tidak dapat dijadikan email default yang valid")

        tahun_masuk: int | None = None
        angkatan_id: UUID | None = None
        if role == "Mahasiswa":
            parsed_year, year_err = _coerce_year_cell(raw.get("angkatan"))
            if year_err:
                errors.append(year_err)
            elif parsed_year is not None:
                angkatan_id = angkatan_by_year.get(parsed_year)
                tahun_masuk = parsed_year
                if angkatan_id is None:
                    errors.append(f"Angkatan {parsed_year} belum terdaftar pada program studi ini")
            elif default_angkatan_id is not None:
                angkatan_id = default_angkatan_id
                tahun_masuk = year_by_angkatan_id.get(default_angkatan_id)

        parsed_rows.append(
            _ParsedRow(
                nomor_baris=row_num,
                nim_nidn=nim_text,
                nim_valid=nim_valid,
                nama=nama_text,
                email=email_val,
                email_otomatis=email_auto,
                tahun_masuk=tahun_masuk,
                angkatan_id=angkatan_id,
                errors=errors,
                peringatan=peringatan,
            )
        )

    nim_lowers = {row.nim_nidn.lower() for row in parsed_rows if row.nim_valid}
    email_lowers = {row.email.lower() for row in parsed_rows if row.email}

    existing_by_nim = (
        {
            user_row.nim_nidn.lower(): user_row
            for user_row in db.scalars(
                select(User).where(func.lower(User.nim_nidn).in_(nim_lowers))
            )
        }
        if nim_lowers
        else {}
    )
    existing_by_email = (
        {
            user_row.email.lower(): user_row
            for user_row in db.scalars(select(User).where(func.lower(User.email).in_(email_lowers)))
        }
        if email_lowers
        else {}
    )

    seen_nims: set[str] = set()
    seen_new_emails: set[str] = set()
    results: list[UserImportRowResult] = []
    ready_specs: list[_ParsedRow] = []

    for row in parsed_rows:
        row_errors = list(row.errors)
        status_val: ImportRowStatus
        pesan: str | None = None

        nim_key = row.nim_nidn.lower() if row.nim_valid else ""
        if row.nim_valid:
            if nim_key in seen_nims:
                row_errors.append("NIM/NIDN duplikat di dalam file impor")
            else:
                seen_nims.add(nim_key)

        existing_user = existing_by_nim.get(nim_key) if nim_key else None
        if not row_errors and existing_user is not None:
            if existing_user.prodi_id == admin.prodi_id and existing_user.role == role:
                status_val = "lewati"
                pesan = "NIM/NIDN sudah terdaftar; dilewati tanpa mengubah data atau kata sandi"
                results.append(
                    UserImportRowResult(
                        nomor_baris=row.nomor_baris,
                        nim_nidn=row.nim_nidn,
                        nama=row.nama,
                        email=row.email or existing_user.email,
                        email_otomatis=row.email_otomatis,
                        tahun_masuk=row.tahun_masuk,
                        angkatan_id=row.angkatan_id,
                        status=status_val,
                        pesan=pesan,
                        peringatan=row.peringatan,
                    )
                )
                continue
            row_errors.append(
                "NIM/NIDN sudah digunakan oleh akun dengan peran atau program studi lain"
            )

        if row.email:
            email_key = row.email.lower()
            if (
                existing_user is None
                or existing_user.role != role
                or existing_user.prodi_id != admin.prodi_id
            ):
                if email_key in seen_new_emails:
                    row_errors.append("Email duplikat di dalam file impor")
                else:
                    seen_new_emails.add(email_key)
                if email_key in existing_by_email:
                    row_errors.append(f"Email {row.email} sudah digunakan oleh akun lain")

        if row_errors:
            status_val = "error"
            pesan = "; ".join(row_errors)
        else:
            status_val = "siap"
            pesan = "Siap diimpor (username & sandi awal = NIM/NIDN)"
            ready_specs.append(row)

        results.append(
            UserImportRowResult(
                nomor_baris=row.nomor_baris,
                nim_nidn=row.nim_nidn,
                nama=row.nama,
                email=row.email,
                email_otomatis=row.email_otomatis,
                tahun_masuk=row.tahun_masuk,
                angkatan_id=row.angkatan_id,
                status=status_val,
                pesan=pesan,
                peringatan=row.peringatan,
            )
        )

    return results, ready_specs, year_by_angkatan_id


def preview_user_import(
    db: Session,
    admin: User,
    filename: str | None,
    content: bytes,
    role: ManageableRole,
    default_angkatan_id: UUID | None = None,
) -> UserImportPreviewResponse:
    results, _, _ = _resolve_import_rows(
        db,
        admin,
        filename,
        content,
        role,
        default_angkatan_id,
        lock_cohort=False,
    )
    return UserImportPreviewResponse(
        role=role,
        total_baris=len(results),
        siap_impor=sum(1 for r in results if r.status == "siap"),
        dilewati=sum(1 for r in results if r.status == "lewati"),
        gagal=sum(1 for r in results if r.status == "error"),
        baris=results,
    )


def commit_user_import(
    db: Session,
    admin: User,
    filename: str | None,
    content: bytes,
    role: ManageableRole,
    default_angkatan_id: UUID | None = None,
    *,
    abaikan_baris_error: bool = False,
) -> UserImportCommitResponse:
    created_responses: list[UserManageResponse] = []
    with transaction(db):
        results, ready_specs, year_by_angkatan_id = _resolve_import_rows(
            db,
            admin,
            filename,
            content,
            role,
            default_angkatan_id,
            lock_cohort=True,
        )
        failed_count = sum(1 for r in results if r.status == "error")
        if failed_count > 0 and not abaikan_baris_error:
            conflict(
                f"Terdapat {failed_count} baris bermasalah pada file impor; "
                "perbaiki file atau aktifkan opsi abaikan baris error"
            )

        created_users: list[tuple[User, UUID | None]] = []
        for spec in ready_specs:
            assert spec.email is not None
            try:
                initial_hash = hash_initial_default_password(spec.nim_nidn)
            except ValueError as exc:
                conflict(str(exc))
            user_row = User(
                prodi_id=admin.prodi_id,
                nim_nidn=spec.nim_nidn,
                nama=spec.nama,
                email=spec.email,
                role=role,
                password_hash=initial_hash,
                aktif=True,
                wajib_ganti_password=True,
            )
            db.add(user_row)
            created_users.append((user_row, spec.angkatan_id))

        if created_users:
            db.flush()
            for user_row, angkatan_id in created_users:
                if role == "Mahasiswa" and angkatan_id is not None:
                    db.add(Mahasiswa(id=user_row.id, angkatan_id=angkatan_id))
                created_responses.append(
                    UserManageResponse(
                        id=user_row.id,
                        prodi_id=user_row.prodi_id,
                        nim_nidn=user_row.nim_nidn,
                        nama=user_row.nama,
                        email=user_row.email,
                        role=user_row.role,
                        aktif=user_row.aktif,
                        wajib_ganti_password=user_row.wajib_ganti_password,
                        angkatan_id=angkatan_id,
                        tahun_masuk=year_by_angkatan_id.get(angkatan_id) if angkatan_id else None,
                    )
                )

            skipped_count = sum(1 for r in results if r.status == "lewati")
            db.add(
                AuditLog(
                    aktor_id=admin.id,
                    aksi="bulk_import",
                    entitas="users",
                    entitas_id=admin.prodi_id,
                    sebelum=None,
                    sesudah={
                        "role": role,
                        "dibuat": len(created_users),
                        "dilewati": skipped_count,
                        "gagal": failed_count,
                        "nim_nidn_dibuat": [u.nim_nidn for u, _ in created_users],
                    },
                )
            )

    return UserImportCommitResponse(
        role=role,
        total_baris=len(results),
        dibuat=len(created_responses),
        dilewati=sum(1 for r in results if r.status == "lewati"),
        gagal=sum(1 for r in results if r.status == "error"),
        akun_dibuat=created_responses,
        baris=results,
    )
