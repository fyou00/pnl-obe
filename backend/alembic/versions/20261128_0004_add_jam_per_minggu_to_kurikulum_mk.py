"""Add jam_per_minggu to kurikulum_mk

Revision ID: 20261128_0004
Revises: 20261126_0003
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261128_0004"
down_revision: str | None = "20261126_0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "kurikulum_mk",
        sa.Column("jam_per_minggu", sa.SmallInteger(), nullable=True),
    )
    op.create_check_constraint(
        op.f("ck_kurikulum_mk_jam_per_minggu"),
        "kurikulum_mk",
        "jam_per_minggu IS NULL OR jam_per_minggu > 0",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_kurikulum_mk_jam_per_minggu"),
        "kurikulum_mk",
        type_="check",
    )
    op.drop_column("kurikulum_mk", "jam_per_minggu")
