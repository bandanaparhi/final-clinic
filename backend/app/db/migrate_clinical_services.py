import os
import sys
from datetime import datetime
from sqlalchemy import text
from app.db.session import engine

def migrate():
    print("Beginning migration for clinical_services and related tables...")
    with engine.begin() as conn:
        # 1. Add missing columns to clinical_services
        columns_to_add = [
            ("service_code", "VARCHAR(100)"),
            ("detailed_description", "TEXT"),
            ("additional_charges", "DOUBLE PRECISION DEFAULT 0.0"),
            ("is_active", "BOOLEAN DEFAULT TRUE"),
            ("is_archived", "BOOLEAN DEFAULT FALSE"),
            ("availability", "VARCHAR(100) DEFAULT 'All Working Days'"),
            ("booking_available", "BOOLEAN DEFAULT TRUE"),
            ("applicable_patient_type", "VARCHAR(100) DEFAULT 'All Patients'"),
            ("preparation_instructions", "TEXT"),
            ("post_procedure_instructions", "TEXT"),
            ("clinical_notes", "TEXT"),
            ("created_at", "TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()"),
            ("updated_at", "TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW()"),
            ("created_by", "VARCHAR(100) DEFAULT 'Super Admin'"),
            ("updated_by", "VARCHAR(100) DEFAULT 'Super Admin'"),
        ]

        for col_name, col_type in columns_to_add:
            try:
                conn.execute(text(f"ALTER TABLE clinical_services ADD COLUMN IF NOT EXISTS {col_name} {col_type};"))
                print(f"  Added/verified column: {col_name}")
            except Exception as e:
                print(f"  Column {col_name} check/add notice: {e}")

        # Update existing records to ensure non-null sensible defaults
        conn.execute(text("""
            UPDATE clinical_services 
            SET 
                service_code = COALESCE(service_code, id),
                additional_charges = COALESCE(additional_charges, 0.0),
                is_active = COALESCE(is_active, TRUE),
                is_archived = COALESCE(is_archived, FALSE),
                availability = COALESCE(availability, 'All Working Days'),
                booking_available = COALESCE(booking_available, TRUE),
                applicable_patient_type = COALESCE(applicable_patient_type, 'All Patients'),
                created_at = COALESCE(created_at, NOW()),
                updated_at = COALESCE(updated_at, NOW()),
                created_by = COALESCE(created_by, 'Super Admin'),
                updated_by = COALESCE(updated_by, 'Super Admin');
        """))
        print("  Updated default values for existing clinical_services records.")

        # 2. Create clinical_service_categories table
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS clinical_service_categories (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) UNIQUE NOT NULL,
                description TEXT,
                is_active BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
                created_by VARCHAR(100) DEFAULT 'Super Admin'
            );
        """))
        print("  Created/verified clinical_service_categories table.")

        # Seed categories
        default_categories = [
            ("Consultation", "Doctor consultation, general medicine, specialist evaluations"),
            ("Diagnostic", "Laboratory, ultrasound, ECG, radiological and clinical diagnostics"),
            ("Procedure", "Minor OT, clinical interventions, joint injections, dressings"),
            ("Cosmetology", "Aesthetic treatments, skin procedures, hair restoration"),
            ("Minor Surgery", "Biopsies, excisions, wound debridement, suturing"),
            ("Dental", "Routine dental exams, scaling, fillings, extractions"),
            ("Ophthalmology", "Eye exams, vision testing, refraction, tonometry"),
            ("Physiotherapy", "Rehabilitation, physical therapy, exercise programs"),
            ("Laboratory Tests", "Blood, urine, pathology, biochemistry panels"),
            ("Nursing Care", "Injections, IV infusions, vitals monitoring, nebulization"),
        ]

        for cat_name, cat_desc in default_categories:
            conn.execute(text("""
                INSERT INTO clinical_service_categories (name, description, is_active, created_at, created_by)
                VALUES (:name, :desc, TRUE, NOW(), 'Super Admin')
                ON CONFLICT (name) DO NOTHING;
            """), {"name": cat_name, "desc": cat_desc})
        print(f"  Seeded {len(default_categories)} default clinical categories.")

        # 3. Create service_audit_logs table
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS service_audit_logs (
                id SERIAL PRIMARY KEY,
                service_id VARCHAR(100) NOT NULL,
                service_name VARCHAR(255),
                action VARCHAR(50) NOT NULL,
                changed_by VARCHAR(100) DEFAULT 'Super Admin',
                timestamp TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
                details TEXT,
                old_values JSONB,
                new_values JSONB
            );
            CREATE INDEX IF NOT EXISTS idx_service_audit_service_id ON service_audit_logs(service_id);
            CREATE INDEX IF NOT EXISTS idx_service_audit_timestamp ON service_audit_logs(timestamp);
        """))
        print("  Created/verified service_audit_logs table.")

    print("Migration finished successfully!")

if __name__ == "__main__":
    migrate()
