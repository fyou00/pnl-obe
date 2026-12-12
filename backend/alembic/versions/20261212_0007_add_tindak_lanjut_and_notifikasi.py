"""Add tindak_lanjut_nilai and notifikasi tables

Revision ID: 20261212_0007
Revises: 20261203_0006
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261212_0007"
down_revision: str | None = "20261203_0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "tindak_lanjut_nilai",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("kelas_mk_id", sa.Uuid(), nullable=False),
        sa.Column("mahasiswa_id", sa.Uuid(), nullable=False),
        sa.Column("dosen_id", sa.Uuid(), nullable=False),
        sa.Column("cpmk_id", sa.Uuid(), nullable=False),
        sa.Column("instrumen_id", sa.Uuid(), nullable=True),
        sa.Column("judul", sa.String(length=160), nullable=False),
        sa.Column("instruksi", sa.Text(), nullable=False),
        sa.Column("tautan_referensi", sa.String(length=500), nullable=True),
        sa.Column("tenggat", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("catatan_mahasiswa", sa.Text(), nullable=True),
        sa.Column("tautan_hasil", sa.String(length=500), nullable=True),
        sa.Column("waktu_serah", sa.DateTime(timezone=True), nullable=True),
        sa.Column("nilai_sebelum", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("nilai_sesudah", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("catatan_dosen", sa.Text(), nullable=True),
        sa.Column("waktu_review", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('Dikirim', 'Diserahkan', 'Selesai', 'Dibatalkan')",
            name=op.f("ck_tindak_lanjut_nilai_status"),
        ),
        sa.CheckConstraint(
            "nilai_sesudah IS NULL OR (nilai_sesudah >= 0 AND nilai_sesudah <= 100)",
            name=op.f("ck_tindak_lanjut_nilai_nilai_sesudah"),
        ),
        sa.ForeignKeyConstraint(
            ["kelas_mk_id", "mahasiswa_id"],
            ["peserta_kelas_mk.kelas_mk_id", "peserta_kelas_mk.mahasiswa_id"],
            name=op.f("fk_tindak_lanjut_nilai_kelas_mk_id_peserta_kelas_mk"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["dosen_id"],
            ["users.id"],
            name=op.f("fk_tindak_lanjut_nilai_dosen_id_users"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["cpmk_id"],
            ["cpmk.id"],
            name=op.f("fk_tindak_lanjut_nilai_cpmk_id_cpmk"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["instrumen_id"],
            ["instrumen_penilaian.id"],
            name=op.f("fk_tindak_lanjut_nilai_instrumen_id_instrumen_penilaian"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_tindak_lanjut_nilai")),
    )
    op.create_index(
        op.f("ix_tindak_lanjut_nilai_kelas_mk_id"),
        "tindak_lanjut_nilai",
        ["kelas_mk_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_tindak_lanjut_nilai_mahasiswa_id"),
        "tindak_lanjut_nilai",
        ["mahasiswa_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_tindak_lanjut_nilai_dosen_id"),
        "tindak_lanjut_nilai",
        ["dosen_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_tindak_lanjut_nilai_cpmk_id"),
        "tindak_lanjut_nilai",
        ["cpmk_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_tindak_lanjut_nilai_instrumen_id"),
        "tindak_lanjut_nilai",
        ["instrumen_id"],
        unique=False,
    )

    op.create_table(
        "notifikasi",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("jenis", sa.String(length=40), nullable=False),
        sa.Column("judul", sa.String(length=160), nullable=False),
        sa.Column("pesan", sa.Text(), nullable=False),
        sa.Column("tautan", sa.String(length=255), nullable=True),
        sa.Column("dibaca", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("referensi_id", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["users.id"],
            name=op.f("fk_notifikasi_user_id_users"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_notifikasi")),
    )
    op.create_index(op.f("ix_notifikasi_user_id"), "notifikasi", ["user_id"], unique=False)
    op.create_index(op.f("ix_notifikasi_dibaca"), "notifikasi", ["dibaca"], unique=False)
    op.create_index(
        op.f("ix_notifikasi_referensi_id"), "notifikasi", ["referensi_id"], unique=False
    )
    op.create_index(op.f("ix_notifikasi_created_at"), "notifikasi", ["created_at"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_notifikasi_created_at"), table_name="notifikasi")
    op.drop_index(op.f("ix_notifikasi_referensi_id"), table_name="notifikasi")
    op.drop_index(op.f("ix_notifikasi_dibaca"), table_name="notifikasi")
    op.drop_index(op.f("ix_notifikasi_user_id"), table_name="notifikasi")
    op.drop_table("notifikasi")

    op.drop_index(op.f("ix_tindak_lanjut_nilai_instrumen_id"), table_name="tindak_lanjut_nilai")
    op.drop_index(op.f("ix_tindak_lanjut_nilai_cpmk_id"), table_name="tindak_lanjut_nilai")
    op.drop_index(op.f("ix_tindak_lanjut_nilai_dosen_id"), table_name="tindak_lanjut_nilai")
    op.drop_index(op.f("ix_tindak_lanjut_nilai_mahasiswa_id"), table_name="tindak_lanjut_nilai")
    op.drop_index(op.f("ix_tindak_lanjut_nilai_kelas_mk_id"), table_name="tindak_lanjut_nilai")
    op.drop_table("tindak_lanjut_nilai")
