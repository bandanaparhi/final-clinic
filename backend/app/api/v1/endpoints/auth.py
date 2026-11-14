from fastapi import APIRouter, Depends, HTTPException, status, Request
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List, Dict, Any

from app.db.session import get_db
from app.core.config import settings
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    create_refresh_token,
    decode_token,
)
from app.models.auth import User, Role, Permission, AuditLog, UserRole
from app.schemas.auth import (
    LoginRequest,
    RefreshTokenRequest,
    ChangePasswordRequest,
    TokenResponse,
    UserResponse,
)
from app.api.deps import get_current_user, get_user_permissions

router = APIRouter()


def format_user_response(user: User, db: Session) -> UserResponse:
    """Format user model into UserResponse with permissions."""
    role_obj = db.query(Role).filter(Role.slug == user.role).first()
    perms = get_user_permissions(user, db)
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
        profile_photo=user.profile_photo,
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


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """
    Authenticate user via username or email and password.
    Returns access and refresh JWT tokens along with user permissions.
    """
    identifier = payload.username.strip().lower()

    # Search by username or email (case-insensitive)
    user = (
        db.query(User)
        .filter(
            (User.username.ilike(identifier)) | (User.email.ilike(identifier))
        )
        .first()
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact an administrator.",
        )

    # Update last login timestamp
    user.last_login_at = datetime.utcnow()
    db.commit()

    # Log audit entry
    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}",
            user_id=user.id,
            username=user.username,
            action="USER_LOGIN",
            resource="auth",
            resource_id=user.id,
            details={"method": "password", "role": user.role},
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
        db.commit()
    except Exception:
        db.rollback()

    # Create tokens
    token_data = {
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "is_super_admin": user.is_super_admin,
    }
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    user_resp = format_user_response(user, db)

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        token_type="bearer",
        user=user_resp,
    )


@router.post("/refresh", response_model=Dict[str, str])
def refresh_token(payload: RefreshTokenRequest, db: Session = Depends(get_db)):
    """Exchange a valid refresh token for a fresh access token."""
    decoded = decode_token(payload.refresh_token)
    if not decoded or decoded.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token. Please log in again.",
        )

    user_id = decoded.get("sub")
    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User is inactive or no longer exists.",
        )

    token_data = {
        "sub": user.id,
        "username": user.username,
        "role": user.role,
        "is_super_admin": user.is_super_admin,
    }
    new_access_token = create_access_token(token_data)
    return {
        "access_token": new_access_token,
        "token_type": "bearer"
    }


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve currently authenticated user profile and permissions."""
    return format_user_response(current_user, db)


@router.post("/logout")
def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Log out current user and record audit event."""
    try:
        ip = request.client.host if request.client else "unknown"
        audit = AuditLog(
            id=f"aud_{int(datetime.utcnow().timestamp() * 1000)}",
            user_id=current_user.id,
            username=current_user.username,
            action="USER_LOGOUT",
            resource="auth",
            resource_id=current_user.id,
            ip_address=ip,
            created_at=datetime.utcnow(),
        )
        db.add(audit)
        db.commit()
    except Exception:
        db.rollback()

    return {"message": "Logged out successfully."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Change current user's password."""
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password verification failed.",
        )

    current_user.hashed_password = hash_password(payload.new_password)
    current_user.must_change_password = False
    current_user.updated_at = datetime.utcnow()
    db.commit()

    return {"message": "Password updated successfully."}


@router.post("/setup-super-admin", response_model=UserResponse)
def setup_super_admin(payload: Dict[str, Any], db: Session = Depends(get_db)):
    """
    Secure one-time setup for the initial Super Admin account.
    Permanently locks once exactly one Super Admin exists.
    """
    existing_super = db.query(User).filter(User.is_super_admin == True).first()
    if existing_super:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Super Administrator is already initialized. Public setup is permanently locked.",
        )

    username = payload.get("username", settings.INITIAL_SUPER_ADMIN_USERNAME).strip().lower()
    email = payload.get("email", settings.INITIAL_SUPER_ADMIN_EMAIL).strip().lower()
    password = payload.get("password", settings.INITIAL_SUPER_ADMIN_PASSWORD)
    full_name = payload.get("full_name", settings.INITIAL_SUPER_ADMIN_NAME)

    if not username or not email or not password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username, email, and password are required.",
        )

    # Ensure Super Admin role exists
    super_role = db.query(Role).filter(Role.slug == "super_admin").first()
    if not super_role:
        super_role = Role(
            id="role_super_admin",
            name="Super Admin",
            slug="super_admin",
            description="Complete system ownership and security privileges",
            is_system=True,
        )
        db.add(super_role)
        db.flush()

    super_user = User(
        id=f"usr_super_{int(datetime.utcnow().timestamp())}",
        username=username,
        email=email,
        hashed_password=hash_password(password),
        full_name=full_name,
        role="super_admin",
        is_active=True,
        is_super_admin=True,
        must_change_password=False,
        created_at=datetime.utcnow(),
    )
    db.add(super_user)
    db.flush()

    # Attach role
    user_role = UserRole(
        id=f"ur_{super_user.id}_{super_role.id}",
        user_id=super_user.id,
        role_id=super_role.id,
    )
    db.add(user_role)
    db.commit()

    return format_user_response(super_user, db)

