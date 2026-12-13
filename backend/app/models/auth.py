from sqlalchemy import Column, String, Boolean, DateTime, ForeignKey, UniqueConstraint, JSON, Text
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.base import Base


class Role(Base):
    __tablename__ = "roles"

    id = Column(String, primary_key=True)  # e.g., 'role_super_admin', 'role_doctor'
    name = Column(String, unique=True, nullable=False)  # 'Super Admin', 'Doctor'
    slug = Column(String, unique=True, index=True, nullable=False)  # 'super_admin', 'doctor'
    description = Column(String, nullable=True)
    is_system = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=func.now())

    role_permissions = relationship("RolePermission", back_populates="role", cascade="all, delete-orphan")
    user_roles = relationship("UserRole", back_populates="role", cascade="all, delete-orphan")


class Permission(Base):
    __tablename__ = "permissions"

    id = Column(String, primary_key=True)  # e.g., 'perm_appointments_view'
    module = Column(String, index=True, nullable=False)  # 'appointments', 'billing'
    action = Column(String, nullable=False)  # 'view', 'create', 'edit', 'delete', 'manage'
    code = Column(String, unique=True, index=True, nullable=False)  # 'appointments:view'
    description = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=func.now())

    role_permissions = relationship("RolePermission", back_populates="permission", cascade="all, delete-orphan")


class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (UniqueConstraint("role_id", "permission_id", name="uq_role_permission"),)

    id = Column(String, primary_key=True)
    role_id = Column(String, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False)
    permission_id = Column(String, ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False, index=True)

    role = relationship("Role", back_populates="role_permissions")
    permission = relationship("Permission", back_populates="role_permissions")


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True)  # e.g. 'usr_1001'
    username = Column(String, unique=True, index=True, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    phone = Column(String, nullable=True)
    role = Column(String, nullable=False, default="receptionist")  # primary role slug
    doctor_id = Column(String, ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True, index=True)
    is_active = Column(Boolean, default=True, nullable=False)
    is_super_admin = Column(Boolean, default=False, nullable=False)
    must_change_password = Column(Boolean, default=False, nullable=False)
    created_by_id = Column(String, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    profile_photo = Column(Text, nullable=True)
    gender = Column(String(30), nullable=True)
    dob = Column(String(30), nullable=True)
    address = Column(Text, nullable=True)
    emergency_contact = Column(String(50), nullable=True)
    department = Column(String(150), nullable=True)
    qualifications = Column(Text, nullable=True)
    experience = Column(String(50), nullable=True)
    bio = Column(Text, nullable=True)
    languages = Column(String(200), nullable=True)
    created_at = Column(DateTime(timezone=True), default=func.now())
    updated_at = Column(DateTime(timezone=True), default=func.now(), onupdate=func.now())
    last_login_at = Column(DateTime(timezone=True), nullable=True)

    user_roles = relationship("UserRole", back_populates="user", cascade="all, delete-orphan")
    audit_logs = relationship("AuditLog", back_populates="user", foreign_keys="AuditLog.user_id")


class UserRole(Base):
    __tablename__ = "user_roles"
    __table_args__ = (UniqueConstraint("user_id", "role_id", name="uq_user_role"),)

    id = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    role_id = Column(String, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False, index=True)

    user = relationship("User", back_populates="user_roles")
    role = relationship("Role", back_populates="user_roles")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    username = Column(String, nullable=True)
    action = Column(String, index=True, nullable=False)  # 'USER_LOGIN', 'USER_CREATE', 'PASSWORD_RESET', etc.
    resource = Column(String, index=True, nullable=False)  # 'users', 'auth', 'billing', etc.
    resource_id = Column(String, nullable=True)
    details = Column(JSON, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=func.now(), index=True)

    user = relationship("User", back_populates="audit_logs", foreign_keys=[user_id])

