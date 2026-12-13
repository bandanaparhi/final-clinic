from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session, defer, make_transient_to_detached
from typing import Generator, List, Union, Optional
import threading
import time

from app.core.config import settings
from app.core.security import decode_token
from app.db.session import get_db
from app.models.auth import User, Role, Permission, RolePermission, UserRole

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login",
    auto_error=False
)

_perms_cache = {}
_all_perms_cache = None
CACHE_TTL_SECONDS = 60.0

def invalidate_deps_cache():
    global _perms_cache, _all_perms_cache
    _perms_cache.clear()
    _all_perms_cache = None


# The signed-in user, looked up once and reused for a short time instead of costing a
# database round trip on every request. Cleared after every successful write (see
# SyncOnWriteMiddleware in app/main.py), so a deactivated account, a new role or a
# changed password takes effect on the next request; changes made outside the API
# (SQL console, scripts) take effect within USER_CACHE_TTL_SECONDS.
USER_CACHE_TTL_SECONDS = 30.0
_user_cache = {}
_user_cache_lock = threading.Lock()


def invalidate_user_cache() -> None:
    with _user_cache_lock:
        _user_cache.clear()


def _load_user(db: Session, user_id: str) -> Optional[User]:
    now = time.monotonic()
    with _user_cache_lock:
        entry = _user_cache.get(user_id)
    if entry and now - entry[0] < USER_CACHE_TTL_SECONDS:
        # Attach a copy to this request's session without querying. It behaves like a
        # freshly loaded user: changes to it are saved on commit, and the deferred photo
        # still loads on first access.
        return db.merge(entry[1], load=False)

    # The photo (base64, up to ~0.5 MB) is loaded only if a response actually reads it.
    user = db.query(User).options(defer(User.profile_photo)).filter(User.id == user_id).first()
    if user is not None:
        snapshot = User()
        for column in User.__table__.columns:
            if column.key != "profile_photo":
                setattr(snapshot, column.key, getattr(user, column.key))
        # Mark the snapshot as an unchanged copy of the stored row, so merge(load=False) accepts it.
        make_transient_to_detached(snapshot)
        with _user_cache_lock:
            _user_cache[user_id] = (now, snapshot)
    return user


def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
) -> User:
    """Validate access token and return current active user from database."""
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

    user = _load_user(db, user_id)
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

    return user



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


def require_permission(permission_codes: Union[str, List[str]]):
    """Enforce specific granular permission(s) on an endpoint. If a list is passed, having ANY code grants access."""
    codes = [permission_codes] if isinstance(permission_codes, str) else permission_codes

    def dependency(
        current_user: User = Depends(get_current_user),
        db: Session = Depends(get_db)
    ) -> User:
        if current_user.is_super_admin:
            return current_user

        perms = get_user_permissions(current_user, db)

        for code in codes:
            module = code.split(":")[0] if ":" in code else ""
            if (
                code in perms
                or "*:*" in perms
                or (module and f"{module}:manage" in perms)
                or (module and f"{module}:*" in perms)
            ):
                return current_user

        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Missing required permission: '{' or '.join(codes)}'"
        )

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


# Roles that may see medicine purchase costs and profit. The same group may open the
# pharmacy and financial reports (enforce_rbac in reports.py); everyone else gets the
# sales figures without cost or profit. The sale screen mirrors it (EstimatedProfit.jsx).
COST_VIEW_ROLES = ("super_admin", "clinic_admin", "pharmacist", "billing_staff")


def can_view_medicine_costs(user: Optional[User]) -> bool:
    if user is None:
        return False
    return bool(user.is_super_admin) or (user.role or "").lower() in COST_VIEW_ROLES


def require_super_admin(current_user: User = Depends(get_current_user)) -> User:
    """Enforce Super Admin access strictly."""
    if not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super Administrator privileges required."
        )
    return current_user
