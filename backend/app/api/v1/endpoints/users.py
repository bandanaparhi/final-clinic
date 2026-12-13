from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from sqlalchemy.orm import Session, defer
from datetime import datetime
import uuid
from typing import List, Optional, Dict, Any

from app.db.session import get_db
from app.core.security import hash_password
from app.models.auth import User, Role, Permission, RolePermission, UserRole, AuditLog
from app.models.doctor import Doctor
from app.schemas.auth import (
    UserCreate,
    UserUpdate,
    UserResponse,
    AdminResetPasswordRequest,
    RoleResponse,
    PermissionResponse,
    AuditLogResponse,
)
from app.api.deps import (
    get_current_user,
    require_permission,
    get_user_permissions,
    invalidate_deps_cache,
)
from app.core.cache import fast_cache

router = APIRouter()

ALLOWED_SUPER_ADMIN_CREATABLE_ROLES = ["super_admin", "receptionist", "doctor", "pharmacist"]
ALLOWED_CLINIC_ADMIN_CREATABLE_ROLES = ["receptionist", "doctor", "pharmacist"]


def format_user_detail(
    user: User,
    db: Session,
    roles_by_slug: Optional[Dict[str, Role]] = None,
    permissions: Optional[List[str]] = None,
    include_photo: bool = True,
) -> UserResponse:
    """Format user model into UserResponse with permissions."""
    if roles_by_slug is not None:
        role_obj = roles_by_slug.get(user.role)
    else:
        role_obj = db.query(Role).filter(Role.slug == user.role).first()
    perms = permissions if permissions is not None else get_user_permissions(user, db)
    return UserResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role,
        role_name=role_obj.name if role_obj else user.role.replace("_", " ").title(),
        doctor_id=user.doctor_id,
        is_active=user.is_active,
        is_super_admin=user.is_super_admin,
        must_change_password=user.must_change_password,
        created_by_id=user.created_by_id,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
        permissions=perms,
        profile_photo=user.profile_photo if include_photo else None,
        gender=user.gender,
        dob=user.dob,
        address=user.address,
        emergency_contact=user.emergency_contact,
        department=user.department,
        qualifications=user.qualifications,
        experience=user.experience,
        bio=user.bio,
        languages=user.languages,
    )


def permissions_for_users(users: List[User], roles_by_slug: Dict[str, Role], db: Session) -> Dict[str, List[str]]:
    """
    Permission codes for many users in two queries (instead of two per user).
    Same rules as deps.get_user_permissions: assigned roles, else the primary role.
    """
    all_codes = None
    user_ids = [u.id for u in users]
    role_ids_by_user: Dict[str, set] = {uid: set() for uid in user_ids}
    if user_ids:
        for uid, rid in db.query(UserRole.user_id, UserRole.role_id).filter(UserRole.user_id.in_(user_ids)).all():
            role_ids_by_user[uid].add(rid)
    for u in users:
        if not role_ids_by_user[u.id] and u.role and u.role in roles_by_slug:
            role_ids_by_user[u.id].add(roles_by_slug[u.role].id)

    needed_roles = set().union(*role_ids_by_user.values()) if role_ids_by_user else set()
    codes_by_role: Dict[str, set] = {}
    if needed_roles:
        for rid, code in (
            db.query(RolePermission.role_id, Permission.code)
            .join(Permission, RolePermission.permission_id == Permission.id)
            .filter(RolePermission.role_id.in_(needed_roles))
            .all()
        ):
            codes_by_role.setdefault(rid, set()).add(code)

    result: Dict[str, List[str]] = {}
    for u in users:
        if u.is_super_admin:
            if all_codes is None:
                all_codes = [c[0] for c in db.query(Permission.code).all()] + ["*:*"]
            result[u.id] = list(all_codes)
        else:
            codes = set()
            for rid in role_ids_by_user[u.id]:
                codes |= codes_by_role.get(rid, set())
            result[u.id] = sorted(codes)
    return result


