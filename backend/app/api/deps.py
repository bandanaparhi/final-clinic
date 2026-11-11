from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from typing import Generator, List, Union, Optional
import time

from app.core.config import settings
from app.core.security import decode_token
from app.db.session import get_db
from app.models.auth import User, Role, Permission, RolePermission, UserRole

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False
)

_user_cache = {}
_perms_cache = {}
_all_perms_cache = None
CACHE_TTL_SECONDS = 60.0

def invalidate_deps_cache():
    global _perms_cache, _all_perms_cache, _user_cache
    _perms_cache.clear()
    _all_perms_cache = None
    _user_cache.clear()


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """Validate access token and return current active user with in-memory caching."""
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user_id: str = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Malformed token credentials.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    now = time.time()
    if user_id in _user_cache:
        cached_time, cached_user = _user_cache[user_id]
        if now - cached_time < CACHE_TTL_SECONDS:
            if not cached_user.is_active:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Account has been deactivated. Please contact an administrator.",
                )
            return cached_user

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User associated with this token no longer exists.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account has been deactivated. Please contact an administrator.",
        )

    _user_cache[user_id] = (now, user)
    return user


import time

# In-memory permissions cache to avoid roundtrip network latency on every request
_perms_cache = {}
_all_perms_cache = None
CACHE_TTL_SECONDS = 60.0

def invalidate_deps_cache():
    global _perms_cache, _all_perms_cache
    _perms_cache.clear()
    _all_perms_cache = None


def get_user_permissions(user: User, db: Session) -> List[str]:
    """Retrieve all permission codes for a user with in-memory caching."""
    global _all_perms_cache, _perms_cache
    now = time.time()

    if user.is_super_admin:
        if _all_perms_cache and (now - _all_perms_cache[0] < CACHE_TTL_SECONDS):
            return list(_all_perms_cache[1])
        all_perms = db.query(Permission.code).all()
        result = [p[0] for p in all_perms] + ["*:*"]
        _all_perms_cache = (now, result)
        return result

    cache_key = f"{user.id}:{user.role}"
    if cache_key in _perms_cache:
        timestamp, cached_perms = _perms_cache[cache_key]
        if now - timestamp < CACHE_TTL_SECONDS:
            return list(cached_perms)

    # Retrieve permissions through assigned roles
    role_ids = db.query(UserRole.role_id).filter(UserRole.user_id == user.id).all()
    role_id_list = [r[0] for r in role_ids]

    if not role_id_list and user.role:
        # Fallback to user's primary role
        primary_role = db.query(Role).filter(Role.slug == user.role).first()
        if primary_role:
            role_id_list.append(primary_role.id)

    if not role_id_list:
        _perms_cache[cache_key] = (now, [])
        return []

    perms = (
        db.query(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .filter(RolePermission.role_id.in_(role_id_list))
        .distinct()
        .all()
    )
    result = [p[0] for p in perms]
    _perms_cache[cache_key] = (now, result)
    return result


def require_permission(permission_code: str):
    """Enforce specific granular permission on an endpoint."""
    def dependency(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
    ) -> User:
        if current_user.is_super_admin:
            return current_user

        perms = get_user_permissions(current_user, db)
        module = permission_code.split(":")[0] if ":" in permission_code else ""
        
        has_perm = (
            permission_code in perms
            or "*:*" in perms
            or (module and f"{module}:manage" in perms)
            or (module and f"{module}:*" in perms)
        )
        
        if not has_perm:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Missing permission: '{permission_code}'"
            )
        return current_user

    return dependency


def require_role(roles: Union[str, List[str]]):
    """Enforce specific role(s) on an endpoint."""
    allowed_roles = [roles] if isinstance(roles, str) else roles

    def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.is_super_admin:
            return current_user

        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(allowed_roles)}"
            )
        return current_user

    return dependency


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    """Enforce Super Admin access strictly."""
    if not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Administrator privileges required."
        )
    return current_user
