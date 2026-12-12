"""Follow-up assignments (tindak lanjut nilai kurang) and in-app notifications."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import aliased

from app.models import (
    CPMK,
    Angkatan,
    InstrumenPenilaian,
    KelasMK,
    KelasPeriode,
    KurikulumMK,
    Mahasiswa,
    MahasiswaPeriode,
    MataKuliah,
    NilaiMahasiswa,
    Notifikasi,
    PeriodeAkademik,
    PesertaKelasMK,
    Prodi,
    SubCPMK,
    TindakLanjutNilai,
    User,
)
from app.services import academic, assessment
from app.services.access import require_class_access
from app.services.curriculum import conflict, snapshot, transaction


def _followup_rows_query():
    student_user = aliased(User)
    lecturer_user = aliased(User)
    return (
        select(
            TindakLanjutNilai,
            student_user.nama.label("mahasiswa_nama"),
            student_user.nim_nidn.label("mahasiswa_nim"),
            lecturer_user.nama.label("dosen_nama"),
            PeriodeAkademik.id.label("periode_id"),
            PeriodeAkademik.tahun_mulai.label("tahun_mulai"),
            PeriodeAkademik.semester.label("semester"),
            PeriodeAkademik.status.label("status_periode"),
            MataKuliah.kode_mk.label("kode_mk"),
            KurikulumMK.nama_mk.label("nama_mk"),
            Prodi.kode_prodi.label("kode_prodi"),
            KelasPeriode.kode_kelas.label("kode_kelas"),
            KelasPeriode.semester_studi.label("semester_studi"),
            CPMK.kode_cpmk.label("kode_cpmk"),
            CPMK.deskripsi.label("deskripsi_cpmk"),
            InstrumenPenilaian.nama_instrumen.label("instrumen_nama"),
            InstrumenPenilaian.jenis_instrumen.label("instrumen_jenis"),
        )
        .join(student_user, TindakLanjutNilai.mahasiswa_id == student_user.id)
        .join(lecturer_user, TindakLanjutNilai.dosen_id == lecturer_user.id)
        .join(KelasMK, TindakLanjutNilai.kelas_mk_id == KelasMK.id)
        .join(KelasPeriode, KelasMK.kelas_periode_id == KelasPeriode.id)
        .join(PeriodeAkademik, KelasPeriode.periode_id == PeriodeAkademik.id)
        .join(Prodi, PeriodeAkademik.prodi_id == Prodi.id)
        .join(KurikulumMK, KelasMK.kurikulum_mk_id == KurikulumMK.id)
        .join(MataKuliah, KurikulumMK.mk_id == MataKuliah.id)
        .join(CPMK, TindakLanjutNilai.cpmk_id == CPMK.id)
        .outerjoin(InstrumenPenilaian, TindakLanjutNilai.instrumen_id == InstrumenPenilaian.id)
    )


def _serialize_followup(record_tuple) -> dict:
    (
        row,
        mahasiswa_nama,
        mahasiswa_nim,
        dosen_nama,
        periode_id,
        tahun_mulai,
        semester,
        status_periode,
        kode_mk,
        nama_mk,
        kode_prodi,
        kode_kelas,
        semester_studi,
        kode_cpmk,
        deskripsi_cpmk,
        instrumen_nama,
        instrumen_jenis,
    ) = record_tuple
    tingkat = (semester_studi + 1) // 2
    return {
        "id": row.id,
        "kelas_mk_id": row.kelas_mk_id,
        "mahasiswa_id": row.mahasiswa_id,
        "mahasiswa_nama": mahasiswa_nama,
        "mahasiswa_nim": mahasiswa_nim,
        "dosen_id": row.dosen_id,
        "dosen_nama": dosen_nama,
        "periode_id": periode_id,
        "tahun_akademik": f"{tahun_mulai}/{tahun_mulai + 1}",
        "semester": semester,
        "status_periode": status_periode,
        "kode_mk": kode_mk,
        "nama_mk": nama_mk,
        "kelas": f"{kode_prodi}-{tingkat}{kode_kelas}",
        "cpmk_id": row.cpmk_id,
        "kode_cpmk": kode_cpmk,
        "deskripsi_cpmk": deskripsi_cpmk,
        "instrumen_id": row.instrumen_id,
        "instrumen_nama": instrumen_nama,
        "instrumen_jenis": instrumen_jenis,
        "judul": row.judul,
        "instruksi": row.instruksi,
        "tautan_referensi": row.tautan_referensi,
        "tenggat": row.tenggat,
        "status": row.status,
        "catatan_mahasiswa": row.catatan_mahasiswa,
        "tautan_hasil": row.tautan_hasil,
        "waktu_serah": row.waktu_serah,
        "nilai_sebelum": row.nilai_sebelum,
        "nilai_sesudah": row.nilai_sesudah,
        "catatan_dosen": row.catatan_dosen,
        "waktu_review": row.waktu_review,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
    }


def _load_serialized_followup(db, followup_id: UUID) -> dict:
    row = db.execute(_followup_rows_query().where(TindakLanjutNilai.id == followup_id)).first()
    if row is None:
        raise HTTPException(404, "Tugas tambahan tidak ditemukan")
    return _serialize_followup(row)


def _followup_snapshot(row: TindakLanjutNilai) -> dict:
    return {
        **snapshot(row),
        "nilai_sebelum": format(row.nilai_sebelum, ".2f")
        if row.nilai_sebelum is not None
        else None,
        "nilai_sesudah": format(row.nilai_sesudah, ".2f")
        if row.nilai_sesudah is not None
        else None,
    }


def _create_notification(
    db,
    *,
    user_id: UUID,
    jenis: str,
    judul: str,
    pesan: str,
    tautan: str | None = None,
    referensi_id: UUID | None = None,
) -> Notifikasi:
    item = Notifikasi(
        user_id=user_id,
        jenis=jenis,
        judul=judul[:160],
        pesan=pesan,
        tautan=tautan,
        referensi_id=referensi_id,
    )
    db.add(item)
    return item


def _verify_active_participant(db, user, course, klass, periode, mk, mahasiswa_id: UUID) -> User:
    student = db.scalar(
        select(User)
        .join(PesertaKelasMK, PesertaKelasMK.mahasiswa_id == User.id)
        .join(Mahasiswa, Mahasiswa.id == User.id)
        .join(Angkatan, Angkatan.id == Mahasiswa.angkatan_id)
        .join(MahasiswaPeriode, MahasiswaPeriode.mahasiswa_id == User.id)
        .where(
            PesertaKelasMK.kelas_mk_id == course.id,
            PesertaKelasMK.mk_id == mk.mk_id,
            User.id == mahasiswa_id,
            User.role == "Mahasiswa",
            User.aktif.is_(True),
            User.prodi_id == user.prodi_id,
            Mahasiswa.angkatan_id == klass.angkatan_id,
            Angkatan.prodi_id == user.prodi_id,
            Angkatan.kurikulum_id == mk.kurikulum_id,
            MahasiswaPeriode.periode_id == periode.id,
            MahasiswaPeriode.kelas_periode_id == klass.id,
            MahasiswaPeriode.status == "Aktif",
        )
    )
    if student is None:
        raise HTTPException(404, "Mahasiswa aktif tidak ditemukan pada kelas ini")
    return student


def _verify_cpmk_and_instrument(
    db, design_id: UUID, cpmk_id: UUID, instrumen_id: UUID | None
) -> tuple[CPMK, InstrumenPenilaian | None]:
    cpmk = db.scalar(select(CPMK).where(CPMK.id == cpmk_id, CPMK.rancangan_id == design_id))
    if cpmk is None:
        raise HTTPException(404, "CPMK tidak ditemukan pada rancangan kelas ini")

    instrumen = None
    if instrumen_id is not None:
        instrumen = db.scalar(
            select(InstrumenPenilaian)
            .join(SubCPMK, InstrumenPenilaian.sub_cpmk_id == SubCPMK.id)
            .where(
                InstrumenPenilaian.id == instrumen_id,
                SubCPMK.cpmk_id == cpmk.id,
            )
        )
        if instrumen is None:
            raise HTTPException(404, "Instrumen tidak ditemukan pada CPMK yang dipilih")
    return cpmk, instrumen


def list_class_followups(
    db, user, class_id: UUID, *, mahasiswa_id: UUID | None = None
) -> list[dict]:
    require_class_access(db, user, class_id)
    query = _followup_rows_query().where(TindakLanjutNilai.kelas_mk_id == class_id)
    if user.role == "Mahasiswa":
        query = query.where(TindakLanjutNilai.mahasiswa_id == user.id)
    elif mahasiswa_id is not None:
        query = query.where(TindakLanjutNilai.mahasiswa_id == mahasiswa_id)
    rows = db.execute(query.order_by(TindakLanjutNilai.created_at.desc())).all()
    return [_serialize_followup(row) for row in rows]


def list_student_followups(db, user, *, periode_id: UUID | None = None) -> list[dict]:
    if user.role != "Mahasiswa":
        raise HTTPException(403, "Hanya Mahasiswa yang dapat mengakses daftar ini")
    query = _followup_rows_query().where(TindakLanjutNilai.mahasiswa_id == user.id)
    if periode_id is not None:
        query = query.where(PeriodeAkademik.id == periode_id)
    rows = db.execute(query.order_by(TindakLanjutNilai.created_at.desc())).all()
    return [_serialize_followup(row) for row in rows]


def create_followup(db, user, class_id: UUID, payload) -> dict:
    if user.role != "Dosen":
        raise HTTPException(403, "Hanya Dosen pengampu yang dapat membuat tugas tambahan")
    with transaction(db):
        initial = require_class_access(db, user, class_id)
        academic.period(db, user, initial[2].id, edit=True)
        course, klass, periode, mk, master_mk, design, _ = require_class_access(db, user, class_id)
        design = assessment.design(db, user, design.id, lock=True)

        _verify_active_participant(db, user, course, klass, periode, mk, payload.mahasiswa_id)
        cpmk, instrumen = _verify_cpmk_and_instrument(
            db, design.id, payload.cpmk_id, payload.instrumen_id
        )

        nilai_sebelum = None
        if instrumen is not None:
            existing_grade = db.scalar(
                select(NilaiMahasiswa).where(
                    NilaiMahasiswa.kelas_mk_id == course.id,
                    NilaiMahasiswa.mahasiswa_id == payload.mahasiswa_id,
                    NilaiMahasiswa.instrumen_id == instrumen.id,
                )
            )
            if existing_grade is not None:
                nilai_sebelum = existing_grade.nilai_mentah

        now = datetime.now(UTC)
        row = TindakLanjutNilai(
            kelas_mk_id=course.id,
            mahasiswa_id=payload.mahasiswa_id,
            dosen_id=user.id,
            cpmk_id=cpmk.id,
            instrumen_id=instrumen.id if instrumen else None,
            judul=payload.judul,
            instruksi=payload.instruksi,
            tautan_referensi=payload.tautan_referensi,
            tenggat=payload.tenggat,
            status="Dikirim",
            nilai_sebelum=nilai_sebelum,
            created_at=now,
            updated_at=now,
        )
        db.add(row)
        db.flush()
        academic.record(
            db,
            user,
            "create",
            row,
            periode_id=periode.id,
            after=_followup_snapshot(row),
        )
        target_label = (
            f"{cpmk.kode_cpmk} ({instrumen.nama_instrumen})" if instrumen else cpmk.kode_cpmk
        )
        _create_notification(
            db,
            user_id=payload.mahasiswa_id,
            jenis="tindak_lanjut_baru",
            judul=f"Tugas Tambahan · {master_mk.kode_mk}",
            pesan=(
                f'{user.nama} memberikan tugas tambahan "{row.judul}" '
                f"untuk meningkatkan capaian {target_label} pada {mk.nama_mk}."
            ),
            tautan="/mahasiswa/tugas-tambahan",
            referensi_id=row.id,
        )
        created_id = row.id
    return _load_serialized_followup(db, created_id)


def submit_followup(db, user, followup_id: UUID, payload) -> dict:
    if user.role != "Mahasiswa":
        raise HTTPException(403, "Hanya Mahasiswa yang dapat menyerahkan tugas tambahan")
    with transaction(db):
        row = db.scalar(
            select(TindakLanjutNilai)
            .where(
                TindakLanjutNilai.id == followup_id,
                TindakLanjutNilai.mahasiswa_id == user.id,
            )
            .with_for_update()
        )
        if row is None:
            raise HTTPException(404, "Tugas tambahan tidak ditemukan")
        course, _, periode, mk, master_mk, _, _ = require_class_access(db, user, row.kelas_mk_id)
        if periode.status != "Dibuka":
            conflict("Periode ditutup; penyerahan tugas tambahan tidak dapat dilakukan")
        if row.status not in ("Dikirim", "Diserahkan"):
            conflict("Tugas tambahan ini sudah selesai atau dibatalkan")

        before = _followup_snapshot(row)
        now = datetime.now(UTC)
        row.tautan_hasil = payload.tautan_hasil
        row.catatan_mahasiswa = payload.catatan_mahasiswa
        row.status = "Diserahkan"
        row.waktu_serah = now
        row.updated_at = now
        db.flush()
        academic.record(
            db,
            user,
            "update",
            row,
            before,
            periode_id=periode.id,
            after=_followup_snapshot(row),
        )
        cpmk = db.scalar(select(CPMK).where(CPMK.id == row.cpmk_id))
        cpmk_code = cpmk.kode_cpmk if cpmk else "CPMK"
        _create_notification(
            db,
            user_id=row.dosen_id,
            jenis="tindak_lanjut_diserahkan",
            judul=f"Tugas Diserahkan · {master_mk.kode_mk}",
            pesan=(
                f'{user.nama} telah menyerahkan tugas tambahan "{row.judul}" '
                f"({cpmk_code} · {mk.nama_mk})."
            ),
            tautan=f"/dosen/mahasiswa/{course.id}/{row.mahasiswa_id}",
            referensi_id=row.id,
        )
    return _load_serialized_followup(db, followup_id)


def review_followup(db, user, followup_id: UUID, payload) -> dict:
    if user.role != "Dosen":
        raise HTTPException(403, "Hanya Dosen pengampu yang dapat mereview tugas tambahan")
    with transaction(db):
        row = db.scalar(
            select(TindakLanjutNilai).where(TindakLanjutNilai.id == followup_id).with_for_update()
        )
        if row is None:
            raise HTTPException(404, "Tugas tambahan tidak ditemukan")
        initial = require_class_access(db, user, row.kelas_mk_id)
        academic.period(db, user, initial[2].id, edit=True)
        course, klass, periode, mk, master_mk, design, _ = require_class_access(
            db, user, row.kelas_mk_id
        )
        design = assessment.design(db, user, design.id, lock=True)

        if row.status not in ("Dikirim", "Diserahkan"):
            conflict("Tugas tambahan ini sudah selesai atau dibatalkan")

        before = _followup_snapshot(row)
        now = datetime.now(UTC)

        target_instrumen_id = payload.instrumen_id or row.instrumen_id
        cpmk, target_instrumen = _verify_cpmk_and_instrument(
            db, design.id, row.cpmk_id, target_instrumen_id
        )

        if payload.nilai_sesudah is not None:
            if target_instrumen is None:
                conflict("Pilih instrumen target pada CPMK ini untuk memperbarui nilai")
            if not assessment.summary(db, user, design).siap_dinilai:
                conflict("Rancangan belum siap dinilai: lengkapi pemetaan dan bobot 100%")
            _verify_active_participant(db, user, course, klass, periode, mk, row.mahasiswa_id)

            grade_row = db.scalar(
                select(NilaiMahasiswa).where(
                    NilaiMahasiswa.kelas_mk_id == course.id,
                    NilaiMahasiswa.mahasiswa_id == row.mahasiswa_id,
                    NilaiMahasiswa.instrumen_id == target_instrumen.id,
                )
            )
            grade_before = assessment.row_snapshot(grade_row) if grade_row else None
            if grade_row is not None:
                row.nilai_sebelum = grade_row.nilai_mentah
                grade_row.nilai_mentah = payload.nilai_sesudah
                grade_row.diubah_oleh = user.id
                grade_row.waktu_input = now
                grade_action = "update"
            else:
                grade_row = NilaiMahasiswa(
                    kelas_mk_id=course.id,
                    mahasiswa_id=row.mahasiswa_id,
                    instrumen_id=target_instrumen.id,
                    nilai_mentah=payload.nilai_sesudah,
                    diubah_oleh=user.id,
                    waktu_input=now,
                )
                db.add(grade_row)
                grade_action = "create"
            db.flush()
            academic.record(
                db,
                user,
                grade_action,
                grade_row,
                grade_before,
                periode_id=periode.id,
                after=assessment.row_snapshot(grade_row),
            )
            row.instrumen_id = target_instrumen.id
            row.nilai_sesudah = payload.nilai_sesudah

        row.status = "Selesai"
        row.catatan_dosen = payload.catatan_dosen
        row.waktu_review = now
        row.updated_at = now
        db.flush()
        academic.record(
            db,
            user,
            "update",
            row,
            before,
            periode_id=periode.id,
            after=_followup_snapshot(row),
        )

        if row.nilai_sesudah is not None and target_instrumen is not None:
            nilai_str = format(row.nilai_sesudah, ".2f").replace(".", ",")
            pesan = (
                f'Tugas tambahan "{row.judul}" pada {mk.nama_mk} telah direview oleh '
                f"{user.nama}. Nilai {target_instrumen.nama_instrumen} ({cpmk.kode_cpmk}) "
                f"diperbarui menjadi {nilai_str}."
            )
        else:
            pesan = (
                f'Tugas tambahan "{row.judul}" pada {mk.nama_mk} ({cpmk.kode_cpmk}) '
                f"telah selesai direview oleh {user.nama}."
            )
        _create_notification(
            db,
            user_id=row.mahasiswa_id,
            jenis="tindak_lanjut_selesai",
            judul=f"Tugas Tambahan Direview · {master_mk.kode_mk}",
            pesan=pesan,
            tautan="/mahasiswa/tugas-tambahan",
            referensi_id=row.id,
        )
    return _load_serialized_followup(db, followup_id)


def cancel_followup(db, user, followup_id: UUID) -> dict:
    if user.role != "Dosen":
        raise HTTPException(403, "Hanya Dosen pengampu yang dapat membatalkan tugas tambahan")
    with transaction(db):
        row = db.scalar(
            select(TindakLanjutNilai).where(TindakLanjutNilai.id == followup_id).with_for_update()
        )
        if row is None:
            raise HTTPException(404, "Tugas tambahan tidak ditemukan")
        initial = require_class_access(db, user, row.kelas_mk_id)
        academic.period(db, user, initial[2].id, edit=True)
        _, _, periode, _, _, _, _ = require_class_access(db, user, row.kelas_mk_id)
        if row.status not in ("Dikirim", "Diserahkan"):
            conflict("Tugas tambahan yang sudah selesai atau dibatalkan tidak dapat diubah")
        before = _followup_snapshot(row)
        row.status = "Dibatalkan"
        row.updated_at = datetime.now(UTC)
        db.flush()
        academic.record(
            db,
            user,
            "update",
            row,
            before,
            periode_id=periode.id,
            after=_followup_snapshot(row),
        )
    return _load_serialized_followup(db, followup_id)


def list_notifications(db, user, *, limit: int = 30) -> dict:
    unread_count = (
        db.scalar(
            select(func.count(Notifikasi.id)).where(
                Notifikasi.user_id == user.id,
                Notifikasi.dibaca.is_(False),
            )
        )
        or 0
    )
    items = list(
        db.scalars(
            select(Notifikasi)
            .where(Notifikasi.user_id == user.id)
            .order_by(Notifikasi.created_at.desc())
            .limit(min(max(limit, 1), 100))
        )
    )
    return {"unread_count": unread_count, "items": items}


def mark_notification_read(db, user, notification_id: UUID) -> Notifikasi:
    with transaction(db):
        row = db.scalar(
            select(Notifikasi)
            .where(Notifikasi.id == notification_id, Notifikasi.user_id == user.id)
            .with_for_update()
        )
        if row is None:
            raise HTTPException(404, "Notifikasi tidak ditemukan")
        row.dibaca = True
    return row


def mark_all_notifications_read(db, user) -> dict:
    with transaction(db):
        db.execute(
            update(Notifikasi)
            .where(Notifikasi.user_id == user.id, Notifikasi.dibaca.is_(False))
            .values(dibaca=True)
        )
    return {"status": "ok"}
