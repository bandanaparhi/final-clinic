"""add_medicine_batches_and_extend_inventory

Revision ID: a5c532006942
Revises: 
Create Date: 2026-11-11 16:57:37.192192

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

# revision identifiers, used by Alembic.
revision: str = 'a5c532006942'
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)
    existing_tables = insp.get_table_names()

    # 1. Extend 'medicines' table with required fields if not present
    existing_med_cols = [c['name'] for c in insp.get_columns('medicines')]
    
    new_columns = [
        ('item_code', sa.Column('item_code', sa.String(), nullable=True)),
        ('hsn_code', sa.Column('hsn_code', sa.String(), nullable=True)),
        ('pack_size', sa.Column('pack_size', sa.Integer(), nullable=True, server_default='10')),
        ('free_qty', sa.Column('free_qty', sa.Integer(), nullable=True, server_default='0')),
        ('min_stock_level', sa.Column('min_stock_level', sa.Integer(), nullable=True, server_default='20')),
        ('selling_price', sa.Column('selling_price', sa.Numeric(precision=12, scale=2), nullable=True, server_default='0.00')),
        ('purchase_price', sa.Column('purchase_price', sa.Numeric(precision=12, scale=2), nullable=True, server_default='0.00')),
        ('mrp', sa.Column('mrp', sa.Numeric(precision=12, scale=2), nullable=True, server_default='0.00')),
        ('cgst_percent', sa.Column('cgst_percent', sa.Numeric(precision=5, scale=2), nullable=True, server_default='0.00')),
        ('sgst_percent', sa.Column('sgst_percent', sa.Numeric(precision=5, scale=2), nullable=True, server_default='0.00')),
        ('igst_percent', sa.Column('igst_percent', sa.Numeric(precision=5, scale=2), nullable=True, server_default='0.00')),
        ('manufacturing_date', sa.Column('manufacturing_date', sa.Date(), nullable=True)),
        ('updated_at', sa.Column('updated_at', sa.DateTime(), nullable=True)),
    ]

    for col_name, col_obj in new_columns:
        if col_name not in existing_med_cols:
            op.add_column('medicines', col_obj)

    # Add index on item_code if missing
    existing_indices = [idx['name'] for idx in insp.get_indexes('medicines')]
    if 'ix_medicines_item_code' not in existing_indices:
        op.create_index('ix_medicines_item_code', 'medicines', ['item_code'], unique=False)

    # 2. Create 'medicine_batches' table if missing
    if 'medicine_batches' not in existing_tables:
        op.create_table(
            'medicine_batches',
            sa.Column('id', sa.String(), primary_key=True),
            sa.Column('medicine_id', sa.String(), sa.ForeignKey('medicines.id', ondelete='CASCADE'), nullable=False),
            sa.Column('batch_number', sa.String(), nullable=False),
            sa.Column('hsn_code', sa.String(), nullable=True),
            sa.Column('batch_quantity', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('free_quantity', sa.Integer(), nullable=False, server_default='0'),
            sa.Column('pack_size', sa.Integer(), nullable=False, server_default='10'),
            sa.Column('purchase_price', sa.Numeric(precision=12, scale=2), nullable=False, server_default='0.00'),
            sa.Column('mrp', sa.Numeric(precision=12, scale=2), nullable=False, server_default='0.00'),
            sa.Column('selling_price', sa.Numeric(precision=12, scale=2), nullable=False, server_default='0.00'),
            sa.Column('cgst_percent', sa.Numeric(precision=5, scale=2), nullable=False, server_default='0.00'),
            sa.Column('sgst_percent', sa.Numeric(precision=5, scale=2), nullable=False, server_default='0.00'),
            sa.Column('igst_percent', sa.Numeric(precision=5, scale=2), nullable=False, server_default='0.00'),
            sa.Column('manufacturing_date', sa.Date(), nullable=True),
            sa.Column('expiry_date', sa.Date(), nullable=True),
            sa.Column('minimum_stock_level', sa.Integer(), nullable=True, server_default='20'),
            sa.Column('stock_status', sa.String(), nullable=True, server_default='Active'),
            sa.Column('created_at', sa.DateTime(), nullable=True),
            sa.Column('updated_at', sa.DateTime(), nullable=True),
        )
        op.create_index('ix_medicine_batches_id', 'medicine_batches', ['id'], unique=False)
        op.create_index('ix_medicine_batches_medicine_id', 'medicine_batches', ['medicine_id'], unique=False)
        op.create_index('ix_medicine_batches_batch_number', 'medicine_batches', ['batch_number'], unique=False)


def downgrade() -> None:
    conn = op.get_bind()
    insp = inspect(conn)
    existing_tables = insp.get_table_names()

    if 'medicine_batches' in existing_tables:
        op.drop_table('medicine_batches')

    existing_med_cols = [c['name'] for c in insp.get_columns('medicines')]
    for col in [
        'updated_at', 'manufacturing_date', 'igst_percent', 'sgst_percent', 'cgst_percent',
        'mrp', 'purchase_price', 'selling_price', 'min_stock_level', 'free_qty',
        'pack_size', 'hsn_code', 'item_code'
    ]:
        if col in existing_med_cols:
            op.drop_column('medicines', col)
