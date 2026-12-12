"""Add rps_dokumen and rps_pertemuan tables

Revision ID: 20261212_0008
Revises: 20261212_0007
"""

from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "20261212_0008"
down_revision: str | None = "20261212_0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "rps_dokumen",
        sa.Column("rancangan_id", sa.Uuid(), nullable=False),
        sa.Column("kode_dokumen", sa.String(length=50), nullable=True),
        sa.Column("rumpun_mk", sa.String(length=100), nullable=True),
        sa.Column(
            "jenis_mk", sa.String(length=20), server_default=sa.text("'Teori'"), nullable=False
        ),
        sa.Column("tanggal_penyusunan", sa.Date(), nullable=True),
        sa.Column("ketua_rmk_nama", sa.String(length=120), nullable=True),
        sa.Column("ketua_prodi_nama", sa.String(length=120), nullable=True),
        sa.Column("deskripsi_singkat", sa.Text(), nullable=True),
        sa.Column(
            "bahan_kajian",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "pustaka_utama",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "pustaka_pendukung",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("mata_kuliah_syarat", sa.Text(), nullable=True),
        sa.Column(
            "status_rps", sa.String(length=20), server_default=sa.text("'Draft'"), nullable=False
        ),
        sa.Column("catatan_revisi", sa.Text(), nullable=True),
        sa.Column("disahkan_oleh", sa.Uuid(), nullable=True),
        sa.Column("disahkan_pada", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "diperbarui_pada",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint(
            "jenis_mk IN ('Teori', 'Praktek', 'Teori & Praktek')",
            name=op.f("ck_rps_dokumen_jenis_mk"),
        ),
        sa.CheckConstraint(
            "status_rps IN ('Draft', 'Diajukan', 'Perlu Revisi', 'Disahkan')",
            name=op.f("ck_rps_dokumen_status_rps"),
        ),
        sa.ForeignKeyConstraint(
            ["rancangan_id"],
            ["rancangan_penilaian.id"],
            name=op.f("fk_rps_dokumen_rancangan_id_rancangan_penilaian"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["disahkan_oleh"],
            ["users.id"],
            name=op.f("fk_rps_dokumen_disahkan_oleh_users"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_rps_dokumen")),
        sa.UniqueConstraint("rancangan_id", name=op.f("uq_rps_dokumen_rancangan_id")),
    )
    op.create_index(
        op.f("ix_rps_dokumen_rancangan_id"), "rps_dokumen", ["rancangan_id"], unique=False
    )
    op.create_index(
        op.f("ix_rps_dokumen_disahkan_oleh"), "rps_dokumen", ["disahkan_oleh"], unique=False
    )

    op.create_table(
        "rps_pertemuan",
        sa.Column("rps_id", sa.Uuid(), nullable=False),
        sa.Column("urutan", sa.SmallInteger(), nullable=False),
        sa.Column("minggu_mulai", sa.SmallInteger(), nullable=False),
        sa.Column("minggu_selesai", sa.SmallInteger(), nullable=False),
        sa.Column(
            "tipe_pertemuan",
            sa.String(length=15),
            server_default=sa.text("'Reguler'"),
            nullable=False,
        ),
        sa.Column("sub_cpmk_id", sa.Uuid(), nullable=True),
        sa.Column("kemampuan_akhir", sa.Text(), nullable=True),
        sa.Column(
            "indikator",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("kriteria_bentuk", sa.Text(), nullable=True),
        sa.Column(
            "metode_scl",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("pengalaman_belajar_luring", sa.Text(), nullable=True),
        sa.Column("estimasi_waktu", sa.String(length=80), nullable=True),
        sa.Column("media_daring", sa.Text(), nullable=True),
        sa.Column("materi_pembelajaran", sa.Text(), nullable=True),
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.CheckConstraint("urutan > 0", name=op.f("ck_rps_pertemuan_urutan")),
        sa.CheckConstraint(
            "minggu_mulai BETWEEN 1 AND 16", name=op.f("ck_rps_pertemuan_minggu_mulai")
        ),
        sa.CheckConstraint(
            "minggu_selesai BETWEEN 1 AND 16 AND minggu_selesai >= minggu_mulai",
            name=op.f("ck_rps_pertemuan_minggu_selesai"),
        ),
        sa.CheckConstraint(
            "tipe_pertemuan IN ('Reguler', 'UTS', 'UAS')",
            name=op.f("ck_rps_pertemuan_tipe_pertemuan"),
        ),
        sa.ForeignKeyConstraint(
            ["rps_id"],
            ["rps_dokumen.id"],
            name=op.f("fk_rps_pertemuan_rps_id_rps_dokumen"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["sub_cpmk_id"],
            ["sub_cpmk.id"],
            name=op.f("fk_rps_pertemuan_sub_cpmk_id_sub_cpmk"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_rps_pertemuan")),
        sa.UniqueConstraint("rps_id", "urutan", name=op.f("uq_rps_pertemuan_rps_id")),
    )
    op.create_index(op.f("ix_rps_pertemuan_rps_id"), "rps_pertemuan", ["rps_id"], unique=False)
    op.create_index(
        op.f("ix_rps_pertemuan_sub_cpmk_id"), "rps_pertemuan", ["sub_cpmk_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_rps_pertemuan_sub_cpmk_id"), table_name="rps_pertemuan")
    op.drop_index(op.f("ix_rps_pertemuan_rps_id"), table_name="rps_pertemuan")
    op.drop_table("rps_pertemuan")
    op.drop_index(op.f("ix_rps_dokumen_disahkan_oleh"), table_name="rps_dokumen")
    op.drop_index(op.f("ix_rps_dokumen_rancangan_id"), table_name="rps_dokumen")
    op.drop_table("rps_dokumen")
