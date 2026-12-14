"""Age in months for infants and young children.

Adds a nullable integer column beside each stored age. NULL means the age is in years, so
existing rows are unchanged.

Safe to run again, so the three columns can be added by hand (ADD COLUMN IF NOT EXISTS)
without applying the earlier pending revisions first.

Revision ID: d5a9b3c7e1f4
Revises: c4e8a1f2d3b5
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d5a9b3c7e1f4"
down_revision: Union[str, Sequence[str], None] = "c4e8a1f2d3b5"
branch_labels = None
depends_on = None

_COLUMNS = (
    ("patients", "age_months"),
    ("appointments", "patient_age_months"),
    ("consultations", "patient_age_months"),
)


def upgrade() -> None:
    for table, column in _COLUMNS:
        op.add_column(table, sa.Column(column, sa.Integer(), nullable=True), if_not_exists=True)


def downgrade() -> None:
    for table, column in _COLUMNS:
        op.drop_column(table, column, if_exists=True)
