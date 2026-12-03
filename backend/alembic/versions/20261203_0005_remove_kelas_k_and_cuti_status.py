"""Remove Kelas K and Cuti student status

Revision ID: 20261203_0005
Revises: 20261128_0004
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "20261203_0005"
down_revision: str | None = "20261128_0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_constraint(
        op.f("ck_mahasiswa_periode_status"),
        "mahasiswa_periode",
        type_="check",
    )
    op.drop_constraint(
        op.f("ck_kelas_periode_semester_studi"),
        "kelas_periode",
        type_="check",
    )
    op.drop_constraint(
        op.f("ck_kelas_periode_kode_kelas"),
        "kelas_periode",
        type_="check",
    )

    op.execute(
        """
        UPDATE mahasiswa_periode
        SET status = 'Nonaktif'
        WHERE status = 'Cuti'
        """
    )
    op.execute(
        """
        UPDATE mahasiswa_periode AS mp
        SET kelas_periode_id = target.id
        FROM kelas_periode AS k_old
        JOIN LATERAL (
            SELECT kp.id
            FROM kelas_periode AS kp
            WHERE kp.periode_id = k_old.periode_id
              AND kp.angkatan_id = k_old.angkatan_id
              AND kp.kode_kelas IN ('A', 'B', 'C', 'D', 'E')
            ORDER BY kp.kode_kelas, kp.id
            LIMIT 1
        ) AS target ON TRUE
        WHERE mp.kelas_periode_id = k_old.id
          AND k_old.kode_kelas = 'K'
        """
    )
    op.execute(
        """
        DELETE FROM mahasiswa_periode AS mp
        USING kelas_periode AS kp
        WHERE mp.kelas_periode_id = kp.id
          AND kp.kode_kelas = 'K'
        """
    )
    op.execute(
        """
        DELETE FROM kelas_periode
        WHERE kode_kelas = 'K'
        """
    )

    op.alter_column(
        "kelas_periode",
        "semester_studi",
        existing_type=sa.SmallInteger(),
        nullable=False,
    )
    op.create_check_constraint(
        op.f("ck_kelas_periode_kode_kelas"),
        "kelas_periode",
        "kode_kelas IN ('A', 'B', 'C', 'D', 'E')",
    )
    op.create_check_constraint(
        op.f("ck_kelas_periode_semester_studi"),
        "kelas_periode",
        "semester_studi BETWEEN 1 AND 8",
    )
    op.create_check_constraint(
        op.f("ck_mahasiswa_periode_status"),
        "mahasiswa_periode",
        "status IN ('Aktif', 'Nonaktif')",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_mahasiswa_periode_status"),
        "mahasiswa_periode",
        type_="check",
    )
    op.drop_constraint(
        op.f("ck_kelas_periode_semester_studi"),
        "kelas_periode",
        type_="check",
    )
    op.drop_constraint(
        op.f("ck_kelas_periode_kode_kelas"),
        "kelas_periode",
        type_="check",
    )

    op.alter_column(
        "kelas_periode",
        "semester_studi",
        existing_type=sa.SmallInteger(),
        nullable=True,
    )
    op.create_check_constraint(
        op.f("ck_kelas_periode_kode_kelas"),
        "kelas_periode",
        "kode_kelas IN ('A', 'B', 'C', 'D', 'E', 'K')",
    )
    op.create_check_constraint(
        op.f("ck_kelas_periode_semester_studi"),
        "kelas_periode",
        "(kode_kelas = 'K' AND semester_studi IS NULL) OR "
        "(kode_kelas <> 'K' AND semester_studi IS NOT NULL AND semester_studi BETWEEN 1 AND 8)",
    )
    op.create_check_constraint(
        op.f("ck_mahasiswa_periode_status"),
        "mahasiswa_periode",
        "status IN ('Aktif', 'Cuti', 'Nonaktif')",
    )
