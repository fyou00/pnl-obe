"""RPS (Rencana Pembelajaran Semester) service aligned with PNL TI 2024 format."""

from __future__ import annotations

from collections import Counter
from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import (
    CPMK,
    CPMKCPL,
    MKCPL,
    InstrumenPenilaian,
    KelasMK,
    KelasPeriode,
    Kurikulum,
    KurikulumMK,
    MasterCPL,
    MataKuliah,
    PeriodeAkademik,
    Prodi,
    RancanganPenilaian,
    RpsDokumen,
    RpsPertemuan,
    SubCPMK,
    User,
)
from app.schemas.rps import (
    RpsAdminListItem,
    RpsCplItem,
    RpsCpmkItem,
    RpsDocumentResponse,
    RpsDocumentUpsert,
    RpsKelasInfo,
    RpsPertemuanView,
    RpsReviewAction,
    RpsSubCpmkItem,
)
from app.services import academic, assessment
from app.services.access import require_class_access
from app.services.curriculum import conflict, snapshot, transaction

ZERO = Decimal("0.00")


def _split_decimal(total: Decimal, parts: int) -> list[Decimal]:
    if parts <= 0:
        return []
    total_cents = int((total * 100).quantize(Decimal("1")))
    base_cents, rem_cents = divmod(total_cents, parts)
    return [
        (Decimal(base_cents + (1 if idx < rem_cents else 0)) / Decimal(100)).quantize(
            Decimal("0.01")
        )
        for idx in range(parts)
    ]


def _week_label(start: int, end: int) -> str:
    return str(start) if start == end else f"{start}-{end}"


def _design_for_read(db: Session, user: User, design_id: UUID) -> RancanganPenilaian:
    if user.role == "Dosen":
        return assessment.design(db, user, design_id)
    if user.role == "Admin":
        assigned = (
            select(KelasMK.id)
            .join(KelasPeriode, KelasMK.kelas_periode_id == KelasPeriode.id)
            .where(
                KelasMK.rancangan_id == RancanganPenilaian.id,
                KelasMK.kurikulum_mk_id == RancanganPenilaian.kurikulum_mk_id,
                KelasPeriode.periode_id == RancanganPenilaian.periode_id,
            )
            .exists()
        )
        row = db.scalar(
            select(RancanganPenilaian)
            .join(PeriodeAkademik, RancanganPenilaian.periode_id == PeriodeAkademik.id)
            .join(KurikulumMK, RancanganPenilaian.kurikulum_mk_id == KurikulumMK.id)
            .join(Kurikulum, KurikulumMK.kurikulum_id == Kurikulum.id)
            .where(
                RancanganPenilaian.id == design_id,
                PeriodeAkademik.prodi_id == user.prodi_id,
                Kurikulum.prodi_id == user.prodi_id,
                assigned,
            )
        )
        if row is None:
            raise HTTPException(404, "Rancangan tidak ditemukan pada prodi ini")
        return row
    raise HTTPException(403, "Peran tidak memiliki akses ke endpoint rancangan RPS")


