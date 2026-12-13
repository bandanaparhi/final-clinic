"""Add missing indexes, drop redundant ones, add safe patient foreign keys.

The tables were created by Base.metadata.create_all, which never adds indexes to
tables that already exist, so most `index=True` declarations in the models were
missing from the database. This revision brings the database in line with the
models:

* creates the indexes the models declare (plus appointments(date, doctor_id) and
  medicine_batches(expiry_date));
* renames hand-made idx_* indexes to the names SQLAlchemy expects, instead of
  creating duplicates;
* drops second indexes on primary-key columns (the primary key already is one);
* adds foreign keys where existing data is fully consistent (0 orphan rows when
  written):
    appointments.patient_id   -> patients.id      ON DELETE CASCADE
    consultations.patient_id  -> patients.id      ON DELETE CASCADE
    consultations.appointment_id -> appointments.id ON DELETE SET NULL
  They are DEFERRABLE INITIALLY DEFERRED, so they are checked at commit and the
  order of inserts inside one request does not matter. Deleting a patient
  already removes their appointments and consultations in code, so CASCADE does
  not change behaviour.

Not added on purpose (see AGENTS.md):
  * doctor_id links: deleting a doctor is a hard delete today; a foreign key
    would either block it or erase visit history. Needs a product decision.
  * invoices / payments / dispensing_records.patient_id: walk-in sales use the
    placeholder 'WALK-IN', which is not a patient row.
  * stock_movements.medicine_id: 3 movements point at medicines that were
    permanently deleted.

Revision ID: b7d2e41f9c10
Revises: a5c532006942
"""
from typing import Sequence, Union

from alembic import op

revision: str = "b7d2e41f9c10"
down_revision: Union[str, Sequence[str], None] = "a5c532006942"
branch_labels = None
depends_on = None

# (index name, table, columns, unique)
NEW_INDEXES = [
    ("ix_appointments_date", "appointments", ["date"], False),
    ("ix_appointments_doctor_id", "appointments", ["doctor_id"], False),
    ("ix_appointments_patient_id", "appointments", ["patient_id"], False),
    ("ix_appointments_patient_name", "appointments", ["patient_name"], False),
    ("ix_appointments_status", "appointments", ["status"], False),
    ("ix_appointments_date_doctor_id", "appointments", ["date", "doctor_id"], False),
    ("ix_clinical_services_category", "clinical_services", ["category"], False),
    ("ix_clinical_services_department", "clinical_services", ["department"], False),
    ("ix_clinical_services_is_active", "clinical_services", ["is_active"], False),
    ("ix_clinical_services_is_archived", "clinical_services", ["is_archived"], False),
    ("ix_clinical_services_name", "clinical_services", ["name"], False),
    ("ix_clinical_services_service_code", "clinical_services", ["service_code"], False),
    ("ix_dispensing_records_patient_id", "dispensing_records", ["patient_id"], False),
    ("ix_doctors_name", "doctors", ["name"], False),
    ("ix_doctors_specialization", "doctors", ["specialization"], False),
    ("ix_invoices_date", "invoices", ["date"], False),
    ("ix_invoices_invoice_number", "invoices", ["invoice_number"], True),
    ("ix_invoices_patient_id", "invoices", ["patient_id"], False),
    ("ix_invoices_patient_name", "invoices", ["patient_name"], False),
    ("ix_medicine_batches_expiry_date", "medicine_batches", ["expiry_date"], False),
    ("ix_medicines_category", "medicines", ["category"], False),
    ("ix_medicines_name", "medicines", ["name"], False),
    ("ix_patients_mobile", "patients", ["mobile"], False),
    ("ix_patients_name", "patients", ["name"], False),
    ("ix_payments_invoice_number", "payments", ["invoice_number"], False),
    ("ix_stock_movements_medicine_id", "stock_movements", ["medicine_id"], False),
]

# hand-made name -> name SQLAlchemy generates for the same column
RENAMES = [
    ("idx_audit_logs_user_id", "ix_audit_logs_user_id"),
    ("idx_payments_invoice_id", "ix_payments_invoice_id"),
    ("idx_role_permissions_permission_id", "ix_role_permissions_permission_id"),
    ("idx_user_roles_role_id", "ix_user_roles_role_id"),
    ("idx_users_created_by_id", "ix_users_created_by_id"),
    ("idx_users_doctor_id", "ix_users_doctor_id"),
    ("idx_service_audit_service_id", "ix_service_audit_logs_service_id"),
    ("idx_service_audit_timestamp", "ix_service_audit_logs_timestamp"),
    ("idx_doc_audits_doc_id", "ix_doctor_profile_audits_doctor_id"),
    ("idx_doc_audits_created", "ix_doctor_profile_audits_created_at"),
]

# second indexes on primary-key columns
REDUNDANT_PK_INDEXES = [
    ("ix_consultations_id", "consultations", "id"),
    ("ix_medicine_batches_id", "medicine_batches", "id"),
    ("ix_users_id", "users", "id"),
    ("ix_lab_tests_id", "lab_tests", "id"),
]

# (constraint name, table, column, referenced table, on delete)
FOREIGN_KEYS = [
    ("fk_appointments_patient_id_patients", "appointments", "patient_id", "patients", "CASCADE"),
    ("fk_consultations_patient_id_patients", "consultations", "patient_id", "patients", "CASCADE"),
    ("fk_consultations_appointment_id_appointments", "consultations", "appointment_id", "appointments", "SET NULL"),
]


def _rename_index(old: str, new: str) -> None:
    op.execute(
        f"""
        DO $$ BEGIN
          IF to_regclass('public.{old}') IS NOT NULL AND to_regclass('public.{new}') IS NULL THEN
            ALTER INDEX public.{old} RENAME TO {new};
          END IF;
        END $$;
        """
    )


def upgrade() -> None:
    for old, new in RENAMES:
        _rename_index(old, new)

    for name, table, cols, unique in NEW_INDEXES:
        op.create_index(name, table, cols, unique=unique, if_not_exists=True)

    for name, _table, _col in REDUNDANT_PK_INDEXES:
        op.drop_index(name, if_exists=True)

    for name, table, col, ref, on_delete in FOREIGN_KEYS:
        # NOT VALID + VALIDATE: the check of existing rows doesn't block writes.
        op.execute(
            f"ALTER TABLE public.{table} ADD CONSTRAINT {name} FOREIGN KEY ({col}) "
            f"REFERENCES public.{ref} (id) ON DELETE {on_delete} "
            f"DEFERRABLE INITIALLY DEFERRED NOT VALID"
        )
        op.execute(f"ALTER TABLE public.{table} VALIDATE CONSTRAINT {name}")


def downgrade() -> None:
    for name, table, _col, _ref, _on_delete in reversed(FOREIGN_KEYS):
        op.drop_constraint(name, table, type_="foreignkey")

    for name, table, col in REDUNDANT_PK_INDEXES:
        op.create_index(name, table, [col], if_not_exists=True)

    for name, table, _cols, _unique in reversed(NEW_INDEXES):
        op.drop_index(name, table_name=table, if_exists=True)

    for old, new in reversed(RENAMES):
        _rename_index(new, old)
