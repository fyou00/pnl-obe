"""Restrict jenis_instrumen to Tugas, Kuis, UTS, UAS

Revision ID: 20261203_0006
Revises: 20261203_0005
"""

from collections.abc import Sequence

from alembic import op

revision: str = "20261203_0006"
down_revision: str | None = "20261203_0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_constraint(
        op.f("ck_instrumen_penilaian_jenis_instrumen"),
        "instrumen_penilaian",
        type_="check",
    )
    op.execute(
        """
        UPDATE instrumen_penilaian
        SET jenis_instrumen = 'Tugas'
        WHERE jenis_instrumen = 'Praktikum'
        """
    )
    op.create_check_constraint(
        op.f("ck_instrumen_penilaian_jenis_instrumen"),
        "instrumen_penilaian",
        "jenis_instrumen IN ('Tugas', 'Kuis', 'UTS', 'UAS')",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_instrumen_penilaian_jenis_instrumen"),
        "instrumen_penilaian",
        type_="check",
    )
    op.create_check_constraint(
        op.f("ck_instrumen_penilaian_jenis_instrumen"),
        "instrumen_penilaian",
        "jenis_instrumen IN ('Tugas', 'Kuis', 'Praktikum', 'UTS', 'UAS')",
    )
