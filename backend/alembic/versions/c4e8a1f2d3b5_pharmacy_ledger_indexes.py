"""Indexes for the pharmacy ledger lists.

GET /pharmacy/movements and GET /pharmacy/dispensing return the newest rows first
(ORDER BY created_at DESC LIMIT n), and a medicine's movement history / audit trail
filters by medicine_id and orders by created_at. Without an index each of those sorts
the whole table, which grows with every sale and stock change.

* stock_movements(created_at)                  newest movements, all medicines
* stock_movements(medicine_id, created_at)     one medicine's movements, newest first;
  it also serves plain medicine_id lookups, so it replaces ix_stock_movements_medicine_id
  (added by b7d2e41f9c10)
* dispensing_records(created_at)               newest sales

Not added: a trigram index for ILIKE '%term%' medicine search (pg_trgm). With ~130
medicines a sequential scan takes well under a millisecond; revisit past ~10k rows.

Revision ID: c4e8a1f2d3b5
Revises: b7d2e41f9c10
"""
from typing import Sequence, Union

from alembic import op

revision: str = "c4e8a1f2d3b5"
down_revision: Union[str, Sequence[str], None] = "b7d2e41f9c10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index("ix_stock_movements_created_at", "stock_movements", ["created_at"], if_not_exists=True)
    op.create_index(
        "ix_stock_movements_medicine_id_created_at",
        "stock_movements",
        ["medicine_id", "created_at"],
        if_not_exists=True,
    )
    op.drop_index("ix_stock_movements_medicine_id", table_name="stock_movements", if_exists=True)
    op.create_index("ix_dispensing_records_created_at", "dispensing_records", ["created_at"], if_not_exists=True)


def downgrade() -> None:
    op.drop_index("ix_dispensing_records_created_at", table_name="dispensing_records", if_exists=True)
    op.create_index("ix_stock_movements_medicine_id", "stock_movements", ["medicine_id"], if_not_exists=True)
    op.drop_index("ix_stock_movements_medicine_id_created_at", table_name="stock_movements", if_exists=True)
    op.drop_index("ix_stock_movements_created_at", table_name="stock_movements", if_exists=True)
