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
    # Fast path: check if RBAC tables and demo users are already seeded
    has_super_admin = db.query(User).filter(User.is_super_admin == True).first()
    has_demo_users = db.query(User).count() >= 7
    if has_super_admin and has_demo_users and db.query(Role).count() >= 6 and db.query(Permission).count() >= 60:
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
        "appointments:view", "appointments:create", "appointments:edit",
        "consultations:view", "consultations:create", "consultations:edit", "consultations:manage",
        "patients:view", "patients:create", "patients:edit", "patients:delete", "patients:manage",
        "staff:view",
        "pharmacy:view",
        "follow_ups:view", "follow_ups:create", "follow_ups:edit",
        "services:view",
        "checklists:view", "checklists:edit",
        "reports:view",
        "billing:view",
    ])

    # Receptionist
    assign_perms_to_role("receptionist", [
        "dashboard:view",
        "appointments:view", "appointments:create", "appointments:edit",
        "patients:view", "patients:create", "patients:edit", "patients:delete", "patients:manage",
        "staff:view",
        "pharmacy:view", "inventory:view",
        "follow_ups:view", "follow_ups:create", "follow_ups:edit",
        "services:view",
        "billing:view", "billing:create", "billing:edit", "billing:delete", "billing:manage",
        "reports:view",
    ])

    # Pharmacist (Pharmacy + Complete Patient Billing)
    assign_perms_to_role("pharmacist", [
        "dashboard:view",
        "appointments:view",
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

    # 5. Seed / Maintain Standard Demo Users for manual testing with known passwords
    demo_users = [
        {
            "id": "usr_1002",
            "username": "admin.aarav",
            "email": "admin.aarav@clinic.com",
            "full_name": "Aarav Mehta",
            "role": "clinic_admin",
            "password": "Admin@123",
            "phone": "+91 98765 00002",
            "doctor_id": None,
            "is_super_admin": False,
        },
        {
            "id": "usr_1008",
            "username": "dr.abhishek",
            "email": "dr.abhishek@clinic.com",
            "full_name": "Dr. Abhishek Anand",
            "role": "doctor",
            "password": "Doctor@123",
            "phone": "+91 98765 00008",
            "doctor_id": "DOC-108",
            "is_super_admin": False,
        },
        {
            "id": "usr_1003",
            "username": "dr.rajesh",
            "email": "dr.rajesh@clinic.com",
            "full_name": "Dr. Rajesh Sharma",
            "role": "doctor",
            "password": "Doctor@123",
            "phone": "+91 98765 00003",
            "doctor_id": "DOC-102",
            "is_super_admin": False,
        },
        {
            "id": "usr_1004",
            "username": "recep.kavita",
            "email": "recep.kavita@clinic.com",
            "full_name": "Kavita Sen",
            "role": "receptionist",
            "password": "Recep@123",
            "phone": "+91 98765 00004",
            "doctor_id": None,
            "is_super_admin": False,
        },
        {
            "id": "usr_1005",
            "username": "pharma.suresh",
            "email": "pharma.suresh@clinic.com",
            "full_name": "Suresh Verma",
            "role": "pharmacist",
            "password": "Pharm@123",
            "phone": "+91 98765 00005",
            "doctor_id": None,
            "is_super_admin": False,
        },
        {
            "id": "usr_1006",
            "username": "billing.manish",
            "email": "billing.manish@clinic.com",
            "full_name": "Manish Gupta",
            "role": "billing_staff",
            "password": "Bill@123",
            "phone": "+91 98765 00006",
            "doctor_id": None,
            "is_super_admin": False,
        },
    ]

    for u_def in demo_users:
        u_obj = db.query(User).filter(
            (User.id == u_def["id"]) | (User.username == u_def["username"]) | (User.email == u_def["email"])
        ).first()
        r_obj = db.query(Role).filter(Role.slug == u_def["role"]).first()
        if not u_obj:
            u_obj = User(
                id=u_def["id"],
                username=u_def["username"],
                email=u_def["email"],
                hashed_password=hash_password(u_def["password"]),
                full_name=u_def["full_name"],
                role=u_def["role"],
                phone=u_def["phone"],
                doctor_id=u_def["doctor_id"],
                is_active=True,
                is_super_admin=u_def["is_super_admin"],
                must_change_password=False,
                created_at=datetime.utcnow(),
            )
            db.add(u_obj)
            db.flush()
        else:
            u_obj.username = u_def["username"]
            u_obj.email = u_def["email"]
            u_obj.hashed_password = hash_password(u_def["password"])
            u_obj.full_name = u_def["full_name"]
            u_obj.role = u_def["role"]
            u_obj.doctor_id = u_def["doctor_id"]
            u_obj.is_active = True
            u_obj.is_super_admin = u_def["is_super_admin"]
            u_obj.must_change_password = False

        if r_obj:
            existing_ur = db.query(UserRole).filter(
                UserRole.user_id == u_obj.id, UserRole.role_id == r_obj.id
            ).first()
            if not existing_ur:
                db.add(UserRole(
                    id=f"ur_{u_obj.id}_{r_obj.id}",
                    user_id=u_obj.id,
                    role_id=r_obj.id,
                ))
    db.commit()


def init_db(db: Session) -> None:
    # 1. Seed Doctors if not present (Exactly 3 unique specialist doctors)
    if db.query(Doctor).count() == 0:
        doctors_data = [
            {
                "id": "DOC-108",
                "name": "Dr. Abhishek Anand",
                "specialization": "Pediatric Surgery",
                "avatar": "AA",
                "avatar_bg": "bg-teal-600",
                "available": True,
                "status": "Active",
                "room": "Cabin-101",
                "phone": "+91 98765 00008",
                "email": "dr.abhishek@clinic.com",
                "consultation_fee": "₹700",
                "working_days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                "slot1": {"name": "Morning OPD", "startTime": "09:00 AM", "endTime": "01:00 PM", "maxCapacity": 12},
                "slot2": {"name": "Evening OPD", "startTime": "04:00 PM", "endTime": "08:00 PM", "maxCapacity": 12},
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

    # 4. Patients: Start fresh with 0 patients as requested.
    # New patients will be registered with meaningful date and sequential serial number (UHID-YYYYMMDD-001).
    # seed_rbac(db) continues below.

    # 5. Seed RBAC (Roles, Permissions, Super Admin & Demo Staff)
    seed_rbac(db)