def _design_for_admin_review(db: Session, user: User, design_id: UUID) -> RancanganPenilaian:
    if user.role != "Admin":
        raise HTTPException(403, "Pengesahan RPS hanya dapat dilakukan oleh Admin/Kaprodi")
    initial = _design_for_read(db, user, design_id)
    academic.period(db, user, initial.periode_id, edit=True)
    row = db.scalar(
        select(RancanganPenilaian)
        .where(RancanganPenilaian.id == design_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if row is None:
        raise HTTPException(404, "Rancangan tidak ditemukan")
    return row


def _design_for_lecturer_write(db: Session, user: User, design_id: UUID) -> RancanganPenilaian:
    """Lock period and design for RPS narrative/schedule editing (allowed even after grades exist)."""
    initial = assessment.design(db, user, design_id)
    academic.period(db, user, initial.periode_id, edit=True)
    return assessment.design(db, user, design_id, lock=True)


def _default_kaprodi_name(db: Session, prodi_id: UUID) -> str | None:
    admin_user = db.scalar(
        select(User)
        .where(User.prodi_id == prodi_id, User.role == "Admin", User.aktif.is_(True))
        .order_by(User.id)
        .limit(1)
    )
    return admin_user.nama if admin_user else None


def _compute_design_assessment_context(db: Session, design_row: RancanganPenilaian):
    """Collect ordered CPLs, CPMKs, Sub-CPMKs, and auto-computed Decimal weights."""
    kmk = db.get(KurikulumMK, design_row.kurikulum_mk_id)
    cpl_rows = db.execute(
        select(MasterCPL, MKCPL.urutan_rps)
        .join(MKCPL, MKCPL.cpl_id == MasterCPL.id)
        .where(
            MKCPL.kurikulum_mk_id == kmk.id,
            MasterCPL.kurikulum_id == kmk.kurikulum_id,
        )
        .order_by(MKCPL.urutan_rps.nulls_last(), MasterCPL.kode_cpl, MasterCPL.id)
    ).all()
    cpl_items = [
        RpsCplItem(
            id=cpl.id,
            kode_cpl=cpl.kode_cpl,
            kategori=cpl.kategori,
            deskripsi=cpl.deskripsi,
            urutan_rps=urutan,
        )
        for cpl, urutan in cpl_rows
    ]
    cpl_code_by_id = {item.id: item.kode_cpl for item in cpl_items}

    cpmk_rows = list(
        db.scalars(
            select(CPMK).where(CPMK.rancangan_id == design_row.id).order_by(CPMK.kode_cpmk, CPMK.id)
        )
    )
    cpmk_ids = [c.id for c in cpmk_rows]

    cpl_links_by_cpmk: dict[UUID, list[UUID]] = {cid: [] for cid in cpmk_ids}
    if cpmk_ids:
        for link in db.scalars(
            select(CPMKCPL).where(CPMKCPL.cpmk_id.in_(cpmk_ids)).order_by(CPMKCPL.cpl_id)
        ):
            cpl_links_by_cpmk[link.cpmk_id].append(link.cpl_id)

    sub_rows = (
        list(
            db.scalars(
                select(SubCPMK)
                .where(SubCPMK.cpmk_id.in_(cpmk_ids))
                .order_by(SubCPMK.kode_sub, SubCPMK.id)
            )
        )
        if cpmk_ids
        else []
    )
    sub_ids = [s.id for s in sub_rows]

    inst_rows = (
        list(
            db.scalars(
                select(InstrumenPenilaian)
                .where(InstrumenPenilaian.sub_cpmk_id.in_(sub_ids))
                .order_by(InstrumenPenilaian.id)
            )
        )
        if sub_ids
        else []
    )

    sub_reg_weight: dict[UUID, Decimal] = {sid: ZERO for sid in sub_ids}
    sub_tot_weight: dict[UUID, Decimal] = {sid: ZERO for sid in sub_ids}
    uts_total = ZERO
    uas_total = ZERO
    total_rancangan = ZERO

    for inst in inst_rows:
        w = Decimal(inst.bobot_persentase).quantize(Decimal("0.01"))
        total_rancangan += w
        sub_tot_weight[inst.sub_cpmk_id] = (sub_tot_weight[inst.sub_cpmk_id] + w).quantize(
            Decimal("0.01")
        )
        if inst.jenis_instrumen in ("Tugas", "Kuis"):
            sub_reg_weight[inst.sub_cpmk_id] = (sub_reg_weight[inst.sub_cpmk_id] + w).quantize(
                Decimal("0.01")
            )
        elif inst.jenis_instrumen == "UTS":
            uts_total = (uts_total + w).quantize(Decimal("0.01"))
        elif inst.jenis_instrumen == "UAS":
            uas_total = (uas_total + w).quantize(Decimal("0.01"))

    cpmk_by_id = {c.id: c for c in cpmk_rows}
    subs_by_cpmk: dict[UUID, list[RpsSubCpmkItem]] = {cid: [] for cid in cpmk_ids}
    all_sub_items: list[RpsSubCpmkItem] = []

    for sub in sub_rows:
        parent = cpmk_by_id[sub.cpmk_id]
        sub_item = RpsSubCpmkItem(
            id=sub.id,
            cpmk_id=sub.cpmk_id,
            kode_cpmk=parent.kode_cpmk,
            kode_sub=sub.kode_sub,
            deskripsi=sub.deskripsi,
            bobot_reguler=sub_reg_weight[sub.id],
            bobot_total=sub_tot_weight[sub.id],
        )
        subs_by_cpmk[sub.cpmk_id].append(sub_item)
        all_sub_items.append(sub_item)

    cpmk_items: list[RpsCpmkItem] = []
    for c in cpmk_rows:
        linked_ids = cpl_links_by_cpmk[c.id]
        # Order linked CPL codes following MK-CPL urutan_rps
        ordered_codes = [item.kode_cpl for item in cpl_items if item.id in set(linked_ids)] or [
            cpl_code_by_id[cid] for cid in linked_ids if cid in cpl_code_by_id
        ]
        cpmk_items.append(
            RpsCpmkItem(
                id=c.id,
                kode_cpmk=c.kode_cpmk,
                deskripsi=c.deskripsi,
                cpl_ids=linked_ids,
                kode_cpl_list=ordered_codes,
                sub_cpmk=subs_by_cpmk[c.id],
            )
        )

    all_mapped = bool(cpmk_rows) and all(len(cpl_links_by_cpmk[c.id]) > 0 for c in cpmk_rows)
    rancangan_siap = all_mapped and total_rancangan == Decimal("100.00")

    return {
        "cpl_items": cpl_items,
        "cpmk_items": cpmk_items,
        "sub_items": all_sub_items,
        "sub_by_id": {item.id: item for item in all_sub_items},
        "uts_total": uts_total,
        "uas_total": uas_total,
        "total_rancangan": total_rancangan.quantize(Decimal("0.01")),
        "rancangan_siap": rancangan_siap,
    }


def _compute_meeting_views(
    meetings: list[RpsPertemuan],
    sub_by_id: dict[UUID, RpsSubCpmkItem],
    uts_total: Decimal,
    uas_total: Decimal,
) -> tuple[list[RpsPertemuanView], Decimal]:
    """Derive Column (8) Bobot Penilaian (%) automatically from linked Sub-CPMK / UTS / UAS."""
    sub_usage_counts = Counter(
        m.sub_cpmk_id
        for m in meetings
        if m.tipe_pertemuan == "Reguler" and m.sub_cpmk_id in sub_by_id
    )
    sub_splits: dict[UUID, list[Decimal]] = {
        sid: _split_decimal(sub_by_id[sid].bobot_reguler, count)
        for sid, count in sub_usage_counts.items()
    }
    sub_cursor: dict[UUID, int] = {sid: 0 for sid in sub_usage_counts}

    views: list[RpsPertemuanView] = []
    total_bobot = ZERO

    for row in meetings:
        sub_item = sub_by_id.get(row.sub_cpmk_id) if row.sub_cpmk_id else None
        if row.tipe_pertemuan == "UTS":
            bobot = uts_total
            tampil = row.kemampuan_akhir or "Evaluasi Tengah Semester / Ujian Tengah Semester"
        elif row.tipe_pertemuan == "UAS":
            bobot = uas_total
            tampil = row.kemampuan_akhir or "Evaluasi Akhir Semester / Ujian Akhir Semester"
        else:
            if row.sub_cpmk_id and row.sub_cpmk_id in sub_splits:
                idx = sub_cursor[row.sub_cpmk_id]
                bobot = sub_splits[row.sub_cpmk_id][idx]
                sub_cursor[row.sub_cpmk_id] = idx + 1
            else:
                bobot = ZERO
            tampil = row.kemampuan_akhir or (sub_item.deskripsi if sub_item else "")

        total_bobot = (total_bobot + bobot).quantize(Decimal("0.01"))
        views.append(
            RpsPertemuanView(
                id=row.id,
                urutan=row.urutan,
                minggu_mulai=row.minggu_mulai,
                minggu_selesai=row.minggu_selesai,
                minggu_label=_week_label(row.minggu_mulai, row.minggu_selesai),
                tipe_pertemuan=row.tipe_pertemuan,
                sub_cpmk_id=row.sub_cpmk_id,
                kode_sub=sub_item.kode_sub if sub_item else None,
                kode_cpmk=sub_item.kode_cpmk if sub_item else None,
                kemampuan_akhir=row.kemampuan_akhir,
                kemampuan_akhir_tampil=tampil,
                indikator=list(row.indikator or []),
                kriteria_bentuk=row.kriteria_bentuk,
                metode_scl=list(row.metode_scl or []),
                pengalaman_belajar_luring=row.pengalaman_belajar_luring,
                estimasi_waktu=row.estimasi_waktu,
                media_daring=row.media_daring,
                materi_pembelajaran=row.materi_pembelajaran,
                bobot_penilaian=bobot,
            )
        )

    return views, total_bobot


def _build_default_meetings(
    sub_items: list[RpsSubCpmkItem],
    uts_total: Decimal,
    uas_total: Decimal,
) -> tuple[list[RpsPertemuanView], Decimal]:
    """Provide helpful starter schedule (with UTS week 8 & UAS week 16) before first save."""
    pre_subs = sub_items[: max(1, len(sub_items) // 2)] if sub_items else []
    post_subs = sub_items[max(1, len(sub_items) // 2) :] if len(sub_items) > 1 else []

    draft_rows: list[RpsPertemuan] = []
    order = 1

    def _spread_weeks(items: list[RpsSubCpmkItem], start_w: int, end_w: int):
        nonlocal order
        if not items:
            return
        total_weeks = end_w - start_w + 1
        step = max(1, total_weeks // len(items))
        cur = start_w
        for idx, sub in enumerate(items):
            if cur > end_w:
                break
            nxt = end_w if idx == len(items) - 1 else min(end_w, cur + step - 1)
            draft_rows.append(
                RpsPertemuan(
                    id=None,
                    rps_id=None,
                    urutan=order,
                    minggu_mulai=cur,
                    minggu_selesai=nxt,
                    tipe_pertemuan="Reguler",
                    sub_cpmk_id=sub.id,
                    kemampuan_akhir=None,
                    indikator=[],
                    kriteria_bentuk=None,
                    metode_scl=[],
                    pengalaman_belajar_luring=None,
                    estimasi_waktu=None,
                    media_daring=None,
                    materi_pembelajaran=None,
                )
            )
            order += 1
            cur = nxt + 1

    _spread_weeks(pre_subs, 1, 7)
    draft_rows.append(
        RpsPertemuan(
            id=None,
            rps_id=None,
            urutan=order,
            minggu_mulai=8,
            minggu_selesai=8,
            tipe_pertemuan="UTS",
            sub_cpmk_id=None,
            kemampuan_akhir="Evaluasi Tengah Semester / Ujian Tengah Semester",
            indikator=[],
            kriteria_bentuk=None,
            metode_scl=[],
            pengalaman_belajar_luring=None,
            estimasi_waktu=None,
            media_daring=None,
            materi_pembelajaran=None,
        )
    )
    order += 1
    _spread_weeks(post_subs, 9, 15)
    draft_rows.append(
        RpsPertemuan(
            id=None,
            rps_id=None,
            urutan=order,
            minggu_mulai=16,
            minggu_selesai=16,
            tipe_pertemuan="UAS",
            sub_cpmk_id=None,
            kemampuan_akhir="Evaluasi Akhir Semester / Ujian Akhir Semester",
            indikator=[],
            kriteria_bentuk=None,
            metode_scl=[],
            pengalaman_belajar_luring=None,
            estimasi_waktu=None,
            media_daring=None,
            materi_pembelajaran=None,
        )
    )

    sub_by_id = {item.id: item for item in sub_items}
    return _compute_meeting_views(draft_rows, sub_by_id, uts_total, uas_total)


def build_rps_response(
    db: Session, user: User, design_row: RancanganPenilaian
) -> RpsDocumentResponse:
    periode = db.get(PeriodeAkademik, design_row.periode_id)
    kmk = db.get(KurikulumMK, design_row.kurikulum_mk_id)
    mk = db.get(MataKuliah, kmk.mk_id)
    kurikulum = db.get(Kurikulum, kmk.kurikulum_id)
    prodi = db.get(Prodi, periode.prodi_id)
    dosen = db.get(User, design_row.dosen_id)

    class_rows = db.execute(
        select(KelasMK, KelasPeriode)
        .join(KelasPeriode, KelasMK.kelas_periode_id == KelasPeriode.id)
        .where(
            KelasMK.rancangan_id == design_row.id,
            KelasPeriode.periode_id == design_row.periode_id,
        )
        .order_by(KelasPeriode.semester_studi, KelasPeriode.kode_kelas)
    ).all()
    kelas_pengguna = [
        RpsKelasInfo(
            kelas_mk_id=km.id,
            label=f"{prodi.kode_prodi}-{kp.tingkat}{kp.kode_kelas}",
            semester_studi=kp.semester_studi,
        )
        for km, kp in class_rows
    ]

    ctx = _compute_design_assessment_context(db, design_row)
    ada_nilai = assessment.has_grades(db, design_row.id)

    doc = db.scalar(select(RpsDokumen).where(RpsDokumen.rancangan_id == design_row.id))
    if doc is not None:
        meetings = list(
            db.scalars(
                select(RpsPertemuan)
                .where(RpsPertemuan.rps_id == doc.id)
                .order_by(RpsPertemuan.urutan, RpsPertemuan.minggu_mulai)
            )
        )
        pertemuan_views, total_bobot_pertemuan = _compute_meeting_views(
            meetings, ctx["sub_by_id"], ctx["uts_total"], ctx["uas_total"]
        )
        disahkan_user = db.get(User, doc.disahkan_oleh) if doc.disahkan_oleh else None
        status_rps = doc.status_rps
    else:
        pertemuan_views, total_bobot_pertemuan = _build_default_meetings(
            ctx["sub_items"], ctx["uts_total"], ctx["uas_total"]
        )
        disahkan_user = None
        status_rps = "Draft"

    period_open = periode.status == "Dibuka"
    is_owner_dosen = user.role == "Dosen" and design_row.dosen_id == user.id
    is_admin = user.role == "Admin" and periode.prodi_id == user.prodi_id

    dapat_diedit = is_owner_dosen and period_open and status_rps != "Disahkan"
    dapat_diajukan = (
        is_owner_dosen
        and period_open
        and doc is not None
        and len(pertemuan_views) > 0
        and status_rps in ("Draft", "Perlu Revisi")
    )
    dapat_ditinjau = is_admin and period_open and doc is not None

    default_jenis = "Praktek" if "praktikum" in kmk.nama_mk.lower() else "Teori"
    default_kaprodi = _default_kaprodi_name(db, prodi.id)

    return RpsDocumentResponse(
        id=doc.id if doc else None,
        tersimpan=doc is not None,
        rancangan_id=design_row.id,
        periode_id=periode.id,
        tahun_akademik=periode.tahun_akademik,
        semester_periode=periode.semester,
        status_periode=periode.status,
        kurikulum_id=kurikulum.id,
        kode_kurikulum=kurikulum.kode_kurikulum,
        nama_kurikulum=kurikulum.nama,
        kurikulum_mk_id=kmk.id,
        prodi_kode=prodi.kode_prodi,
        prodi_nama=prodi.nama_prodi,
        prodi_jenjang=prodi.jenjang,
        kode_mk=mk.kode_mk,
        nama_mk=kmk.nama_mk,
        sks=kmk.sks,
        jam_per_minggu=kmk.jam_per_minggu,
        semester_mk=kmk.semester,
        dosen_id=dosen.id,
        dosen_nama=dosen.nama,
        kelas_pengguna=kelas_pengguna,
        kode_dokumen=doc.kode_dokumen if doc else f"RPS-{mk.kode_mk}",
        rumpun_mk=doc.rumpun_mk if doc else None,
        jenis_mk=doc.jenis_mk if doc else default_jenis,
        tanggal_penyusunan=doc.tanggal_penyusunan if doc else None,
        ketua_rmk_nama=doc.ketua_rmk_nama if doc else None,
        ketua_prodi_nama=(doc.ketua_prodi_nama if doc else None) or default_kaprodi,
        deskripsi_singkat=(doc.deskripsi_singkat if doc is not None else kmk.deskripsi),
        bahan_kajian=list(doc.bahan_kajian or []) if doc else [],
        pustaka_utama=list(doc.pustaka_utama or []) if doc else [],
        pustaka_pendukung=list(doc.pustaka_pendukung or []) if doc else [],
        mata_kuliah_syarat=doc.mata_kuliah_syarat if doc else None,
        status_rps=status_rps,
        catatan_revisi=doc.catatan_revisi if doc else None,
        disahkan_oleh=doc.disahkan_oleh if doc else None,
        disahkan_oleh_nama=disahkan_user.nama if disahkan_user else None,
        disahkan_pada=doc.disahkan_pada if doc else None,
        diperbarui_pada=doc.diperbarui_pada if doc else None,
        dapat_diedit=dapat_diedit,
        dapat_diajukan=dapat_diajukan,
        dapat_ditinjau=dapat_ditinjau,
        rancangan_siap=ctx["rancangan_siap"],
        ada_nilai=ada_nilai,
        cpl_dibebankan=ctx["cpl_items"],
        cpmk=ctx["cpmk_items"],
        sub_cpmk_tersedia=ctx["sub_items"],
        pertemuan=pertemuan_views,
        total_bobot_pertemuan=total_bobot_pertemuan,
        total_bobot_rancangan=ctx["total_rancangan"],
    )


def get_rps_for_design(db: Session, user: User, design_id: UUID) -> RpsDocumentResponse:
    design_row = _design_for_read(db, user, design_id)
    return build_rps_response(db, user, design_row)


def get_rps_for_kelas_mk(db: Session, user: User, kelas_mk_id: UUID) -> RpsDocumentResponse:
    row = require_class_access(db, user, kelas_mk_id)
    design_row = row[5]  # RancanganPenilaian
    return build_rps_response(db, user, design_row)


def upsert_rps_document(
    db: Session, user: User, design_id: UUID, payload: RpsDocumentUpsert
) -> RpsDocumentResponse:
    with transaction(db):
        design_row = _design_for_lecturer_write(db, user, design_id)
        doc = db.scalar(
            select(RpsDokumen)
            .where(RpsDokumen.rancangan_id == design_row.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if doc is not None and doc.status_rps == "Disahkan":
            conflict(
                "RPS sudah disahkan oleh Ketua Prodi; minta revisi dari Kaprodi bila perlu diubah"
            )

        # Validate every referenced sub_cpmk_id belongs to this rancangan_penilaian
        allowed_sub_ids = set(
            db.scalars(
                select(SubCPMK.id)
                .join(CPMK, SubCPMK.cpmk_id == CPMK.id)
                .where(CPMK.rancangan_id == design_row.id)
            )
        )
        for item in payload.pertemuan:
            if item.sub_cpmk_id is not None and item.sub_cpmk_id not in allowed_sub_ids:
                raise HTTPException(
                    404, "Sub-CPMK yang dipilih tidak ditemukan pada rancangan penilaian ini"
                )

        before = snapshot(doc) if doc is not None else None
        now = datetime.now(UTC)

        if doc is None:
            doc = RpsDokumen(
                rancangan_id=design_row.id,
                status_rps="Draft",
            )
            db.add(doc)

        doc.kode_dokumen = payload.kode_dokumen
        doc.rumpun_mk = payload.rumpun_mk
        doc.jenis_mk = payload.jenis_mk
        doc.tanggal_penyusunan = payload.tanggal_penyusunan
        doc.ketua_rmk_nama = payload.ketua_rmk_nama
        doc.ketua_prodi_nama = payload.ketua_prodi_nama
        doc.deskripsi_singkat = payload.deskripsi_singkat
        doc.bahan_kajian = payload.bahan_kajian
        doc.pustaka_utama = payload.pustaka_utama
        doc.pustaka_pendukung = payload.pustaka_pendukung
        doc.mata_kuliah_syarat = payload.mata_kuliah_syarat
        if doc.status_rps == "Diajukan":
            doc.status_rps = "Draft"
        doc.diperbarui_pada = now
        db.flush()

        db.execute(delete(RpsPertemuan).where(RpsPertemuan.rps_id == doc.id))
        sorted_meetings = sorted(
            payload.pertemuan, key=lambda item: (item.minggu_mulai, item.minggu_selesai)
        )
        for idx, item in enumerate(sorted_meetings, start=1):
            db.add(
                RpsPertemuan(
                    rps_id=doc.id,
                    urutan=idx,
                    minggu_mulai=item.minggu_mulai,
                    minggu_selesai=item.minggu_selesai,
                    tipe_pertemuan=item.tipe_pertemuan,
                    sub_cpmk_id=item.sub_cpmk_id if item.tipe_pertemuan == "Reguler" else None,
                    kemampuan_akhir=item.kemampuan_akhir,
                    indikator=item.indikator,
                    kriteria_bentuk=item.kriteria_bentuk,
                    metode_scl=item.metode_scl,
                    pengalaman_belajar_luring=item.pengalaman_belajar_luring,
                    estimasi_waktu=item.estimasi_waktu,
                    media_daring=item.media_daring,
                    materi_pembelajaran=item.materi_pembelajaran,
                )
            )
        db.flush()
        academic.record(
            db,
            user,
            "upsert_rps",
            doc,
            before,
            periode_id=design_row.periode_id,
            after={
                **snapshot(doc),
                "jumlah_pertemuan": len(sorted_meetings),
            },
        )
    return build_rps_response(db, user, design_row)


def submit_rps(db: Session, user: User, design_id: UUID) -> RpsDocumentResponse:
    with transaction(db):
        design_row = _design_for_lecturer_write(db, user, design_id)
        doc = db.scalar(
            select(RpsDokumen)
            .where(RpsDokumen.rancangan_id == design_row.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if doc is None:
            conflict("Simpan draf dokumen RPS terlebih dahulu sebelum mengajukan pengesahan")
        if doc.status_rps == "Disahkan":
            conflict("RPS sudah disahkan")
        if doc.status_rps == "Diajukan":
            conflict("RPS sudah dalam status menunggu pengesahan Kaprodi")
        has_rows = db.scalar(select(RpsPertemuan.id).where(RpsPertemuan.rps_id == doc.id).limit(1))
        if has_rows is None:
            conflict("Tambahkan minimal satu rencana pertemuan mingguan sebelum mengajukan RPS")

        before = snapshot(doc)
        doc.status_rps = "Diajukan"
        doc.catatan_revisi = None
        doc.diperbarui_pada = datetime.now(UTC)
        db.flush()
        academic.record(
            db,
            user,
            "submit_rps",
            doc,
            before,
            periode_id=design_row.periode_id,
            after=snapshot(doc),
        )
    return build_rps_response(db, user, design_row)


def review_rps(
    db: Session, user: User, design_id: UUID, payload: RpsReviewAction
) -> RpsDocumentResponse:
    with transaction(db):
        design_row = _design_for_admin_review(db, user, design_id)
        doc = db.scalar(
            select(RpsDokumen)
            .where(RpsDokumen.rancangan_id == design_row.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if doc is None:
            conflict("Dosen belum menyimpan dokumen RPS untuk rancangan ini")

        before = snapshot(doc)
        now = datetime.now(UTC)

        if payload.aksi == "sahkan":
            if doc.status_rps == "Disahkan":
                conflict("RPS sudah berstatus Disahkan")
            doc.status_rps = "Disahkan"
            doc.catatan_revisi = None
            doc.disahkan_oleh = user.id
            doc.disahkan_pada = now
            if not doc.ketua_prodi_nama:
                doc.ketua_prodi_nama = user.nama
            doc.diperbarui_pada = now
            action_name = "approve_rps"
        else:
            if doc.status_rps not in ("Diajukan", "Disahkan"):
                conflict(
                    "Permintaan revisi hanya berlaku untuk RPS berstatus Diajukan atau Disahkan"
                )
            doc.status_rps = "Perlu Revisi"
            doc.catatan_revisi = payload.catatan_revisi
            doc.disahkan_oleh = None
            doc.disahkan_pada = None
            doc.diperbarui_pada = now
            action_name = "request_revision_rps"

        db.flush()
        academic.record(
            db,
            user,
            action_name,
            doc,
            before,
            periode_id=design_row.periode_id,
            after=snapshot(doc),
        )
    return build_rps_response(db, user, design_row)


def list_period_rps(
    db: Session,
    user: User,
    periode_id: UUID,
    *,
    status_rps: str | None = None,
) -> list[RpsAdminListItem]:
    if user.role != "Admin":
        raise HTTPException(403, "Daftar RPS periode hanya dapat diakses oleh Admin/Kaprodi")
    periode = academic.period(db, user, periode_id)
    prodi = db.get(Prodi, periode.prodi_id)

    assigned = (
        select(KelasMK.id)
        .join(KelasPeriode, KelasMK.kelas_periode_id == KelasPeriode.id)
        .where(
            KelasMK.rancangan_id == RancanganPenilaian.id,
            KelasMK.kurikulum_mk_id == RancanganPenilaian.kurikulum_mk_id,
            KelasPeriode.periode_id == RancanganPenilaian.periode_id,
        )
        .exists()
    )
    rows = db.execute(
        select(RancanganPenilaian, KurikulumMK, MataKuliah, User)
        .join(KurikulumMK, RancanganPenilaian.kurikulum_mk_id == KurikulumMK.id)
        .join(MataKuliah, KurikulumMK.mk_id == MataKuliah.id)
        .join(User, RancanganPenilaian.dosen_id == User.id)
        .where(
            RancanganPenilaian.periode_id == periode.id,
            assigned,
        )
        .order_by(KurikulumMK.semester, MataKuliah.kode_mk, User.nama)
    ).all()

    items: list[RpsAdminListItem] = []
    for design_row, kmk, mk, dosen in rows:
        doc = db.scalar(select(RpsDokumen).where(RpsDokumen.rancangan_id == design_row.id))
        effective_status = doc.status_rps if doc else "Draft"
        if status_rps and effective_status != status_rps:
            continue

        class_rows = db.scalars(
            select(KelasPeriode)
            .join(KelasMK, KelasMK.kelas_periode_id == KelasPeriode.id)
            .where(
                KelasMK.rancangan_id == design_row.id,
                KelasPeriode.periode_id == periode.id,
            )
            .order_by(KelasPeriode.semester_studi, KelasPeriode.kode_kelas)
        ).all()
        kelas_labels = [f"{prodi.kode_prodi}-{kp.tingkat}{kp.kode_kelas}" for kp in class_rows]

        ctx = _compute_design_assessment_context(db, design_row)
        if doc is not None:
            meetings = list(
                db.scalars(
                    select(RpsPertemuan)
                    .where(RpsPertemuan.rps_id == doc.id)
                    .order_by(RpsPertemuan.urutan)
                )
            )
            _, total_bobot = _compute_meeting_views(
                meetings, ctx["sub_by_id"], ctx["uts_total"], ctx["uas_total"]
            )
            meeting_count = len(meetings)
        else:
            total_bobot = ZERO
            meeting_count = 0

        items.append(
            RpsAdminListItem(
                rancangan_id=design_row.id,
                rps_id=doc.id if doc else None,
                tersimpan=doc is not None,
                kode_mk=mk.kode_mk,
                nama_mk=kmk.nama_mk,
                semester_mk=kmk.semester,
                sks=kmk.sks,
                dosen_id=dosen.id,
                dosen_nama=dosen.nama,
                kelas_labels=kelas_labels,
                status_rps=effective_status,
                jumlah_pertemuan=meeting_count,
                total_bobot_pertemuan=total_bobot,
                rancangan_siap=ctx["rancangan_siap"],
                catatan_revisi=doc.catatan_revisi if doc else None,
                disahkan_pada=doc.disahkan_pada if doc else None,
                diperbarui_pada=doc.diperbarui_pada if doc else None,
            )
        )
    return items


def copy_rps_for_design(
    db: Session,
    source_design_id: UUID,
    target_design_id: UUID,
    sub_id_map: dict[UUID, UUID],
) -> None:
    """Clone rps_dokumen and rps_pertemuan into a copied design as fresh Draft."""
    source_doc = db.scalar(select(RpsDokumen).where(RpsDokumen.rancangan_id == source_design_id))
    if source_doc is None:
        return
    # Do not overwrite if target already somehow has an RPS document
    existing_target = db.scalar(
        select(RpsDokumen.id).where(RpsDokumen.rancangan_id == target_design_id)
    )
    if existing_target is not None:
        return

    copied_doc = RpsDokumen(
        rancangan_id=target_design_id,
        kode_dokumen=source_doc.kode_dokumen,
        rumpun_mk=source_doc.rumpun_mk,
        jenis_mk=source_doc.jenis_mk,
        tanggal_penyusunan=None,
        ketua_rmk_nama=source_doc.ketua_rmk_nama,
        ketua_prodi_nama=source_doc.ketua_prodi_nama,
        deskripsi_singkat=source_doc.deskripsi_singkat,
        bahan_kajian=list(source_doc.bahan_kajian or []),
        pustaka_utama=list(source_doc.pustaka_utama or []),
        pustaka_pendukung=list(source_doc.pustaka_pendukung or []),
        mata_kuliah_syarat=source_doc.mata_kuliah_syarat,
        status_rps="Draft",
        catatan_revisi=None,
        disahkan_oleh=None,
        disahkan_pada=None,
        diperbarui_pada=datetime.now(UTC),
    )
    db.add(copied_doc)
    db.flush()

    source_meetings = list(
        db.scalars(
            select(RpsPertemuan)
            .where(RpsPertemuan.rps_id == source_doc.id)
            .order_by(RpsPertemuan.urutan)
        )
    )
    for m in source_meetings:
        mapped_sub = sub_id_map.get(m.sub_cpmk_id) if m.sub_cpmk_id else None
        db.add(
            RpsPertemuan(
                rps_id=copied_doc.id,
                urutan=m.urutan,
                minggu_mulai=m.minggu_mulai,
                minggu_selesai=m.minggu_selesai,
                tipe_pertemuan=m.tipe_pertemuan,
                sub_cpmk_id=mapped_sub,
                kemampuan_akhir=m.kemampuan_akhir,
                indikator=list(m.indikator or []),
                kriteria_bentuk=m.kriteria_bentuk,
                metode_scl=list(m.metode_scl or []),
                pengalaman_belajar_luring=m.pengalaman_belajar_luring,
                estimasi_waktu=m.estimasi_waktu,
                media_daring=m.media_daring,
                materi_pembelajaran=m.materi_pembelajaran,
            )
        )
    db.flush()
