from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional, List, Dict, Any
from datetime import datetime


class LoginRequest(BaseModel):
    username: str = Field(..., description="Username or email address")
    password: str = Field(..., min_length=6, description="User password")


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6)


class AdminResetPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=6)


class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: str = Field(..., min_length=5, max_length=100)
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2, max_length=100)
    phone: Optional[str] = None
    role: str = Field(..., description="Role slug e.g. super_admin, clinic_admin, receptionist, doctor, pharmacist, billing_staff")
    doctor_id: Optional[str] = None
    is_active: bool = True

    @field_validator("email", mode="before")
    def clean_email(cls, v):
        if isinstance(v, str):
            v = v.strip().lower()
            if "@" not in v or "." not in v:
                raise ValueError("Please provide a valid email address (e.g. name@clinic.com)")
        return v

    @field_validator("username", mode="before")
    def clean_username(cls, v):
        if isinstance(v, str):
            v = v.strip().lower()
        return v

    @field_validator("full_name", mode="before")
    def clean_full_name(cls, v):
        if isinstance(v, str):
            v = v.strip()
        return v

    @field_validator("phone", "doctor_id", mode="before")
    def empty_str_to_none(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v


class UserUpdate(BaseModel):
    email: Optional[str] = None
    full_name: Optional[str] = None
    phone: Optional[str] = None
    role: Optional[str] = None
    doctor_id: Optional[str] = None
    is_active: Optional[bool] = None
    is_super_admin: Optional[bool] = None
    profile_photo: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    department: Optional[str] = None
    qualifications: Optional[str] = None
    experience: Optional[str] = None
    bio: Optional[str] = None
    languages: Optional[str] = None

    @field_validator("email", mode="before")
    def clean_email(cls, v):
        if isinstance(v, str):
            v = v.strip().lower()
            if v and ("@" not in v or "." not in v):
                raise ValueError("Please provide a valid email address")
        return v or None

    @field_validator("phone", "doctor_id", mode="before")
    def empty_str_to_none(cls, v):
        if isinstance(v, str) and not v.strip():
            return None
        return v


class UserResponse(BaseModel):
    id: str
    username: str
    email: str
    full_name: str
    phone: Optional[str] = None
    role: str
    role_name: Optional[str] = None
    doctor_id: Optional[str] = None
    is_active: bool
    is_super_admin: bool
    must_change_password: bool
    created_by_id: Optional[str] = None
    created_at: Optional[datetime] = None
    last_login_at: Optional[datetime] = None
    permissions: List[str] = []
    profile_photo: Optional[str] = None
    gender: Optional[str] = None
    dob: Optional[str] = None
    address: Optional[str] = None
    emergency_contact: Optional[str] = None
    department: Optional[str] = None
    qualifications: Optional[str] = None
    experience: Optional[str] = None
    bio: Optional[str] = None
    languages: Optional[str] = None

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


class PermissionResponse(BaseModel):
    id: str
    module: str
    action: str
    code: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class RoleResponse(BaseModel):
    id: str
    name: str
    slug: str
    description: Optional[str] = None
    is_system: bool
    permissions: List[str] = []

    class Config:
        from_attributes = True


class AuditLogResponse(BaseModel):
    id: str
    user_id: Optional[str] = None
    username: Optional[str] = None
    user_role: Optional[str] = None
    user_full_name: Optional[str] = None
    action: str
    resource: str
    resource_id: Optional[str] = None
    target_name: Optional[str] = None
    details: Optional[Dict[str, Any]] = None
    ip_address: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

