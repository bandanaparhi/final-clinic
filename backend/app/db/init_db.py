from sqlalchemy.orm import Session
from datetime import datetime, date, timedelta
from app.models.doctor import Doctor
from app.models.patient import Patient
from app.models.service import ClinicalService
from app.models.pharmacy import Medicine
from app.models.appointment import Appointment
from app.models.billing import Invoice, Payment
from app.models.auth import Role, Permission, RolePermission, User, UserRole
from app.core.security import hash_password
from app.core.config import settings


def seed_rbac(db: Session) -> None:
    """Seed initial roles, granular permissions, role-permission mappings, and super admin."""
    # Fast path: check if RBAC tables are already seeded
    has_super_admin = db.query(User).filter(User.is_super_admin == True).first()
    if has_super_admin and db.query(Role).count() >= 6 and db.query(Permission).count() >= 60:
        return

    # 1. Define 6 Roles
    roles_def = [
        {
            "id": "role_super_admin",
            "name": "Super Admin",
            "slug": "super_admin",
            "description": "Complete system ownership and security privileges across all branches and modules.",
            "is_system": True,
        },
        {
            "id": "role_clinic_admin",
            "name": "Clinic Admin",
            "slug": "clinic_admin",
            "description": "Full operational management of clinic, staff, and medical services.",
            "is_system": True,
        },
        {
            "id": "role_receptionist",
            "name": "Receptionist",
            "slug": "receptionist",
            "description": "Front desk patient registration, daily queue tokens, and appointment scheduling.",
            "is_system": True,
        },
        {
            "id": "role_doctor",
            "name": "Doctor",
            "slug": "doctor",
            "description": "Clinician outpatient consultations, prescriptions, and EMR medical records.",
            "is_system": True,
        },
        {
            "id": "role_pharmacist",
            "name": "Pharmacist",
            "slug": "pharmacist",
            "description": "Pharmacy inventory, FEFO batch tracking, and POS dispensing.",
            "is_system": True,
        },
        {
            "id": "role_billing_staff",
            "name": "Billing Staff",
            "slug": "billing_staff",
            "description": "Invoicing, payments settlement, refunds, and financial ledgers.",
            "is_system": True,
        },
    ]

    for r in roles_def:
        existing_role = db.query(Role).filter(Role.slug == r["slug"]).first()
        if not existing_role:
            db.add(Role(**r))
    db.commit()

    # 2. Define Granular Permissions
    modules_actions = [
        ("dashboard", ["view", "manage"]),
        ("appointments", ["view", "create", "edit", "delete", "manage"]),
        ("patients", ["view", "create", "edit", "delete", "manage"]),
        ("staff", ["view", "create", "edit", "delete", "manage"]),
        ("pharmacy", ["view", "create", "edit", "delete", "manage"]),
        ("inventory", ["view", "create", "edit", "delete", "manage"]),
        ("billing", ["view", "create", "edit", "delete", "approve", "manage"]),
        ("consultations", ["view", "create", "edit", "delete", "manage"]),
        ("follow_ups", ["view", "create", "edit", "delete", "manage"]),
        ("services", ["view", "create", "edit", "delete", "manage"]),
        ("equipment", ["view", "create", "edit", "delete", "manage"]),
        ("checklists", ["view", "create", "edit", "delete", "manage"]),
        ("inspections", ["view", "create", "edit", "delete", "manage"]),
        ("reports", ["view", "manage"]),
        ("settings", ["view", "edit", "manage"]),
        ("users", ["view", "create", "edit", "delete", "manage"]),
    ]

    existing_perm_codes = set(row[0] for row in db.query(Permission.code).all())
    all_permissions = []
    for module, actions in modules_actions:
        for action in actions:
            code = f"{module}:{action}"
            perm_id = f"perm_{module}_{action}"
            if code not in existing_perm_codes:
                perm = Permission(
                    id=perm_id,
                    module=module,
                    action=action,
                    code=code,
                    description=f"Can {action} in {module} module",
                )
                db.add(perm)
                all_permissions.append(perm)
    db.commit()

    # 3. Map Permissions to Roles
    # Helper to map codes to role
    def assign_perms_to_role(role_slug: str, codes: list):
        role = db.query(Role).filter(Role.slug == role_slug).first()
        if not role:
            return
        perms = db.query(Permission).filter(Permission.code.in_(codes)).all()
        existing_perm_ids = set(
            row[0]
            for row in db.query(RolePermission.permission_id)
            .filter(RolePermission.role_id == role.id)
            .all()
        )
        for p in perms:
            if p.id not in existing_perm_ids:
                db.add(RolePermission(
                    id=f"rp_{role.id}_{p.id}",
                    role_id=role.id,
                    permission_id=p.id,
                ))
        db.commit()

    # Clinic Admin: All clinical & operational permissions + User Management (staff only)
    clinic_admin_perms = [
        p.code for p in db.query(Permission).all()
        if p.code not in ["users:delete"]  # Super admin keeps delete authority
    ]
    assign_perms_to_role("clinic_admin", clinic_admin_perms)

    # Doctor
    assign_perms_to_role("doctor", [
        "dashboard:view",
        "appointments:view", "appointments:edit",
        "consultations:view", "consultations:create", "consultations:edit", "consultations:manage",
        "patients:view", "patients:edit",
        "staff:view",
        "pharmacy:view",
        "follow_ups:view", "follow_ups:create", "follow_ups:edit",
        "services:view",
        "checklists:view", "checklists:edit",
        "reports:view",
    ])

    # Receptionist
    assign_perms_to_role("receptionist", [
        "dashboard:view",
        "appointments:view", "appointments:create", "appointments:edit",
        "patients:view", "patients:create", "patients:edit",
        "staff:view",
        "follow_ups:view", "follow_ups:create", "follow_ups:edit",
        "services:view",
        "billing:view", "billing:create",
        "reports:view",
    ])

    # Pharmacist (Pharmacy + Complete Patient Billing)
    assign_perms_to_role("pharmacist", [
        "dashboard:view",
        "pharmacy:view", "pharmacy:create", "pharmacy:edit", "pharmacy:manage", "pharmacy:delete",
        "inventory:view", "inventory:create", "inventory:edit", "inventory:manage",
        "billing:view", "billing:create", "billing:edit", "billing:approve", "billing:manage", "billing:delete",
        "services:view",
        "reports:view",
        "patients:view",
        "checklists:view", "checklists:edit",
    ])

    # Billing Staff
    assign_perms_to_role("billing_staff", [
        "dashboard:view",
        "billing:view", "billing:create", "billing:edit", "billing:approve", "billing:manage",
        "patients:view", "patients:create",
        "pharmacy:view",
        "services:view",
        "reports:view",
    ])

    # 4. Seed / Maintain Initial Super Admin (Exactly One)
    super_role = db.query(Role).filter(Role.slug == "super_admin").first()
    super_admin = db.query(User).filter(User.is_super_admin == True).first()
    if not super_admin:
        super_admin = User(
            id="usr_super_admin",
            username=settings.INITIAL_SUPER_ADMIN_USERNAME,
            email=settings.INITIAL_SUPER_ADMIN_EMAIL,
            hashed_password=hash_password(settings.INITIAL_SUPER_ADMIN_PASSWORD),
            full_name=settings.INITIAL_SUPER_ADMIN_NAME,
            phone="+91 99000 00001",
            role="super_admin",
            is_active=True,
            is_super_admin=True,
            must_change_password=False,
            created_at=datetime.utcnow(),
        )
        db.add(super_admin)
        db.flush()

        if super_role:
            db.add(UserRole(
                id=f"ur_{super_admin.id}_{super_role.id}",
                user_id=super_admin.id,
                role_id=super_role.id,
            ))
        db.commit()
    else:
        # Keep super admin credentials in sync with system configuration
        super_admin.username = settings.INITIAL_SUPER_ADMIN_USERNAME
        super_admin.email = settings.INITIAL_SUPER_ADMIN_EMAIL
        super_admin.hashed_password = hash_password(settings.INITIAL_SUPER_ADMIN_PASSWORD)
        super_admin.full_name = settings.INITIAL_SUPER_ADMIN_NAME
        super_admin.is_active = True
        super_admin.is_super_admin = True
        super_admin.role = "super_admin"
        if super_role:
            existing_ur = db.query(UserRole).filter(UserRole.user_id == super_admin.id, UserRole.role_id == super_role.id).first()
            if not existing_ur:
                db.add(UserRole(
                    id=f"ur_{super_admin.id}_{super_role.id}",
                    user_id=super_admin.id,
                    role_id=super_role.id,
                ))
        db.commit()