@router.get("", response_model=List[UserResponse], include_in_schema=False)
@router.get("/", response_model=List[UserResponse])
def get_users(
    role: Optional[str] = None,
    status_filter: Optional[str] = Query(None, alias="status"),
    search: Optional[str] = None,
    current_user: User = Depends(require_permission("users:view")),
    db: Session = Depends(get_db)
):
    """
    List all user accounts with search and filtering.
    Clinic Admins see all users except they cannot modify Super Admins.
    """
    cache_key = f"users:list:{role}:{status_filter}:{search}:{current_user.is_super_admin}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    query = db.query(User)

    if role and role != "all":
        query = query.filter(User.role == role)

    if status_filter:
        if status_filter.lower() == "active":
            query = query.filter(User.is_active == True)
        elif status_filter.lower() == "inactive":
            query = query.filter(User.is_active == False)

    if search:
        s = f"%{search.strip()}%"
        query = query.filter(
            (User.username.ilike(s)) |
            (User.email.ilike(s)) |
            (User.full_name.ilike(s)) |
            (User.phone.ilike(s))
        )

    # Photos (~60 KB each) aren't shown in the users list; skip loading them.
    users = query.options(defer(User.profile_photo)).order_by(User.created_at.desc()).all()
    roles = db.query(Role).all()
    roles_by_slug = {r.slug: r for r in roles}
    perms_by_user = permissions_for_users(users, roles_by_slug, db)
    result = [
        format_user_detail(u, db, roles_by_slug, permissions=perms_by_user[u.id], include_photo=False)
        for u in users
    ]
    fast_cache.set(cache_key, result)
    return result


