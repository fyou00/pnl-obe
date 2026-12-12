from datetime import datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Numeric,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKey


class TindakLanjutNilai(UUIDPrimaryKey, Base):
    __tablename__ = "tindak_lanjut_nilai"
    __table_args__ = (
        ForeignKeyConstraint(
            ["kelas_mk_id", "mahasiswa_id"],
            ["peserta_kelas_mk.kelas_mk_id", "peserta_kelas_mk.mahasiswa_id"],
            ondelete="RESTRICT",
        ),
        CheckConstraint(
            "status IN ('Dikirim', 'Diserahkan', 'Selesai', 'Dibatalkan')",
            name="status",
        ),
        CheckConstraint(
            "nilai_sesudah IS NULL OR (nilai_sesudah >= 0 AND nilai_sesudah <= 100)",
            name="nilai_sesudah",
        ),
    )
    kelas_mk_id: Mapped[UUID] = mapped_column(Uuid, index=True)
    mahasiswa_id: Mapped[UUID] = mapped_column(Uuid, index=True)
    dosen_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="RESTRICT"), index=True
    )
    cpmk_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("cpmk.id", ondelete="RESTRICT"), index=True
    )
    instrumen_id: Mapped[UUID | None] = mapped_column(
        Uuid, ForeignKey("instrumen_penilaian.id", ondelete="RESTRICT"), nullable=True, index=True
    )
    judul: Mapped[str] = mapped_column(String(160))
    instruksi: Mapped[str] = mapped_column(Text)
    tautan_referensi: Mapped[str | None] = mapped_column(String(500), nullable=True)
    tenggat: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="Dikirim")
    catatan_mahasiswa: Mapped[str | None] = mapped_column(Text, nullable=True)
    tautan_hasil: Mapped[str | None] = mapped_column(String(500), nullable=True)
    waktu_serah: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    nilai_sebelum: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
    nilai_sesudah: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
    catatan_dosen: Mapped[str | None] = mapped_column(Text, nullable=True)
    waktu_review: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Notifikasi(UUIDPrimaryKey, Base):
    __tablename__ = "notifikasi"
    user_id: Mapped[UUID] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    jenis: Mapped[str] = mapped_column(String(40))
    judul: Mapped[str] = mapped_column(String(160))
    pesan: Mapped[str] = mapped_column(Text)
    tautan: Mapped[str | None] = mapped_column(String(255), nullable=True)
    dibaca: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false", index=True)
    referensi_id: Mapped[UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