def init_db(db: Session) -> None:
    # 1. Seed Doctors if not present (Exactly 3 unique specialist doctors)
    if db.query(Doctor).count() == 0:
        doctors_data = [
            {
                "id": "DOC-893",
                "name": "Dr. jiyu",
                "specialization": "Dermatology",
                "avatar": "J",
                "avatar_bg": "bg-emerald-600",
                "available": True,
                "status": "Active",
                "room": "OPD-101",
                "phone": "+91 98450 58700",
                "email": "jiyu@clinic.com",
                "consultation_fee": "₹700",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 10},
                "slot2": {"name": "Evening OPD", "startTime": "04:00 PM", "endTime": "08:00 PM", "maxCapacity": 10},
            },
            {
                "id": "DOC-102",
                "name": "Dr. Rajesh Sharma",
                "specialization": "Cardiology",
                "avatar": "RS",
                "avatar_bg": "bg-blue-600",
                "available": True,
                "status": "Active",
                "room": "OPD-102",
                "phone": "+91 98765 11002",
                "email": "rajesh.sharma@clinic.com",
                "consultation_fee": "₹1200",
                "working_days": ["Mon", "Wed", "Fri", "Sat"],
                "slot1": {"name": "Specialty OPD", "startTime": "10:00 AM", "endTime": "02:00 PM", "maxCapacity": 8},
                "slot2": {"name": "Evening Review", "startTime": "05:00 PM", "endTime": "08:00 PM", "maxCapacity": 6},
            },
            {
                "id": "DOC-103",
                "name": "Dr. Priya Venkat",
                "specialization": "Pediatrics",
                "avatar": "PV",
                "avatar_bg": "bg-amber-600",
                "available": True,
                "status": "Active",
                "room": "OPD-103",
                "phone": "+91 98765 11003",
                "email": "priya.venkat@clinic.com",
                "consultation_fee": "₹500",
                "working_days": ["Mon", "Tue", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Child Wellness", "startTime": "09:30 AM", "endTime": "01:30 PM", "maxCapacity": 14},
                "slot2": {"name": "Evening Clinic", "startTime": "04:30 PM", "endTime": "07:30 PM", "maxCapacity": 10},
            },
        ]
        for d in doctors_data:
            db.add(Doctor(**d))
        db.commit()

    # 2. Seed Clinical Services if not present
    if db.query(ClinicalService).count() == 0:
        services_data = [
            {"id": "SRV-101", "name": "Dermatology Consultation", "category": "Consultation", "department": "Dermatology", "price": 700.0, "duration_minutes": 20},
            {"id": "SRV-102", "name": "General Medicine Review", "category": "Consultation", "department": "General Medicine", "price": 600.0, "duration_minutes": 20},
            {"id": "SRV-103", "name": "Cardiology & 12-Lead ECG", "category": "Diagnostic", "department": "Cardiology", "price": 1200.0, "duration_minutes": 30},
            {"id": "SRV-104", "name": "Pediatric Growth & Wellness Screening", "category": "Diagnostic", "department": "Pediatrics", "price": 500.0, "duration_minutes": 25},
            {"id": "SRV-105", "name": "Chemical Peel & Glow Facial", "category": "Cosmetology", "department": "Dermatology", "price": 2200.0, "duration_minutes": 45},
            {"id": "SRV-106", "name": "PRP Hair Restoration Session", "category": "Procedure", "department": "Dermatology", "price": 4200.0, "duration_minutes": 60},
            {"id": "SRV-107", "name": "Cardiac Stress Echo Examination", "category": "Diagnostic", "department": "Cardiology", "price": 3200.0, "duration_minutes": 45},
            {"id": "SRV-108", "name": "Infant MMR Booster Vaccination", "category": "Procedure", "department": "Pediatrics", "price": 950.0, "duration_minutes": 15},
        ]
        for s in services_data:
            db.add(ClinicalService(**s))
        db.commit()

    # 3. Seed Medicines if not present
    if db.query(Medicine).count() == 0:
        medicines_data = [
            {"id": "MED-101", "name": "Amoxicillin 500mg", "category": "Antibiotics", "dosage_form": "Capsule", "strength": "500mg", "stock_qty": 4, "reorder_level": 20, "unit_price": 85.0},
            {"id": "MED-102", "name": "Paracetamol 650mg", "category": "Analgesics", "dosage_form": "Tablet", "strength": "650mg", "stock_qty": 12, "reorder_level": 50, "unit_price": 32.0},
            {"id": "MED-103", "name": "Azithromycin 500mg", "category": "Antibiotics", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 8, "reorder_level": 25, "unit_price": 120.0},
            {"id": "MED-104", "name": "Telmisartan 40mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "40mg", "stock_qty": 18, "reorder_level": 30, "unit_price": 95.0},
            {"id": "MED-105", "name": "Atorvastatin 20mg", "category": "Cardiovascular", "dosage_form": "Tablet", "strength": "20mg", "stock_qty": 50, "reorder_level": 20, "unit_price": 140.0},
            {"id": "MED-106", "name": "Metformin 500mg SR", "category": "Antidiabetic", "dosage_form": "Tablet", "strength": "500mg", "stock_qty": 45, "reorder_level": 25, "unit_price": 45.0},
            {"id": "MED-107", "name": "Tacrolimus 0.1% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "0.1%", "stock_qty": 3, "reorder_level": 15, "unit_price": 380.0},
            {"id": "MED-108", "name": "Mupirocin 2% Ointment", "category": "Dermatology", "dosage_form": "Ointment", "strength": "2%", "stock_qty": 2, "reorder_level": 10, "unit_price": 145.0},
            {"id": "MED-109", "name": "Vitamin D3 60k Cholecalciferol", "category": "Vitamins", "dosage_form": "Capsule", "strength": "60,000 IU", "stock_qty": 60, "reorder_level": 20, "unit_price": 110.0},
            {"id": "MED-110", "name": "Inositol & Folic Acid", "category": "Gynecology", "dosage_form": "Sachet", "strength": "2000mg", "stock_qty": 35, "reorder_level": 15, "unit_price": 280.0},
        ]
        for m in medicines_data:
            db.add(Medicine(**m))
        db.commit()

    # 4. Seed Patients (5 unique patients)
    if db.query(Patient).count() == 0:
        patients_data = [
            {
                "id": "UHID-2026-1001",
                "name": "Vikram Malhotra",
                "avatar": "VM",
                "avatar_bg": "bg-teal-600",
                "age": 34,
                "dob": "1992-05-14",
                "gender": "Male",
                "blood_group": "O+",
                "type": "Dermatology",
                "mobile": "+91 98765 01234",
                "formatted_mobile": "+91 98765 01234",
                "email": "vikram.m@example.com",
                "address": "42 Richmond Road, Indiranagar, Bengaluru",
                "doctor": "Dr. jiyu",
                "diagnosis": "Contact Dermatitis & Eczema",
                "allergies": "Sulfa drugs",
                "vitals": {"bp": "120/80", "pulse": "74 bpm", "temp": "98.4°F"},
                "notes": "Routine follow-up for skin rash.",
            },
            {
                "id": "UHID-2026-1002",
                "name": "Pooja Sharma",
                "avatar": "PS",
                "avatar_bg": "bg-purple-600",
                "age": 28,
                "dob": "1998-09-22",
                "gender": "Female",
                "blood_group": "B+",
                "type": "Dermatology",
                "mobile": "+91 98234 56789",
                "formatted_mobile": "+91 98234 56789",
                "email": "pooja.sharma@example.com",
                "address": "15 Koramangala 4th Block, Bengaluru",
                "doctor": "Dr. jiyu",
                "diagnosis": "Acne Vulgaris & Scarring",
                "allergies": "None",
                "vitals": {"bp": "115/75", "pulse": "70 bpm", "temp": "98.6°F"},
                "notes": "Scheduled chemical peel session.",
            },
            {
                "id": "UHID-2026-1003",
                "name": "Ramesh Iyer",
                "avatar": "RI",
                "avatar_bg": "bg-blue-600",
                "age": 52,
                "dob": "1974-03-10",
                "gender": "Male",
                "blood_group": "A+",
                "type": "Cardiology",
                "mobile": "+91 98451 23456",
                "formatted_mobile": "+91 98451 23456",
                "email": "ramesh.iyer@example.com",
                "address": "88 Malleshwaram 7th Cross, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Hypertension Stage 1",
                "allergies": "Penicillin",
                "vitals": {"bp": "138/88", "pulse": "78 bpm", "temp": "98.2°F"},
                "notes": "Follow-up for ECG and blood pressure titration.",
            },
            {
                "id": "UHID-2026-1004",
                "name": "Aarav Gupta",
                "avatar": "AG",
                "avatar_bg": "bg-amber-600",
                "age": 6,
                "dob": "2020-07-18",
                "gender": "Male",
                "blood_group": "AB+",
                "type": "Pediatrics",
                "mobile": "+91 99887 76655",
                "formatted_mobile": "+91 99887 76655",
                "email": "parent.gupta@example.com",
                "address": "12 JP Nagar 3rd Phase, Bengaluru",
                "doctor": "Dr. Priya Venkat",
                "diagnosis": "Viral Pyrexia & Pediatric Asthma",
                "allergies": "Dust",
                "vitals": {"bp": "100/65", "pulse": "88 bpm", "temp": "99.1°F"},
                "notes": "Pediatric consultation and nebulization review.",
            },
            {
                "id": "UHID-2026-1005",
                "name": "Kavita Rao",
                "avatar": "KR",
                "avatar_bg": "bg-indigo-600",
                "age": 45,
                "dob": "1981-01-30",
                "gender": "Female",
                "blood_group": "B-",
                "type": "Cardiology",
                "mobile": "+91 96543 21098",
                "formatted_mobile": "+91 96543 21098",
                "email": "kavita.rao@example.com",
                "address": "77 HSR Layout Sector 2, Bengaluru",
                "doctor": "Dr. Rajesh Sharma",
                "diagnosis": "Coronary Artery Disease & Angina",
                "allergies": "NSAIDs (mild)",
                "vitals": {"bp": "124/82", "pulse": "72 bpm", "temp": "98.4°F"},
                "notes": "Registered cardiology patient undergoing lifestyle management.",
            },
        ]
        for p in patients_data:
            db.add(Patient(**p))
        db.commit()

    # 5. Seed RBAC (Roles, Permissions, Super Admin & Demo Staff)
    seed_rbac(db)