@router.get("/roles", response_model=List[RoleResponse])
def get_roles(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    List available roles for assignment.
    Clinic Admins only receive roles they are authorized to assign.
    """
    cache_key = f"roles:list:{current_user.is_super_admin}"
    cached = fast_cache.get(cache_key)
    if cached is not None:
        return cached

    roles = db.query(Role).all()
    # Explicit ordering: 1. super_admin, 2. receptionist, 3. doctor, 4. pharmacist
    role_priority = {
        "super_admin": 1,
        "receptionist": 2,
        "doctor": 3,
        "pharmacist": 4,
        "clinic_admin": 5,
        "billing_staff": 6,
    }
    roles = sorted(roles, key=lambda r: role_priority.get(r.slug, 99))
    result = []
    for r in roles:
        # Hide super_admin and clinic_admin roles from non-Super-Admins in assignment views
        if not current_user.is_super_admin and r.slug in ["super_admin", "clinic_admin"]:
            continue

        role_perms = (
            db.query(Permission.code)
            .join(RolePermission, RolePermission.permission_id == Permission.id)
            .filter(RolePermission.role_id == r.id)
            .all()
        )
        result.append(RoleResponse(
            id=r.id,
            name=r.name,
            slug=r.slug,
            description=r.description,
            is_system=r.is_system,
            permissions=[p[0] for p in role_perms],
        ))
    fast_cache.set(cache_key, result)
    return result


@router.get("/permissions", response_model=List[PermissionResponse])
def get_all_permissions(
    current_user: User = Depends(require_permission("users:view")),
    db: Session = Depends(get_db)
):
    """List all system permission definitions."""
    perms = db.query(Permission).order_by(Permission.module, Permission.action).all()
    return [PermissionResponse.from_orm(p) for p in perms]


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    limit: int = 100,
    action: Optional[str] = None,
    current_user: User = Depends(require_permission("users:view")),
    db: Session = Depends(get_db)
):
    """Retrieve system administrative audit logs with enriched actor roles and target names."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action == action)
    logs = query.order_by(AuditLog.created_at.desc()).limit(limit).all()

    # Names and roles only; skip the base64 photos (up to ~0.5 MB each).
    all_users = db.query(User).options(defer(User.profile_photo)).all()
    user_map = {u.id: u for u in all_users}
    username_map = {u.username.lower(): u for u in all_users if u.username}

    results = []
    for log in logs:
        actor = user_map.get(log.user_id) or username_map.get((log.username or "").lower())
        raw_role = actor.role if actor else ((log.details or {}).get("role") or (log.details or {}).get("booked_by_role") or "System")
        actor_role = raw_role.replace("_", " ").title() if raw_role else "System"
        actor_name = actor.full_name if (actor and actor.full_name) else (log.username or "System / Anon")

        details = log.details or {}
        target_name = (
            details.get("patient_name")
            or details.get("target_user")
            or details.get("full_name")
            or details.get("doctor_name")
        )
        if not target_name and log.resource_id in user_map:
            target_user = user_map[log.resource_id]
            target_name = target_user.full_name or target_user.username
        if not target_name and log.resource == "auth" and actor:
            target_name = actor.full_name or actor.username
        if not target_name:
            target_name = details.get("username") or log.resource_id or "—"

        resp = AuditLogResponse(
            id=log.id,
            user_id=log.user_id,
            username=log.username or (actor.username if actor else None),
            user_role=actor_role,
            user_full_name=actor_name,
            action=log.action,
            resource=log.resource,
            resource_id=log.resource_id,
            target_name=target_name,
            details=log.details,
            ip_address=log.ip_address,
            created_at=log.created_at,
        )
        results.append(resp)

    return results


@router.get("/{user_id}", response_model=UserResponse)
def get_user_by_id(
    user_id: str,
    current_user: User = Depends(require_permission("users:view")),
    db: Session = Depends(get_db)
):
    """Get single user profile by ID."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    return format_user_detail(user, db)


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreate,
    request: Request,
    current_user: User = Depends(require_permission("users:create")),
    db: Session = Depends(get_db)
):
    """
    Create a new clinic user account.
    Enforces role hierarchy & prevents privilege escalation:
    - No one can create an additional Super Admin account.
    - Clinic Admins can only create staff accounts (Receptionist, Doctor, Pharmacist, Billing Staff).
    """
    username = payload.username.strip().lower()
    email = payload.email.strip().lower()
    target_role = payload.role.strip().lower()

    # 1. Prohibit non-super-admins from creating Super Admin
    if target_role == "super_admin" and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Administrators are authorized to create another Super Admin account."
        )

    # 2. Check Allowed Creatable Roles based on admin tier
    if current_user.is_super_admin:
        if target_role not in ALLOWED_SUPER_ADMIN_CREATABLE_ROLES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Super Administrator can only create accounts with roles: 1. Super admin, 2. Receptionist, 3. Doctor, 4. Pharmacist. Role '{target_role}' is not allowed."
            )
    else:
        if target_role not in ALLOWED_CLINIC_ADMIN_CREATABLE_ROLES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Clinic Administrators cannot create '{target_role}' accounts. Only staff roles ({', '.join(ALLOWED_CLINIC_ADMIN_CREATABLE_ROLES)}) are permitted."
            )

    # 3. Check duplicate username or email
    if db.query(User).filter(User.username.ilike(username)).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Username '{username}' is already taken."
        )
    if db.query(User).filter(User.email.ilike(email)).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Email '{email}' is already registered."
        )

    # 4. Verify target role exists in database
    role_obj = db.query(Role).filter(Role.slug == target_role).first()
    if not role_obj:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role '{target_role}'."
        )

    # 5. Verify doctor_id if assigned
    if payload.doctor_id:
        doc = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Doctor with ID '{payload.doctor_id}' does not exist."
            )

    # 6. Generate sequential unique user ID
    base_num = 1000 + db.query(User).count() + 1
    while db.query(User).filter(User.id == f"usr_{base_num}").first():
        base_num += 1
    new_user_id = f"usr_{base_num}"

    new_user = User(
        id=new_user_id,
        username=username,
        email=email,
        hashed_password=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip() if payload.phone else None,
        role=target_role,
        doctor_id=payload.doctor_id,
        is_active=payload.is_active,
        is_super_admin=True if target_role == "super_admin" else False,
        must_change_password=True,  # Staff prompted to change default password on first login
        created_by_id=current_user.id,
        created_at=datetime.utcnow(),
    )
    db.add(new_user)
    db.flush()

    # Assign role relationship
    user_role = UserRole(
        id=f"ur_{new_user.id}_{role_obj.id}",
        user_id=new_user.id,
        role_id=role_obj.id,
    )
    db.add(user_role)

    # Record Audit Log
    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
            user_id=current_user.id,
            username=current_user.username,
            action="USER_CREATE",
            resource="users",
            resource_id=new_user.id,
            details={
                "created_user": username,
                "role": target_role,
                "email": email
            },
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    db.commit()
    invalidate_deps_cache()
    fast_cache.invalidate_prefix("users")
    db.refresh(new_user)
    return format_user_detail(new_user, db)


@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: str,
    payload: UserUpdate,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update user information and status.
    Guards:
    - Users can edit their own profile (name, email, phone).
    - Editing other users requires 'users:edit' permission.
    - Non-Super-Admins cannot modify Super Admin accounts.
    - Users cannot modify their own role, admin flag, or active state.
    - Clinic Admins cannot escalate a user to Super Admin or Clinic Admin.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found."
        )

    # Permission check: users can edit their own basic info; editing others requires 'users:edit'
    if current_user.id != target_user.id:
        perms = get_user_permissions(current_user, db)
        if not current_user.is_super_admin and "users:edit" not in perms:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to edit other users."
            )
        # Guard: Non-Super-Admins cannot edit a Super Admin
        if target_user.is_super_admin and not current_user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Administrators can modify Super Admin accounts."
            )
    else:
        # Self-editing guards: cannot escalate own privileges
        if payload.is_super_admin is not None and payload.is_super_admin != target_user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot modify your own administrative privileges."
            )

    # Guard: Cannot change your own role
    if payload.role and payload.role != target_user.role:
        if current_user.id == target_user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot modify your own role."
            )

        # Prohibit escalating anyone to Super Admin unless current_user is super_admin
        if payload.role == "super_admin" and not current_user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Administrators can assign the Super Admin role."
            )

        # Allowed role assignment restrictions
        if current_user.is_super_admin:
            if payload.role not in ALLOWED_SUPER_ADMIN_CREATABLE_ROLES and payload.role != target_user.role:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Super Administrators can only assign roles: Super Admin, Receptionist, Doctor, Pharmacist."
                )
        else:
            if payload.role not in ALLOWED_CLINIC_ADMIN_CREATABLE_ROLES:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Clinic Administrators cannot assign role '{payload.role}'."
                )

        role_obj = db.query(Role).filter(Role.slug == payload.role).first()
        if not role_obj:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid role '{payload.role}'."
            )

        # Update primary role and relation
        if target_user.is_super_admin and payload.role != "super_admin":
            remaining = db.query(User).filter(
                User.is_super_admin == True,
                User.is_active == True,
                User.id != target_user.id
            ).count()
            if remaining == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot change the role of the only remaining active Super Administrator."
                )

        target_user.role = payload.role
        target_user.is_super_admin = (payload.role == "super_admin")
        db.query(UserRole).filter(UserRole.user_id == target_user.id).delete()
        new_user_role = UserRole(
            id=f"ur_{target_user.id}_{role_obj.id}",
            user_id=target_user.id,
            role_id=role_obj.id,
        )
        db.add(new_user_role)

    # Guard: Self-deactivation and last super admin deactivation prevention
    if payload.is_active is not None:
        if current_user.id == target_user.id and payload.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot deactivate your own account."
            )
        if target_user.is_super_admin and payload.is_active is False:
            remaining = db.query(User).filter(
                User.is_super_admin == True,
                User.is_active == True,
                User.id != target_user.id
            ).count()
            if remaining == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot deactivate the only remaining active Super Administrator."
                )
        target_user.is_active = payload.is_active

    if payload.email:
        email = payload.email.strip().lower()
        existing = db.query(User).filter(User.email.ilike(email), User.id != target_user.id).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Email '{email}' is already registered to another account."
            )
        target_user.email = email

    if payload.full_name:
        target_user.full_name = payload.full_name.strip()

    if payload.phone is not None:
        target_user.phone = payload.phone.strip() if payload.phone else None

    if payload.profile_photo is not None:
        target_user.profile_photo = payload.profile_photo
    if payload.gender is not None:
        target_user.gender = payload.gender
    if payload.dob is not None:
        target_user.dob = payload.dob
    if payload.address is not None:
        target_user.address = payload.address
    if payload.emergency_contact is not None:
        target_user.emergency_contact = payload.emergency_contact
    if payload.department is not None:
        target_user.department = payload.department
    if payload.qualifications is not None:
        target_user.qualifications = payload.qualifications
    if payload.experience is not None:
        target_user.experience = payload.experience
    if payload.bio is not None:
        target_user.bio = payload.bio
    if payload.languages is not None:
        target_user.languages = payload.languages

    if payload.doctor_id is not None:
        target_user.doctor_id = payload.doctor_id or None

    # Keep linked Doctor profile in sync if applicable
    if target_user.doctor_id:
        linked_doc = db.query(Doctor).filter(Doctor.id == target_user.doctor_id).first()
        if linked_doc:
            if payload.full_name:
                linked_doc.name = payload.full_name.strip()
            if payload.email:
                linked_doc.email = payload.email.strip()
            if payload.phone is not None:
                linked_doc.phone = payload.phone.strip() if payload.phone else ""
            if payload.profile_photo is not None:
                linked_doc.profile_photo = payload.profile_photo
            if payload.gender is not None:
                linked_doc.gender = payload.gender
            if payload.dob is not None:
                linked_doc.dob = payload.dob
            if payload.address is not None:
                linked_doc.address = payload.address
            if payload.emergency_contact is not None:
                linked_doc.emergency_contact = payload.emergency_contact
            if payload.department is not None:
                linked_doc.department = payload.department
            if payload.qualifications is not None:
                linked_doc.qualifications = payload.qualifications
            if payload.experience is not None:
                linked_doc.experience_years = payload.experience
            if payload.bio is not None:
                linked_doc.bio = payload.bio
            fast_cache.invalidate_prefix("doctors")

    target_user.updated_at = datetime.utcnow()

    # Audit log
    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
            user_id=current_user.id,
            username=current_user.username,
            action="USER_UPDATE",
            resource="users",
            resource_id=target_user.id,
            details={"updated_fields": list(payload.dict(exclude_unset=True).keys())},
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    db.commit()
    invalidate_deps_cache()
    fast_cache.invalidate_prefix("users")
    db.refresh(target_user)
    return format_user_detail(target_user, db)


@router.post("/{user_id}/reset-password")
def admin_reset_password(
    user_id: str,
    payload: AdminResetPasswordRequest,
    request: Request,
    current_user: User = Depends(require_permission("users:manage")),
    db: Session = Depends(get_db)
):
    """
    Administrator password reset for a user account.
    Sets must_change_password flag to true.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found."
        )

    if target_user.is_super_admin and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Administrators can reset the Super Admin password."
        )

    target_user.hashed_password = hash_password(payload.new_password)
    target_user.must_change_password = True
    target_user.updated_at = datetime.utcnow()

    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
            user_id=current_user.id,
            username=current_user.username,
            action="ADMIN_PASSWORD_RESET",
            resource="users",
            resource_id=target_user.id,
            details={"target_username": target_user.username},
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    db.commit()
    fast_cache.invalidate_prefix("users")
    return {"message": f"Password for {target_user.username} has been reset successfully."}


