'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import {
  Users,
  UserPlus,
  Shield,
  KeyRound,
  Edit,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Clock,
  Building2,
  Stethoscope,
  Pill,
  CreditCard,
  UserCheck,
  History,
  Lock,
  RefreshCw,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  getUsersList,
  createUserAccount,
  updateUserAccount,
  deleteUserAccount,
  adminResetPassword,
  getAvailableRoles,
  getAuditLogs,
  getDoctors,
  getCachedData,
} from '@/services/api';

export default function UserManagementPage() {
  const { user: currentUser, hasPermission } = useApp();

  const [users, setUsers] = useState(() => (typeof window !== 'undefined' ? getCachedData('users:{}') : null) || []);
  const [roles, setRoles] = useState(() => (typeof window !== 'undefined' ? getCachedData('roles:list') : null) || []);
  const [doctorsList, setDoctorsList] = useState(() => (typeof window !== 'undefined' ? getCachedData('doctors:list') : null) || []);
  const [auditLogs, setAuditLogs] = useState([]);
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'audit_logs'

  const [isLoading, setIsLoading] = useState(() => (typeof window !== 'undefined' ? !getCachedData('users:{}') : true));
  const [search, setSearch] = useState('');
  const [selectedRole, setSelectedRole] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [notification, setNotification] = useState(null);
  const hasHandledQueryRef = useRef(false);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isResetPasswordModalOpen, setIsResetPasswordModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Auto-fetch & Doctor previews
  const [selectedDoctorPreview, setSelectedDoctorPreview] = useState(null);
  const [editDoctorPreview, setEditDoctorPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  // Create Form State
  const [createForm, setCreateForm] = useState({
    username: '',
    email: '',
    full_name: '',
    phone: '',
    password: '',
    role: 'doctor',
    doctor_id: '',
  });
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);

  // Edit Form State
  const [editForm, setEditForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    role: '',
    doctor_id: '',
    is_active: true,
  });
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // Reset Password State
  const [newPassword, setNewPassword] = useState('');
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);

  const isSuperAdmin = currentUser?.is_super_admin || currentUser?.role === 'super_admin';
  const isClinicAdmin = currentUser?.role === 'clinic_admin';

  const notify = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const openCreateModal = () => {
    setCreateForm({
      username: '',
      email: '',
      full_name: '',
      phone: '',
      password: '',
      role: 'doctor',
      doctor_id: '',
    });
    setSelectedDoctorPreview(null);
    setShowPassword(false);
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleRoleChange = (newRole) => {
    setCreateForm((prev) => {
      const next = { ...prev, role: newRole };
      if (newRole !== 'doctor') {
        next.doctor_id = '';
      }
      return next;
    });
    if (newRole !== 'doctor') {
      setSelectedDoctorPreview(null);
    }
  };

  const handleDoctorSelect = (docId) => {
    if (!docId) {
      setCreateForm((prev) => ({
        ...prev,
        doctor_id: '',
      }));
      setSelectedDoctorPreview(null);
      return;
    }

    const doc = doctorsList.find((d) => d.id === docId);
    if (!doc) return;

    setSelectedDoctorPreview(doc);

    // Auto-generate clean username
    let autoUsername = '';
    if (doc.email && doc.email.includes('@')) {
      autoUsername = doc.email.split('@')[0].toLowerCase().trim();
    } else {
      autoUsername = (doc.name || '')
        .toLowerCase()
        .replace('dr. ', '')
        .replace('dr.', '')
        .trim()
        .replace(/[^a-z0-9]/g, '.');
    }

    setCreateForm((prev) => ({
      ...prev,
      doctor_id: doc.id,
      full_name: doc.name || '',
      email: doc.email || (autoUsername ? `${autoUsername}@clinic.com` : ''),
      phone: doc.phone || '',
      username: autoUsername || prev.username,
    }));
  };

  const handleEditDoctorSelect = (docId) => {
    if (!docId) {
      setEditForm((prev) => ({ ...prev, doctor_id: '' }));
      setEditDoctorPreview(null);
      return;
    }
    const doc = doctorsList.find((d) => d.id === docId);
    if (!doc) return;
    setEditDoctorPreview(doc);
    setEditForm((prev) => ({
      ...prev,
      doctor_id: doc.id,
      full_name: doc.name || prev.full_name,
      email: doc.email || prev.email,
      phone: doc.phone || prev.phone,
    }));
  };

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (selectedRole !== 'all') params.role = selectedRole;
      if (selectedStatus !== 'all') params.is_active = selectedStatus === 'active';

      const data = await getUsersList(params);
      setUsers(data);
    } catch (err) {
      notify(err.message || 'Failed to load users list.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [search, selectedRole, selectedStatus]);

  const fetchRoles = useCallback(async () => {
    try {
      const [rolesData, docsData] = await Promise.all([
        getAvailableRoles(),
        getDoctors().catch(() => []),
      ]);
      setRoles(rolesData);
      if (docsData) setDoctorsList(docsData);
    } catch (err) {
      console.error('Failed to load roles or doctors:', err);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    try {
      const data = await getAuditLogs({ limit: 50 });
      setAuditLogs(data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
    fetchRoles();
    if (!hasHandledQueryRef.current && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('create') === 'true' || params.get('new') === 'true') {
        hasHandledQueryRef.current = true;
        window.history.replaceState({}, '', window.location.pathname);
        openCreateModal();
      }
    }
  }, [fetchUsers, fetchRoles]);

  useEffect(() => {
    if (activeTab === 'audit_logs') {
      fetchAuditLogs();
    }
  }, [activeTab, fetchAuditLogs]);

  // Allowed roles for creation based on current admin tier.
  // When a super admin is creating a user, the user roles are strictly:
  // 1. Super admin
  // 2. Receptionist
  // 3. Doctor
  // 4. Pharmacist
  const allowedRolesToAssign = useMemo(() => {
    const targetOrder = isSuperAdmin
      ? ['super_admin', 'receptionist', 'doctor', 'pharmacist']
      : ['receptionist', 'doctor', 'pharmacist'];

    const roleDefinitions = {
      super_admin: {
        id: 'role_super_admin',
        slug: 'super_admin',
        name: 'Super Admin',
        description: 'Complete system ownership and security privileges across all branches and modules.',
      },
      receptionist: {
        id: 'role_receptionist',
        slug: 'receptionist',
        name: 'Receptionist',
        description: 'Front desk patient registration, daily queue tokens, and appointment scheduling.',
      },
      doctor: {
        id: 'role_doctor',
        slug: 'doctor',
        name: 'Doctor',
        description: 'Clinician outpatient consultations, prescriptions, and EMR medical records.',
      },
      pharmacist: {
        id: 'role_pharmacist',
        slug: 'pharmacist',
        name: 'Pharmacist',
        description: 'Pharmacy inventory, FEFO batch tracking, and POS dispensing.',
      },
    };

    return targetOrder
      .map((slug) => {
        const fromDb = roles.find((r) => r.slug === slug);
        return fromDb || roleDefinitions[slug];
      })
      .filter(Boolean);
  }, [roles, isSuperAdmin]);

  // Roles available in Edit User modal (preserves existing assigned role if legacy)
  const editRolesList = useMemo(() => {
    const list = [...allowedRolesToAssign];
    if (selectedUser?.role && !list.some((r) => r.slug === selectedUser.role)) {
      const existing = roles.find((r) => r.slug === selectedUser.role) || {
        id: `role_${selectedUser.role}`,
        slug: selectedUser.role,
        name: selectedUser.role_name || selectedUser.role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        description: 'Existing assigned role',
      };
      list.push(existing);
    }
    return list;
  }, [allowedRolesToAssign, selectedUser, roles]);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setIsSubmittingCreate(true);
    try {
      if (!createForm.role) {
        notify('Please select a role to assign.', 'error');
        setIsSubmittingCreate(false);
        return;
      }
      if (!allowedRolesToAssign.some((r) => r.slug === createForm.role)) {
        notify('Selected role is not authorized. Permitted roles are: 1. Super admin, 2. Receptionist, 3. Doctor, 4. Pharmacist.', 'error');
        setIsSubmittingCreate(false);
        return;
      }

      const username = (createForm.username || '').trim().toLowerCase();
      const email = (createForm.email || '').trim().toLowerCase();
      const fullName = (createForm.full_name || '').trim();
      const password = createForm.password || '';

      if (username.length < 3) {
        notify('Username must be at least 3 characters long.', 'error');
        setIsSubmittingCreate(false);
        return;
      }
      if (fullName.length < 2) {
        notify('Full Name must be at least 2 characters long.', 'error');
        setIsSubmittingCreate(false);
        return;
      }
      if (password.length < 6) {
        notify('Password must be at least 6 characters long.', 'error');
        setIsSubmittingCreate(false);
        return;
      }
      if (!email.includes('@') || !email.includes('.')) {
        notify('Please enter a valid email address (e.g. admin@clinic.com).', 'error');
        setIsSubmittingCreate(false);
        return;
      }

      const payload = {
        username: username,
        email: email,
        full_name: fullName,
        password: password,
        phone: (createForm.phone || '').trim() || null,
        role: createForm.role,
        doctor_id: createForm.role === 'doctor' ? (createForm.doctor_id || '').trim() || null : null,
        is_active: true,
      };

      const createdUser = await createUserAccount(payload);

      // Close modal immediately and clean URL query
      closeCreateModal();

      // Reset filters so the new user is visible immediately in the list
      setSelectedRole('all');
      setSelectedStatus('all');
      setSearch('');

      // Optimistically insert new user at top of table so it shows with zero delay
      if (createdUser && createdUser.id) {
        setUsers((prev) => [createdUser, ...prev.filter((u) => u.id !== createdUser.id)]);
      }

      notify(`User account '${username}' created successfully.`);

      setCreateForm({
        username: '',
        email: '',
        full_name: '',
        phone: '',
        password: '',
        role: allowedRolesToAssign[0]?.slug || 'doctor',
        doctor_id: '',
      });
      setSelectedDoctorPreview(null);

      // Refresh full list from backend to ensure complete synchronization
      try {
        const freshUsers = await getUsersList();
        if (Array.isArray(freshUsers)) {
          setUsers(freshUsers);
        }
      } catch (refreshErr) {
        console.warn('Background user reload error:', refreshErr);
      }
    } catch (err) {
      notify(err.message || 'Failed to create user.', 'error');
    } finally {
      setIsSubmittingCreate(false);
    }
  };

  const handleOpenEdit = (u) => {
    setSelectedUser(u);
    setEditForm({
      full_name: u.full_name || '',
      email: u.email || '',
      phone: u.phone || '',
      role: u.role || '',
      doctor_id: u.doctor_id || '',
      is_active: u.is_active,
    });
    if (u.doctor_id) {
      const doc = doctorsList.find((d) => d.id === u.doctor_id);
      setEditDoctorPreview(doc || null);
    } else {
      setEditDoctorPreview(null);
    }
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setIsSubmittingEdit(true);
    try {
      const payload = {
        full_name: (editForm.full_name || '').trim(),
        email: (editForm.email || '').trim().toLowerCase(),
        phone: (editForm.phone || '').trim() || null,
        role: editForm.role || selectedUser.role,
        doctor_id: editForm.role === 'doctor' ? (editForm.doctor_id || '').trim() || null : null,
        is_active: editForm.is_active,
      };
      await updateUserAccount(selectedUser.id, payload);
      notify(`User '${selectedUser.username}' updated successfully.`);
      setIsEditModalOpen(false);
      fetchUsers();
    } catch (err) {
      notify(err.message || 'Failed to update user.', 'error');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleToggleActive = async (u) => {
    if (u.id === currentUser?.id) {
      notify('You cannot deactivate your own account.', 'error');
      return;
    }
    const isTargetSuperAdmin = u.is_super_admin || u.role === 'super_admin';
    if (isTargetSuperAdmin && !isSuperAdmin) {
      notify('Only Super Administrators can modify a Super Admin account.', 'error');
      return;
    }
    if (isTargetSuperAdmin && u.is_active) {
      const otherActiveSuperAdmins = users.filter(
        (item) => (item.is_super_admin || item.role === 'super_admin') && item.is_active && item.id !== u.id
      );
      if (otherActiveSuperAdmins.length === 0) {
        notify('Cannot deactivate the only remaining active Super Administrator account.', 'error');
        return;
      }
    }

    try {
      await updateUserAccount(u.id, { is_active: !u.is_active });
      notify(`User '${u.username}' ${!u.is_active ? 'activated' : 'deactivated'}.`);
      setUsers((prev) =>
        prev.map((item) => (item.id === u.id ? { ...item, is_active: !u.is_active } : item))
      );
      fetchUsers();
    } catch (err) {
      notify(err.message || 'Status change failed.', 'error');
    }
  };

  const handleOpenResetPassword = (u) => {
    setSelectedUser(u);
    setNewPassword('');
    setIsResetPasswordModalOpen(true);
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedUser || !newPassword) return;
    setIsSubmittingReset(true);
    try {
      await adminResetPassword(selectedUser.id, newPassword);
      notify(`Password reset successfully for '${selectedUser.username}'.`);
      setIsResetPasswordModalOpen(false);
    } catch (err) {
      notify(err.message || 'Failed to reset password.', 'error');
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (u.id === currentUser?.id) {
      notify('You cannot delete your own account.', 'error');
      return;
    }
    const isTargetSuperAdmin = u.is_super_admin || u.role === 'super_admin';
    if (isTargetSuperAdmin && !isSuperAdmin) {
      notify('Only Super Administrators can delete a Super Admin account.', 'error');
      return;
    }
    if (isTargetSuperAdmin) {
      const otherActiveSuperAdmins = users.filter(
        (item) => (item.is_super_admin || item.role === 'super_admin') && item.is_active && item.id !== u.id
      );
      if (otherActiveSuperAdmins.length === 0) {
        notify(
          'Cannot delete the only remaining active Super Administrator account. Create another active Super Admin first.',
          'error'
        );
        return;
      }
    }
    if (!confirm(`Are you sure you want to permanently delete user account '${u.username}'?`)) {
      return;
    }

    try {
      await deleteUserAccount(u.id);
      notify(`User '${u.username}' removed successfully.`);
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      fetchUsers();
    } catch (err) {
      notify(err.message || 'Failed to delete user.', 'error');
    }
  };

  const getRoleStyle = (slug) => {
    switch (slug) {
      case 'super_admin':
        return { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', icon: Shield };
      case 'clinic_admin':
        return { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200', icon: Building2 };
      case 'doctor':
        return { bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200', icon: Stethoscope };
      case 'receptionist':
        return { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', icon: UserCheck };
      case 'pharmacist':
        return { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', icon: Pill };
      case 'billing_staff':
        return { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', icon: CreditCard };
      default:
        return { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', icon: Users };
    }
  };

  // Summary counts
  const totalCount = users.length;
  const activeCount = users.filter((u) => u.is_active).length;
  const adminCount = users.filter((u) => u.role === 'super_admin' || u.role === 'clinic_admin').length;
  const clinicalStaffCount = users.filter((u) => u.role === 'doctor').length;
  const supportStaffCount = users.filter(
    (u) => u.role === 'receptionist' || u.role === 'pharmacist' || u.role === 'billing_staff'
  ).length;

  return (
    <DashboardLayout
      title="User Management & RBAC"
      subtitle="Manage clinic staff, assign granular roles and monitor security audit logs."
    >
      <div className="space-y-4">
        {/* Page Action Banner */}
        <div className="bg-white rounded-xl border border-slate-300 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 bg-indigo-50 text-indigo-700 border-indigo-200">
              <Shield className="w-6 h-6 stroke-[2.2]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-black leading-tight">
                  User Accounts &amp; Access Control
                </h2>
                <span className="text-xs font-black px-2 py-0.5 rounded border capitalize bg-indigo-100 text-indigo-950 border-indigo-300">
                  {totalCount} Total Accounts
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                Manage clinic staff accounts, assign granular role permissions and monitor audit activity.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            {hasPermission('users:create') && (
              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center gap-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black shadow-sm transition-all cursor-pointer"
              >
                <UserPlus className="w-4 h-4 stroke-[2.5]" />
                <span>Create New User</span>
              </button>
            )}
          </div>
        </div>

        {/* Toast Alert */}
        {notification && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center justify-between shadow-xs border animate-in fade-in duration-200 ${
              notification.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span className="font-medium">{notification.message}</span>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm">
            <span className="text-xs font-bold text-slate-800 block uppercase tracking-wider">
              Total Users
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-black">{totalCount}</span>
              <span className="text-xs text-emerald-800 font-extrabold">{activeCount} active</span>
            </div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm">
            <span className="text-xs font-bold text-slate-800 block uppercase tracking-wider">
              Administrators
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-indigo-900">{adminCount}</span>
              <span className="text-xs text-slate-800 font-bold">Super &amp; Clinic</span>
            </div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm">
            <span className="text-xs font-bold text-slate-800 block uppercase tracking-wider">
              Doctors / Clinicians
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-teal-900">{clinicalStaffCount}</span>
              <span className="text-xs text-slate-800 font-bold">Consultants</span>
            </div>
          </div>

          <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-slate-300 shadow-sm">
            <span className="text-xs font-bold text-slate-800 block uppercase tracking-wider">
              Operational Staff
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-900">{supportStaffCount}</span>
              <span className="text-xs text-slate-800 font-bold">Reception, Rx, Billing</span>
            </div>
          </div>
        </div>

        {/* Tabs & Search Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-300 p-3.5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-200">
            {/* View Switcher Tabs */}
            <div className="flex items-center gap-1 bg-slate-200 p-1 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-slate-800 hover:text-black'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                  <span>User Accounts ({users.length})</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('audit_logs')}
                className={`px-3 py-1.5 rounded-md text-xs font-extrabold transition-all cursor-pointer ${
                  activeTab === 'audit_logs'
                    ? 'bg-white text-black shadow-sm'
                    : 'text-slate-800 hover:text-black'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <History className="w-4 h-4 text-indigo-700 stroke-[2.5]" />
                  <span>Security Audit Logs</span>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              {activeTab === 'users' && hasPermission('users:create') && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-2xs transition-colors cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>+ Create User</span>
                </button>
              )}

              <button
                type="button"
                onClick={activeTab === 'users' ? fetchUsers : fetchAuditLogs}
                className="p-1.5 text-black hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 stroke-[2.5] ${isLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {activeTab === 'users' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500 stroke-[2.5]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, username or email..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs font-bold text-black border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] text-black bg-white"
              >
                <option value="all">All Roles</option>
                {roles.map((r) => (
                  <option key={r.slug} value={r.slug}>
                    {r.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] text-black bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Deactivated Only</option>
              </select>
            </div>
          )}
        </div>

        {/* User Accounts Table */}
        {activeTab === 'users' ? (
          <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left border-collapse text-xs font-bold text-black">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-black font-black uppercase text-xs tracking-wider">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role &amp; Access Tier</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Last Login</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {isLoading && users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-800 font-bold">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin" />
                          <span>Loading users...</span>
                        </div>
                      </td>
                    </tr>
                  ) : users.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-black font-bold text-sm">
                        <div className="flex flex-col items-center justify-center gap-2.5">
                          <Users className="w-8 h-8 text-slate-400 stroke-[2]" />
                          <p>No user accounts found matching your filters.</p>
                          {hasPermission('users:create') && (
                            <button
                              type="button"
                              onClick={openCreateModal}
                              className="inline-flex items-center gap-2 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-black transition-colors shadow-xs cursor-pointer mt-1"
                            >
                              <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Create New User Account</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => {
                      const roleMeta = getRoleStyle(u.role);
                      const RoleIcon = roleMeta.icon;
                      const isSelf = u.id === currentUser?.id;
                      const isTargetSuperAdmin = u.is_super_admin || u.role === 'super_admin';
                      const otherActiveSuperAdmins = users.filter(
                        (item) => (item.is_super_admin || item.role === 'super_admin') && item.is_active && item.id !== u.id
                      );
                      const isLastSuperAdmin = isTargetSuperAdmin && otherActiveSuperAdmins.length === 0;

                      const canModify =
                        isSuperAdmin ||
                        (isClinicAdmin &&
                          !u.is_super_admin &&
                          u.role !== 'clinic_admin' &&
                          u.role !== 'super_admin');
                      const canDeactivate =
                        canModify && !isSelf && (!isTargetSuperAdmin || (isSuperAdmin && !isLastSuperAdmin));
                      const canDelete =
                        canModify && !isSelf && (!isTargetSuperAdmin || (isSuperAdmin && !isLastSuperAdmin));

                      return (
                        <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                          {/* User info */}
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-200 text-black border border-slate-300 flex items-center justify-center font-black text-xs shrink-0">
                                {(u.full_name || u.username).slice(0, 2).toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <div className="font-black text-black flex items-center gap-1.5 leading-tight text-xs sm:text-sm">
                                  <span>{u.full_name || u.username}</span>
                                  {isSelf && (
                                    <span className="text-xs bg-teal-100 text-teal-950 border border-teal-300 px-1.5 rounded font-black">
                                      You
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-slate-800 font-mono font-bold">
                                  @{u.username}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Role badge */}
                          <td className="py-3 px-4">
                            <div
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-black ${roleMeta.bg} ${roleMeta.text} ${roleMeta.border}`}
                            >
                              <RoleIcon className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>{u.role_name || u.role}</span>
                            </div>
                            {u.doctor_id && (
                              <div className="text-xs text-teal-900 font-bold mt-1 flex items-center gap-1">
                                <Stethoscope className="w-3.5 h-3.5 text-[#087E80] stroke-[2.5]" />
                                <span>
                                  {doctorsList.find((d) => d.id === u.doctor_id)?.name || u.doctor_id}
                                </span>
                              </div>
                            )}
                          </td>

                          {/* Contact */}
                          <td className="py-3 px-4">
                            <div className="text-black font-bold">{u.email || '—'}</div>
                            <div className="text-xs text-slate-800 font-bold">{u.phone || '—'}</div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              disabled={!canDeactivate}
                              onClick={() => handleToggleActive(u)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-black border transition-colors ${
                                u.is_active
                                  ? 'bg-emerald-100 text-emerald-950 border-emerald-300 hover:bg-emerald-200'
                                  : 'bg-rose-100 text-rose-950 border-rose-300 hover:bg-rose-200'
                              } ${!canDeactivate ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                              title={
                                isSelf
                                  ? 'Self-deactivation disabled'
                                  : isLastSuperAdmin
                                  ? 'Cannot deactivate the only remaining active Super Admin'
                                  : !isSuperAdmin && isTargetSuperAdmin
                                  ? 'Only Super Admins can modify Super Admin accounts'
                                  : 'Toggle user active status'
                              }
                            >
                              {u.is_active ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 stroke-[2.5]" />
                                  <span>Active</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 text-rose-700 stroke-[2.5]" />
                                  <span>Deactivated</span>
                                </>
                              )}
                            </button>
                          </td>

                          {/* Last login */}
                          <td className="py-3 px-4 text-black font-bold text-xs">
                            {u.last_login_at ? (
                              new Date(u.last_login_at).toLocaleString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            ) : (
                              <span className="text-slate-500 font-normal">Never</span>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-4 text-right">
                            {canModify ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleOpenResetPassword(u)}
                                  className="p-1.5 text-black hover:text-indigo-800 hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                                  title="Reset Password"
                                >
                                  <KeyRound className="w-4 h-4 stroke-[2.5]" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(u)}
                                  className="p-1.5 text-black hover:text-[#087E80] hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer"
                                  title="Edit User"
                                >
                                  <Edit className="w-4 h-4 stroke-[2.5]" />
                                </button>
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="p-1.5 text-rose-700 hover:text-rose-900 hover:bg-rose-100 border border-rose-300 rounded-lg transition-colors cursor-pointer"
                                    title="Delete User"
                                  >
                                    <Trash2 className="w-4 h-4 stroke-[2.5]" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-300 italic">Protected</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* Audit Logs Table */
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-3 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-slate-900">Security Audit Trail</h3>
                <p className="text-[11px] text-slate-500">
                  Immutable record of user logins, role modifications, and admin actions.
                </p>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                PostgreSQL · audit_logs table
              </span>
            </div>

            <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider sticky top-0 z-10">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Target</th>
                    <th className="py-2.5 px-3">IP Address</th>
                    <th className="py-2.5 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No audit log entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 font-mono text-[11px]">
                        <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              log.action.includes('FAIL') || log.action.includes('DELETED')
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : log.action.includes('LOGIN')
                                ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-800">{log.user_id || 'System / Anon'}</td>
                        <td className="py-2 px-3 text-slate-600">{log.target_id || '—'}</td>
                        <td className="py-2 px-3 text-slate-400">{log.ip_address || '—'}</td>
                        <td className="py-2 px-3 text-slate-600 max-w-xs truncate">
                          {log.details ? JSON.stringify(log.details) : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* Create User Modal */}
      {/* ========================================================= */}
      {isCreateModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={closeCreateModal}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-300 flex items-center justify-center text-[#087E80]">
                  <UserPlus className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="font-extrabold text-black text-base">Create New User Account</h3>
                  <p className="text-xs font-bold text-slate-700">
                    Assign role with granular permissions &amp; link clinical staff roster
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeCreateModal}
                className="p-1 rounded text-slate-500 hover:text-black cursor-pointer font-extrabold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="py-4 space-y-4">
              {/* Step 1: Assign Role * (Placed at the very top) */}
              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Assign Role *
                </label>
                <select
                  required
                  value={createForm.role}
                  onChange={(e) => handleRoleChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-extrabold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden bg-white capitalize text-black"
                >
                  <option value="">-- Choose Role to Assign --</option>
                  {allowedRolesToAssign.map((r, idx) => (
                    <option key={r.slug} value={r.slug}>
                      {idx + 1}. {r.name} — {r.description?.slice(0, 50)}...
                    </option>
                  ))}
                </select>
                <p className="text-[11px] font-bold text-slate-700 mt-1">
                  Permitted roles: 1. Super Admin &nbsp;·&nbsp; 2. Receptionist &nbsp;·&nbsp; 3. Doctor &nbsp;·&nbsp; 4. Pharmacist
                </p>
              </div>

              {/* Step 2: When Doctor Role is selected -> Auto Doctor Selector & Details Fetch */}
              {createForm.role === 'doctor' && (
                <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-300 space-y-3">
                  <div>
                    <label className="block text-xs font-black text-teal-950 mb-1 flex items-center gap-1.5">
                      <Stethoscope className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                      Select Doctor from Clinic Roster *
                    </label>
                    <select
                      required={createForm.role === 'doctor'}
                      value={createForm.doctor_id}
                      onChange={(e) => handleDoctorSelect(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-extrabold border border-teal-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden bg-white text-black"
                    >
                      <option value="">-- Select a Doctor to Automatically Fetch Details --</option>
                      {doctorsList.map((d) => {
                        const linkedUser = users.find((u) => u.doctor_id === d.id);
                        return (
                          <option key={d.id} value={d.id}>
                            {d.id}: {d.name} ({d.specialization} · Cabin {d.room || 'OPD-101'})
                            {linkedUser ? ` [Account: @${linkedUser.username}]` : ' • Available'}
                          </option>
                        );
                      })}
                    </select>
                    <p className="text-[11px] font-bold text-teal-900 mt-1">
                      Selecting a doctor automatically fetches and populates their Full Name, Email, Phone, and Username.
                    </p>
                  </div>

                  {/* Doctor Details Auto-Fetched Card */}
                  {selectedDoctorPreview && (
                    <div className="bg-white rounded-xl border border-teal-200 p-3 shadow-xs space-y-2">
                      <div className="flex items-center justify-between pb-1.5 border-b border-teal-100">
                        <span className="text-xs font-black text-teal-950 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
                          Doctor Details Auto-Fetched from Database
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-teal-100 text-teal-950 border border-teal-300">
                          ID: {selectedDoctorPreview.id}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-600 font-bold block text-[10px]">Doctor Name:</span>
                          <span className="text-black font-extrabold">{selectedDoctorPreview.name}</span>
                        </div>
                        <div>
                          <span className="text-slate-600 font-bold block text-[10px]">Specialization:</span>
                          <span className="text-black font-extrabold">{selectedDoctorPreview.specialization || 'General OPD'}</span>
                        </div>
                        <div>
                          <span className="text-slate-600 font-bold block text-[10px]">Assigned Cabin:</span>
                          <span className="text-[#087E80] font-extrabold">{selectedDoctorPreview.room || 'OPD-101'}</span>
                        </div>
                        <div>
                          <span className="text-slate-600 font-bold block text-[10px]">Consultation Fee:</span>
                          <span className="text-black font-extrabold">{selectedDoctorPreview.consultationFee || selectedDoctorPreview.consultation_fee || '₹700'}</span>
                        </div>
                      </div>
                      <div className="pt-1.5 border-t border-teal-100 flex items-center justify-between text-[11px] text-teal-950 font-bold">
                        <span>Working Days: {(selectedDoctorPreview.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).join(', ')}</span>
                        <span className="text-emerald-700 font-extrabold">Status: {selectedDoctorPreview.status || 'Active'}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Account Credentials (Auto-filled from Doctor Roster & Editable) */}
              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={createForm.full_name}
                  onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })}
                  placeholder="e.g. Dr. Rajesh Sharma"
                  className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-black mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.username}
                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                    placeholder="e.g. dr.rajesh"
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-black mb-1">
                    Phone Number
                  </label>
                  <input
                    type="text"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    placeholder="+91 98450 11223"
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="rajesh.sharma@clinic.com"
                  className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              {/* Step 4: Initial Password */}
              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Initial Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    placeholder="Minimum 6 characters"
                    className="w-full px-3 py-2 pr-10 text-xs font-bold border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-black cursor-pointer"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] font-bold text-slate-600 mt-1">
                  Doctor will be prompted to set their own password upon first sign-in.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCreate}
                  className="px-5 py-2 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white text-xs font-extrabold rounded-lg disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {isSubmittingCreate ? 'Creating User Account...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Edit User Modal */}
      {/* ========================================================= */}
      {isEditModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-md p-6 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
                  <Edit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-black text-sm">
                    Edit User: @{selectedUser.username}
                  </h3>
                  <p className="text-[11px] font-bold text-slate-700">Update account profile &amp; role</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded text-slate-500 hover:text-black cursor-pointer font-extrabold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="py-4 space-y-3.5">
              {(!selectedUser.is_super_admin || isSuperAdmin) && (
                <div>
                  <label className="block text-xs font-extrabold text-black mb-1">
                    Role
                  </label>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-hidden bg-white text-black capitalize"
                  >
                    {editRolesList.map((r) => (
                      <option key={r.slug} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {editForm.role === 'doctor' && (
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-300 space-y-2">
                  <label className="block text-xs font-black text-teal-950 mb-1 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                    Linked Doctor OPD Profile
                  </label>
                  <select
                    value={editForm.doctor_id || ''}
                    onChange={(e) => handleEditDoctorSelect(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-extrabold border border-teal-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-hidden bg-white text-black"
                  >
                    <option value="">Select Doctor Profile...</option>
                    {doctorsList.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.id}: {d.name} ({d.specialization} · Room {d.room || 'OPD-101'})
                      </option>
                    ))}
                  </select>
                  {editDoctorPreview && (
                    <div className="bg-white rounded-lg border border-teal-200 p-2 text-xs flex items-center justify-between">
                      <div>
                        <span className="font-extrabold text-black block">{editDoctorPreview.name}</span>
                        <span className="text-[11px] font-bold text-slate-600">
                          {editDoctorPreview.specialization} · Cabin {editDoctorPreview.room || 'OPD-101'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditForm((prev) => ({
                            ...prev,
                            full_name: editDoctorPreview.name || prev.full_name,
                            email: editDoctorPreview.email || prev.email,
                            phone: editDoctorPreview.phone || prev.phone,
                          }));
                          notify('Doctor profile details synced into form fields.');
                        }}
                        className="px-2 py-0.5 rounded bg-teal-100 text-teal-950 hover:bg-teal-200 border border-teal-300 text-[11px] font-black cursor-pointer transition"
                      >
                        Sync Details
                      </button>
                    </div>
                  )}
                  <p className="text-[11px] font-bold text-teal-800">
                    Associates doctor record with this login account.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-1.5 text-xs font-bold border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-hidden text-black"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEdit}
                  className="px-4 py-1.5 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-extrabold rounded-lg disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  {isSubmittingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* Admin Reset Password Modal */}
      {/* ========================================================= */}
      {isResetPasswordModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                  <Lock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Reset Password
                  </h3>
                  <p className="text-[11px] text-slate-500">For @{selectedUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetPasswordModalOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="py-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  New Temporary Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-1 focus:ring-[#087E80] focus:outline-none"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  User will be prompted to change their password on next sign-in.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsResetPasswordModalOpen(false)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReset}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  {isSubmittingReset ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

