from datetime import date, datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKey


class RpsDokumen(UUIDPrimaryKey, Base):
    __tablename__ = "rps_dokumen"
    __table_args__ = (
        UniqueConstraint("rancangan_id"),
        CheckConstraint(
            "jenis_mk IN ('Teori', 'Praktek', 'Teori & Praktek')",
            name="jenis_mk",
        ),
        CheckConstraint(
            "status_rps IN ('Draft', 'Diajukan', 'Perlu Revisi', 'Disahkan')",
            name="status_rps",
        ),
    )

    rancangan_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("rancangan_penilaian.id", ondelete="CASCADE"), index=True
    )
    kode_dokumen: Mapped[str | None] = mapped_column(String(50))
    rumpun_mk: Mapped[str | None] = mapped_column(String(100))
    jenis_mk: Mapped[str] = mapped_column(String(20), server_default=text("'Teori'"))
    tanggal_penyusunan: Mapped[date | None] = mapped_column(Date)
    ketua_rmk_nama: Mapped[str | None] = mapped_column(String(120))
    ketua_prodi_nama: Mapped[str | None] = mapped_column(String(120))
    deskripsi_singkat: Mapped[str | None] = mapped_column(Text)
    bahan_kajian: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    pustaka_utama: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    pustaka_pendukung: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    mata_kuliah_syarat: Mapped[str | None] = mapped_column(Text)
    status_rps: Mapped[str] = mapped_column(String(20), server_default=text("'Draft'"))
    catatan_revisi: Mapped[str | None] = mapped_column(Text)
    disahkan_oleh: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    disahkan_pada: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    diperbarui_pada: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class RpsPertemuan(UUIDPrimaryKey, Base):
    __tablename__ = "rps_pertemuan"
    __table_args__ = (
        UniqueConstraint("rps_id", "urutan"),
        CheckConstraint("urutan > 0", name="urutan"),
        CheckConstraint("minggu_mulai BETWEEN 1 AND 16", name="minggu_mulai"),
        CheckConstraint(
            "minggu_selesai BETWEEN 1 AND 16 AND minggu_selesai >= minggu_mulai",
            name="minggu_selesai",
        ),
        CheckConstraint(
            "tipe_pertemuan IN ('Reguler', 'UTS', 'UAS')",
            name="tipe_pertemuan",
        ),
    )

    rps_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("rps_dokumen.id", ondelete="CASCADE"), index=True
    )
    urutan: Mapped[int] = mapped_column(SmallInteger)
    minggu_mulai: Mapped[int] = mapped_column(SmallInteger)
    minggu_selesai: Mapped[int] = mapped_column(SmallInteger)
    tipe_pertemuan: Mapped[str] = mapped_column(String(15), server_default=text("'Reguler'"))
    sub_cpmk_id: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("sub_cpmk.id", ondelete="SET NULL"), index=True
    )
    kemampuan_akhir: Mapped[str | None] = mapped_column(Text)
    indikator: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    kriteria_bentuk: Mapped[str | None] = mapped_column(Text)
    metode_scl: Mapped[list[str]] = mapped_column(JSONB, server_default=text("'[]'::jsonb"))
    pengalaman_belajar_luring: Mapped[str | None] = mapped_column(Text)
    estimasi_waktu: Mapped[str | None] = mapped_column(String(80))
    media_daring: Mapped[str | None] = mapped_column(Text)
    materi_pembelajaran: Mapped[str | None] = mapped_column(Text)