@router.delete("/{user_id}")
def delete_user(
    user_id: str,
    request: Request,
    current_user: User = Depends(require_permission("users:delete")),
    db: Session = Depends(get_db)
):
    """
    Delete a user account.
    Super Admin accounts can never be deleted.
    Users cannot delete their own accounts.
    """
    target_user = db.query(User).filter(User.id == user_id).first()
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found."
        )

    # 1. Prevent self-deletion
    if target_user.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own account."
        )

    # 2. Super Admin deletion rules
    if target_user.is_super_admin or target_user.role == "super_admin":
        if not current_user.is_super_admin:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Super Administrators are authorized to delete a Super Admin account."
            )

        # Ensure at least one other active Super Admin remains in the clinic
        remaining_super_admins = db.query(User).filter(
            User.is_super_admin == True,
            User.is_active == True,
            User.id != target_user.id
        ).count()
        if remaining_super_admins == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot delete this Super Administrator account because it is the only remaining active Super Admin in the system. Create another active Super Admin first."
            )

    # 3. Clinic Admin deletion rules
    if not current_user.is_super_admin and target_user.role == "clinic_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Super Administrators can delete Clinic Administrator accounts."
        )

    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}_{uuid.uuid4().hex[:6]}",
            user_id=current_user.id,
            username=current_user.username,
            action="USER_DELETE",
            resource="users",
            resource_id=target_user.id,
            details={"deleted_username": target_user.username, "role": target_user.role},
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
    except Exception:
        pass

    # Clean up foreign references before deleting user to avoid integrity errors
    db.query(UserRole).filter(UserRole.user_id == target_user.id).delete()
    db.query(User).filter(User.created_by_id == target_user.id).update({User.created_by_id: None})
    db.query(AuditLog).filter(AuditLog.user_id == target_user.id).update({AuditLog.user_id: None})

    db.delete(target_user)
    db.commit()
    invalidate_deps_cache()
    fast_cache.invalidate_prefix("users")
    return {"message": "User deleted successfully."}

