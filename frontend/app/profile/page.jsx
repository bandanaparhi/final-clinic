'use client';

import React, { useState, useEffect, Suspense, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Shield,
  Key,
  Clock,
  Calendar,
  Stethoscope,
  Building,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Save,
  Plus,
  Trash2,
  Copy,
  Lock,
  Phone,
  Mail,
  CalendarClock,
  Briefcase,
  Sparkles,
  Coffee,
  Check,
  ArrowRight,
  Upload,
  FileText,
  Camera,
  ExternalLink,
  History,
  Award,
  CheckSquare,
  Globe,
  FileCheck,
  Eye,
  MapPin,
  Image as ImageIcon,
} from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AppContext';
import {
  changeUserPassword,
  getDoctorById,
  updateDoctor,
  getDoctorAvailability,
  getDoctors,
  updateDoctorStatus,
  updateUserAccount,
  getClinicalServices,
  getDoctorProfileHistory,
  uploadDoctorPhoto,
  uploadDoctorLetterhead,
  removeDoctorLetterhead,
  addDoctorDocument,
  setDoctorAccountStatus,
} from '@/services/api';
import { WEEK_DAYS, createDefaultDaySlots } from '@/data/doctorSlots';

const DEFAULT_QUICK_COMPLAINTS = [
  'Fever with chills (3 days)',
  'Dry cough & throat irritation',
  'Headache & generalized body ache',
  'Acute cold, rhinitis & sneezing',
  'Abdominal pain & indigestion',
  'Skin rash & localized itching',
  'Nausea & vomiting',
  'Loose stools & dehydration',
  'Fatigue, generalized weakness',
  'Joint stiffness & muscle pain',
];

const DEFAULT_QUICK_ADVICE = [
  'Drink 2.5–3 liters of warm water daily and take adequate bed rest.',
  'Soft, light, non-spicy diet. Avoid deep-fried, oily, and cold foods.',
  'Steam inhalation twice daily for 5–10 minutes.',
  'Warm saline gargles 3 times daily after meals.',
  'Monitor oral temperature twice daily. Review if fever exceeds 101°F.',
  'Avoid heavy physical exertion and maintain personal hand hygiene.',
];

function ProfileContent() {
  const { user, setUser } = useAuth();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const [activeTab, setActiveTab] = useState(
    tabParam === 'availability'
      ? 'availability'
      : tabParam === 'clinical'
      ? 'clinical'
      : tabParam === 'quick_select'
      ? 'quick_select'
      : tabParam === 'letterhead'
      ? 'letterhead'
      : tabParam === 'professional'
      ? 'professional'
      : tabParam === 'documents'
      ? 'documents'
      : tabParam === 'history'
      ? 'history'
      : tabParam === 'permissions'
      ? 'permissions'
      : tabParam === 'security'
      ? 'security'
      : 'account'
  );

  // Sync tab with URL query parameter
  useEffect(() => {
    if (tabParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  // Role Checks
  const isSuperAdmin = Boolean(
    user?.is_super_admin ||
      (user?.role || '').toLowerCase() === 'super_admin' ||
      (user?.role || '').toLowerCase() === 'clinic_admin'
  );
  const isDoctor =
    (user?.role || '').toLowerCase() === 'doctor' ||
    (user?.role_name || '').toLowerCase() === 'doctor' ||
    Boolean(user?.doctor_id);

  // Password Change State
  const [pwdForm, setPwdForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState(null);
  const [pwdError, setPwdError] = useState(null);

  // Doctor Details & Availability State
  const [allDoctorsList, setAllDoctorsList] = useState([]);
  const [resolvedDoctorId, setResolvedDoctorId] = useState(user?.doctor_id || null);
  const [doctorData, setDoctorData] = useState(null);
  const [doctorStatus, setDoctorStatus] = useState('Active');
  const [daySlots, setDaySlots] = useState(createDefaultDaySlots());
  const [activeDayTab, setActiveDayTab] = useState('Mon');
  const [availLoading, setAvailLoading] = useState(false);
  const [availSaving, setAvailSaving] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [availSuccess, setAvailSuccess] = useState(null);
  const [availConflicts, setAvailConflicts] = useState([]);
  const [availError, setAvailError] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Clinical Services from Catalogue
  const [clinicalServicesCatalogue, setClinicalServicesCatalogue] = useState([]);

  // Audit History State
  const [auditHistory, setAuditHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Document Upload State
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState('Medical Registration Certificate');
  const [newDocUrl, setNewDocUrl] = useState('');
  const [docUploading, setDocUploading] = useState(false);
  const [docSuccess, setDocSuccess] = useState(null);
  const [docError, setDocError] = useState(null);

  // Quick Select Preset input states
  const [newComplaintInput, setNewComplaintInput] = useState('');
  const [newAdviceInput, setNewAdviceInput] = useState('');

  // Editable Profile / Doctor Details State
  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    profile_photo: '',
    letterhead_image: '',
    gender: 'Male',
    dob: '',
    address: '',
    emergency_contact: '',
    specialization: 'General Physician',
    qualifications: 'MBBS, MD',
    experience_years: '8 yrs',
    registration_number: 'DMC-12345',
    medical_council: 'Medical Council of India',
    languages: 'English, Hindi',
    bio: '',
    clinical_expertise: '',
    areas_of_interest: '',
    procedures_offered: '',
    services_offered: [],
    department: 'General OPD',
    room: 'OPD-101',
    consultation_fee: '₹700',
    consultation_duration: 15,
    opd_guidelines: '',
    patient_instructions: '',
    follow_up_instructions: '',
    quick_complaints: [],
    quick_advice: [],
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [profileError, setProfileError] = useState(null);

  // Load available clinical services catalogue on mount
  useEffect(() => {
    async function loadCatalogue() {
      try {
        const srvs = await getClinicalServices();
        setClinicalServicesCatalogue(Array.isArray(srvs) ? srvs : []);
      } catch (err) {
        console.error('Failed to load clinical services catalogue:', err);
      }
    }
    loadCatalogue();
  }, []);

  // Sync profileForm whenever user or doctorData updates
  useEffect(() => {
    if (resolvedDoctorId && doctorData) {
      setProfileForm({
        name: doctorData.name || user?.full_name || '',
        email: doctorData.email || user?.email || '',
        phone: doctorData.phone || user?.phone || '',
        profile_photo: doctorData.profile_photo || doctorData.profilePhoto || user?.profile_photo || '',
        letterhead_image: doctorData.letterhead_image || doctorData.letterheadImage || '',
        gender: doctorData.gender || user?.gender || 'Male',
        dob: doctorData.dob || user?.dob || '',
        address: doctorData.address || user?.address || '',
        emergency_contact: doctorData.emergency_contact || doctorData.emergencyContact || user?.emergency_contact || '',
        specialization: doctorData.specialization || 'General Physician',
        qualifications: doctorData.qualifications || user?.qualifications || 'MBBS, MD',
        experience_years: doctorData.experience_years || doctorData.experience || user?.experience || '8 yrs',
        registration_number: doctorData.registration_number || doctorData.registrationNumber || 'DMC-12345',
        medical_council: doctorData.medical_council || doctorData.medicalCouncil || 'Medical Council of India',
        languages: Array.isArray(doctorData.languages)
          ? doctorData.languages.join(', ')
          : typeof doctorData.languages === 'string'
          ? doctorData.languages
          : user?.languages || 'English, Hindi',
        bio: doctorData.bio || user?.bio || '',
        clinical_expertise: Array.isArray(doctorData.clinical_expertise)
          ? doctorData.clinical_expertise.join(', ')
          : typeof doctorData.clinical_expertise === 'string'
          ? doctorData.clinical_expertise
          : '',
        areas_of_interest: Array.isArray(doctorData.areas_of_interest)
          ? doctorData.areas_of_interest.join(', ')
          : typeof doctorData.areas_of_interest === 'string'
          ? doctorData.areas_of_interest
          : '',
        procedures_offered: Array.isArray(doctorData.procedures_offered)
          ? doctorData.procedures_offered.join(', ')
          : typeof doctorData.procedures_offered === 'string'
          ? doctorData.procedures_offered
          : '',
        services_offered: Array.isArray(doctorData.services_offered) ? doctorData.services_offered : [],
        department: doctorData.department || user?.department || 'General OPD',
        room: doctorData.room || 'OPD-101',
        consultation_fee: doctorData.consultation_fee || doctorData.consultationFee || '₹700',
        consultation_duration: doctorData.consultation_duration || doctorData.consultationDuration || 15,
        opd_guidelines: doctorData.opd_guidelines || '',
        patient_instructions: doctorData.patient_instructions || '',
        follow_up_instructions: doctorData.follow_up_instructions || '',
        quick_complaints:
          Array.isArray(doctorData.quick_complaints) && doctorData.quick_complaints.length > 0
            ? doctorData.quick_complaints
            : DEFAULT_QUICK_COMPLAINTS,
        quick_advice:
          Array.isArray(doctorData.quick_advice) && doctorData.quick_advice.length > 0
            ? doctorData.quick_advice
            : DEFAULT_QUICK_ADVICE,
      });
    } else if (user) {
      setProfileForm((prev) => ({
        ...prev,
        name: user.full_name || user.username || '',
        email: user.email || '',
        phone: user.phone || '',
        profile_photo: user.profile_photo || '',
        gender: user.gender || 'Male',
        dob: user.dob || '',
        address: user.address || '',
        emergency_contact: user.emergency_contact || '',
        department:
          user.department ||
          (user.role === 'pharmacist'
            ? 'Pharmacy & Dispensary'
            : user.role === 'receptionist'
            ? 'Front Desk & Patient Services'
            : user.role === 'billing_staff'
            ? 'Accounts & Billing'
            : user.role === 'super_admin'
            ? 'Clinic Administration'
            : 'Clinical Operations'),
        qualifications:
          user.qualifications ||
          (user.role === 'pharmacist'
            ? 'B.Pharm, Registered Pharmacist'
            : user.role === 'receptionist'
            ? 'B.A. Healthcare Admin'
            : user.role === 'billing_staff'
            ? 'B.Com, Hospital Accounting'
            : user.role === 'super_admin'
            ? 'MHA, Hospital Administration'
            : 'Certified Clinical Staff'),
        experience_years: user.experience || '5 years',
        languages: user.languages || 'English, Hindi',
        bio: user.bio || '',
        specialization: user.role_name || user.role || 'Staff Member',
        room: user.department ? `${user.department} Counter` : 'Main Counter',
      }));
    }
  }, [user, doctorData, resolvedDoctorId]);

  // Load Audit History for Doctor
  const loadAuditHistory = useCallback(async (docId) => {
    if (!docId) return;
    setHistoryLoading(true);
    try {
      const records = await getDoctorProfileHistory(docId);
      setAuditHistory(Array.isArray(records) ? records : []);
    } catch (err) {
      console.error('Failed to load doctor profile audit history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'history' && resolvedDoctorId) {
      loadAuditHistory(resolvedDoctorId);
    }
  }, [activeTab, resolvedDoctorId, loadAuditHistory]);

  // Handle Save Profile / Doctor Details
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(null);
    setProfileError(null);

    try {
      const parseList = (str) =>
        typeof str === 'string'
          ? str
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : Array.isArray(str)
          ? str
          : [];

      // 1. If Doctor or Admin editing a doctor record
      if ((isDoctor || isSuperAdmin) && resolvedDoctorId) {
        const payload = {
          name: profileForm.name.trim(),
          email: profileForm.email.trim(),
          phone: profileForm.phone.trim(),
          profile_photo: profileForm.profile_photo || '',
          letterhead_image: profileForm.letterhead_image || '',
          gender: profileForm.gender,
          dob: profileForm.dob,
          address: profileForm.address ? profileForm.address.trim() : '',
          emergency_contact: profileForm.emergency_contact ? profileForm.emergency_contact.trim() : '',
          specialization: profileForm.specialization ? profileForm.specialization.trim() : '',
          qualifications: profileForm.qualifications ? profileForm.qualifications.trim() : '',
          experience_years: profileForm.experience_years ? profileForm.experience_years.trim() : '',
          registration_number: profileForm.registration_number ? profileForm.registration_number.trim() : '',
          medical_council: profileForm.medical_council ? profileForm.medical_council.trim() : '',
          languages: parseList(profileForm.languages),
          bio: profileForm.bio ? profileForm.bio.trim() : '',
          clinical_expertise: parseList(profileForm.clinical_expertise),
          areas_of_interest: parseList(profileForm.areas_of_interest),
          procedures_offered: parseList(profileForm.procedures_offered),
          services_offered: profileForm.services_offered,
          department: profileForm.department ? profileForm.department.trim() : '',
          room: profileForm.room ? profileForm.room.trim() : '',
          consultation_fee: profileForm.consultation_fee ? profileForm.consultation_fee.trim() : '',
          consultationFee: profileForm.consultation_fee ? profileForm.consultation_fee.trim() : '',
          consultation_duration: Number(profileForm.consultation_duration) || 15,
          opd_guidelines: profileForm.opd_guidelines ? profileForm.opd_guidelines.trim() : '',
          patient_instructions: profileForm.patient_instructions ? profileForm.patient_instructions.trim() : '',
          follow_up_instructions: profileForm.follow_up_instructions ? profileForm.follow_up_instructions.trim() : '',
          quick_complaints: profileForm.quick_complaints || [],
          quick_advice: profileForm.quick_advice || [],
        };

        const updatedDoc = await updateDoctor(resolvedDoctorId, payload);
        if (updatedDoc) {
          setDoctorData(updatedDoc);
        }
      }

      // 2. Update self-user account record in users table
      if (user?.id) {
        const userPayload = {
          full_name: profileForm.name.trim(),
          email: profileForm.email.trim(),
          phone: profileForm.phone.trim(),
          profile_photo: profileForm.profile_photo || '',
          gender: profileForm.gender || 'Male',
          dob: profileForm.dob || '',
          address: profileForm.address ? profileForm.address.trim() : '',
          emergency_contact: profileForm.emergency_contact ? profileForm.emergency_contact.trim() : '',
          department: profileForm.department ? profileForm.department.trim() : '',
          qualifications: profileForm.qualifications ? profileForm.qualifications.trim() : '',
          experience: profileForm.experience_years ? profileForm.experience_years.trim() : '',
          bio: profileForm.bio ? profileForm.bio.trim() : '',
          languages:
            typeof profileForm.languages === 'string'
              ? profileForm.languages.trim()
              : Array.isArray(profileForm.languages)
              ? profileForm.languages.join(', ')
              : '',
        };

        const updatedUser = await updateUserAccount(user.id, userPayload);
        if (updatedUser) {
          if (typeof setUser === 'function') {
            setUser((prev) => ({
              ...prev,
              ...updatedUser,
            }));
          }
          try {
            const stored = localStorage.getItem('arogya_user');
            if (stored) {
              const parsed = JSON.parse(stored);
              localStorage.setItem('arogya_user', JSON.stringify({ ...parsed, ...updatedUser }));
            }
          } catch (e) {
            console.warn('Failed to sync localStorage:', e);
          }
        }
      }

      setProfileSuccess('Profile details successfully saved and synchronized across the clinic!');
      setTimeout(() => setProfileSuccess(null), 4000);
      if (resolvedDoctorId) {
        loadAuditHistory(resolvedDoctorId);
      }
    } catch (err) {
      console.error('Failed to save profile:', err);
      setProfileError(err.message || 'Failed to update profile details.');
    } finally {
      setProfileSaving(false);
    }
  };

  // Quick Select Preset Handlers
  const handleAddQuickComplaint = (text) => {
    const val = (text !== undefined ? text : newComplaintInput).trim();
    if (!val) return;
    if ((profileForm.quick_complaints || []).includes(val)) return;
    setProfileForm((prev) => ({
      ...prev,
      quick_complaints: [...(prev.quick_complaints || []), val],
    }));
    setNewComplaintInput('');
  };

  const handleRemoveQuickComplaint = (idx) => {
    setProfileForm((prev) => ({
      ...prev,
      quick_complaints: (prev.quick_complaints || []).filter((_, i) => i !== idx),
    }));
  };

  const handleAddQuickAdvice = (text) => {
    const val = (text !== undefined ? text : newAdviceInput).trim();
    if (!val) return;
    if ((profileForm.quick_advice || []).includes(val)) return;
    setProfileForm((prev) => ({
      ...prev,
      quick_advice: [...(prev.quick_advice || []), val],
    }));
    setNewAdviceInput('');
  };

  const handleRemoveQuickAdvice = (idx) => {
    setProfileForm((prev) => ({
      ...prev,
      quick_advice: (prev.quick_advice || []).filter((_, i) => i !== idx),
    }));
  };

  // Handle Photo File Upload
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setProfileError('Profile photo size must be less than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target.result;
      setProfileForm((prev) => ({ ...prev, profile_photo: base64 }));
      try {
        if (resolvedDoctorId && (isDoctor || isSuperAdmin)) {
          const updated = await uploadDoctorPhoto(resolvedDoctorId, base64);
          if (updated) {
            setDoctorData(updated);
          }
        }
        if (user?.id) {
          const updatedUser = await updateUserAccount(user.id, { profile_photo: base64 });
          if (updatedUser && typeof setUser === 'function') {
            setUser((prev) => ({ ...prev, ...updatedUser }));
            try {
              const stored = localStorage.getItem('arogya_user');
              if (stored) {
                const parsed = JSON.parse(stored);
                localStorage.setItem('arogya_user', JSON.stringify({ ...parsed, ...updatedUser }));
              }
            } catch (_) {}
          }
        }
        setProfileSuccess('Profile photo updated successfully!');
        setTimeout(() => setProfileSuccess(null), 3500);
        if (resolvedDoctorId) {
          loadAuditHistory(resolvedDoctorId);
        }
      } catch (err) {
        setProfileError(err.message || 'Failed to upload photo.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Doctor Letterhead File Upload
  const handleLetterheadSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setProfileError('Letterhead image size must be less than 8MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const base64 = ev.target.result;
      setProfileForm((prev) => ({ ...prev, letterhead_image: base64 }));
      try {
        const targetDocId = resolvedDoctorId || user?.doctor_id || (isDoctor ? 'me' : null);
        if (targetDocId && (isDoctor || isSuperAdmin)) {
          const updated = await uploadDoctorLetterhead(targetDocId, base64);
          if (updated) {
            setDoctorData(updated);
          }
        }
        setProfileSuccess('Prescription letterhead image updated successfully! It will now appear on all your printed prescriptions.');
        setTimeout(() => setProfileSuccess(null), 4000);
        if (targetDocId && targetDocId !== 'me') {
          loadAuditHistory(targetDocId);
        }
      } catch (err) {
        setProfileError(err.message || 'Failed to upload letterhead image.');
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Remove / Revert Letterhead to Default
  const handleRemoveLetterhead = async () => {
    try {
      setProfileForm((prev) => ({ ...prev, letterhead_image: '' }));
      const targetDocId = resolvedDoctorId || user?.doctor_id || (isDoctor ? 'me' : null);
      if (targetDocId && (isDoctor || isSuperAdmin)) {
        const updated = await removeDoctorLetterhead(targetDocId);
        if (updated) {
          setDoctorData(updated);
        }
      }
      setProfileSuccess('Custom letterhead removed. The clinic default normal letterhead will now be used.');
      setTimeout(() => setProfileSuccess(null), 4000);
      if (targetDocId && targetDocId !== 'me') {
        loadAuditHistory(targetDocId);
      }
    } catch (err) {
      setProfileError(err.message || 'Failed to remove letterhead.');
    }
  };

  // Handle Document Upload
  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!newDocTitle.trim() || !resolvedDoctorId) return;
    setDocUploading(true);
    setDocSuccess(null);
    setDocError(null);

    try {
      const docData = {
        title: newDocTitle.trim(),
        type: newDocType,
        url: newDocUrl.trim() || '#',
      };
      const updated = await addDoctorDocument(resolvedDoctorId, docData);
      if (updated) {
        setDoctorData(updated);
      }
      setNewDocTitle('');
      setNewDocUrl('');
      setDocSuccess('Professional document certificate successfully recorded!');
      setTimeout(() => setDocSuccess(null), 3500);
      loadAuditHistory(resolvedDoctorId);
    } catch (err) {
      setDocError(err.message || 'Failed to add document.');
    } finally {
      setDocUploading(false);
    }
  };

  // Handle Document File Selection
  const handleDocFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setDocError('Document size must be less than 5MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      setNewDocUrl(ev.target.result);
      if (!newDocTitle) {
        setNewDocTitle(file.name.replace(/\.[^/.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  // Super Admin Account Status Toggle (Active / Inactive)
  const handleToggleAccountStatus = async () => {
    if (!resolvedDoctorId || !isSuperAdmin) return;
    const nextStatus = doctorStatus === 'Active' ? 'Inactive' : 'Active';
    try {
      const updated = await setDoctorAccountStatus(resolvedDoctorId, nextStatus);
      if (updated) {
        setDoctorData(updated);
        setDoctorStatus(updated.status);
      }
      setProfileSuccess(`Doctor account status changed to "${nextStatus}".`);
      setTimeout(() => setProfileSuccess(null), 3500);
      loadAuditHistory(resolvedDoctorId);
    } catch (err) {
      setProfileError(err.message || 'Failed to update account status.');
    }
  };

  // Auto-resolve doctors and doctor ID
  useEffect(() => {
    let isMounted = true;
    async function initDoctors() {
      try {
        const allDocs = await getDoctors();
        if (!isMounted || !Array.isArray(allDocs)) return;
        setAllDoctorsList(allDocs);

        if (user?.doctor_id) {
          setResolvedDoctorId(user.doctor_id);
          return;
        }

        const userEmail = (user?.email || '').toLowerCase().trim();
        const userName = (user?.full_name || '')
          .toLowerCase()
          .replace('dr. ', '')
          .replace('dr.', '')
          .trim();

        let matched = allDocs.find(
          (d) => d.email && d.email.toLowerCase().trim() === userEmail
        );

        if (!matched && userName && isDoctor) {
          matched = allDocs.find((d) => {
            const docName = (d.name || '')
              .toLowerCase()
              .replace('dr. ', '')
              .replace('dr.', '')
              .trim();
            return docName.includes(userName) || userName.includes(docName);
          });
        }

        // Only auto-resolve a doctor if the logged-in user is actually a Doctor!
        if (isDoctor) {
          const chosenId = matched ? matched.id : allDocs[0]?.id;
          if (chosenId && !resolvedDoctorId) {
            setResolvedDoctorId(chosenId);
          }
        }
      } catch (err) {
        console.error('Failed to init doctors for profile:', err);
      }
    }

    initDoctors();
    return () => {
      isMounted = false;
    };
  }, [user, isDoctor]);

  // Load Doctor Data & Availability
  useEffect(() => {
    if (!resolvedDoctorId) return;

    let isMounted = true;
    async function loadDoctorInfo() {
      setAvailLoading(true);
      try {
        const [doc, avail] = await Promise.all([
          getDoctorById(resolvedDoctorId),
          getDoctorAvailability(resolvedDoctorId),
        ]);

        if (!isMounted) return;

        if (doc) {
          setDoctorData(doc);
          setDoctorStatus(doc.status || (doc.available ? 'Active' : 'Inactive'));
          const defaultSlots = createDefaultDaySlots();
          const loadedSlots = doc.day_slots || doc.daySlots || {};
          const merged = { ...defaultSlots };
          WEEK_DAYS.forEach((d) => {
            if (loadedSlots[d.key]) {
              merged[d.key] = {
                enabled: loadedSlots[d.key].enabled !== false,
                slots: Array.isArray(loadedSlots[d.key].slots) ? loadedSlots[d.key].slots : [],
              };
            }
          });
          setDaySlots(merged);
        }

        if (avail && avail.conflicts) {
          setAvailConflicts(avail.conflicts);
        }
      } catch (err) {
        console.error('Failed to load doctor profile schedule:', err);
      } finally {
        if (isMounted) setAvailLoading(false);
      }
    }

    loadDoctorInfo();
    return () => {
      isMounted = false;
    };
  }, [resolvedDoctorId]);

  // Handle Quick Status Change (1-Click toggle)
  const handleQuickStatusChange = async (newStatus) => {
    if (!resolvedDoctorId || statusUpdating) return;
    setStatusUpdating(true);
    setAvailSuccess(null);
    setAvailError(null);

    const isAvail = newStatus === 'Available' || newStatus === 'Active';

    try {
      const updated = await updateDoctorStatus(resolvedDoctorId, newStatus, isAvail);
      setDoctorStatus(newStatus);
      if (updated) {
        setDoctorData(updated);
      }
      setAvailSuccess(`Availability status changed to "${newStatus}".`);
      setTimeout(() => setAvailSuccess(null), 4000);
      loadAuditHistory(resolvedDoctorId);
    } catch (err) {
      console.error('Failed to update doctor status:', err);
      setAvailError(err.message || 'Failed to update status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdSuccess(null);
    setPwdError(null);

    if (!pwdForm.current_password) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (pwdForm.new_password.length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (pwdForm.new_password !== pwdForm.confirm_password) {
      setPwdError('New passwords do not match.');
      return;
    }

    setPwdLoading(true);
    try {
      await changeUserPassword({
        current_password: pwdForm.current_password,
        new_password: pwdForm.new_password,
      });
      setPwdSuccess('Password changed successfully.');
      setPwdForm({
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
    } catch (err) {
      setPwdError(err.message || 'Failed to update password.');
    } finally {
      setPwdLoading(false);
    }
  };

  // Schedule Manipulation
  const toggleDay = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: false, slots: [] };
      const nextEnabled = !cur.enabled;
      let slots = cur.slots;
      if (nextEnabled && (!slots || slots.length === 0)) {
        slots = [
          {
            id: `${dayKey}_1`,
            name: 'OPD Consultation',
            startTime: '09:00 AM',
            endTime: '01:00 PM',
            maxCapacity: 10,
          },
        ];
      }
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: nextEnabled,
          slots,
        },
      };
    });
  };

  const addSlot = (dayKey) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const slots = cur.slots || [];
      const isSecond = slots.length >= 1;
      const newSlot = {
        id: `${dayKey}_s${slots.length + 1}`,
        name: isSecond ? 'Evening OPD' : 'Morning OPD',
        startTime: isSecond ? '04:00 PM' : '09:00 AM',
        endTime: isSecond ? '08:00 PM' : '01:00 PM',
        maxCapacity: 10,
      };
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          enabled: true,
          slots: [...slots, newSlot],
        },
      };
    });
  };

  const removeSlot = (dayKey, slotIdx) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.filter((_, idx) => idx !== slotIdx);
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const updateSlot = (dayKey, slotIdx, field, val) => {
    setDaySlots((prev) => {
      const cur = prev[dayKey] || { enabled: true, slots: [] };
      const updated = cur.slots.map((s, idx) => {
        if (idx !== slotIdx) return s;
        return {
          ...s,
          [field]: field === 'maxCapacity' ? Number(val) || 1 : val,
        };
      });
      return {
        ...prev,
        [dayKey]: {
          ...cur,
          slots: updated,
        },
      };
    });
  };

  const copyToAll = () => {
    const cur = daySlots[activeDayTab];
    if (!cur) return;
    setDaySlots((prev) => {
      const updated = { ...prev };
      WEEK_DAYS.forEach((d) => {
        if (d.key !== activeDayTab) {
          updated[d.key] = {
            enabled: cur.enabled,
            slots: (cur.slots || []).map((s, idx) => ({
              ...s,
              id: `${d.key}_s${idx + 1}`,
            })),
          };
        }
      });
      return updated;
    });
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const saveAvailability = async () => {
    if (!resolvedDoctorId) return;
    setAvailSaving(true);
    setAvailSuccess(null);
    setAvailError(null);
    setAvailConflicts([]);

    try {
      const activeDays = WEEK_DAYS.filter(
        (d) => daySlots[d.key]?.enabled && (daySlots[d.key]?.slots?.length || 0) > 0
      ).map((d) => d.key);

      const firstActive = activeDays[0] || 'Mon';
      const firstSlots = daySlots[firstActive]?.slots || [];
      const s1 = firstSlots[0] || {
        name: 'Morning OPD',
        startTime: '09:00 AM',
        endTime: '01:00 PM',
        maxCapacity: 10,
      };
      const s2 = firstSlots[1] || {
        name: 'Evening OPD',
        startTime: '04:00 PM',
        endTime: '08:00 PM',
        maxCapacity: 10,
      };

      const isAvail = doctorStatus === 'Available' || doctorStatus === 'Active';

      const updated = await updateDoctor(resolvedDoctorId, {
        name: doctorData?.name || user?.full_name,
        specialization: doctorData?.specialization,
        room: doctorData?.room,
        phone: doctorData?.phone || user?.phone,
        email: doctorData?.email || user?.email,
        working_days: activeDays,
        workingDays: activeDays,
        slot1: s1,
        slot2: s2,
        day_slots: daySlots,
        daySlots: daySlots,
        status: doctorStatus,
        available: isAvail,
        consultationFee: doctorData?.consultationFee || doctorData?.consultation_fee,
        consultation_duration: Number(profileForm.consultation_duration) || 15,
      });

      setDoctorData(updated);
      setAvailSuccess('Doctor weekly schedule and availability updated successfully.');
      setTimeout(() => setAvailSuccess(null), 4000);
      loadAuditHistory(resolvedDoctorId);

      // Refresh conflicts
      const refreshed = await getDoctorAvailability(resolvedDoctorId);
      if (refreshed && refreshed.conflicts && refreshed.conflicts.length > 0) {
        setAvailConflicts(refreshed.conflicts);
      }
    } catch (err) {
      setAvailError(err.message || 'Failed to update schedule.');
    } finally {
      setAvailSaving(false);
    }
  };

  const currentDayConfig = daySlots[activeDayTab] || { enabled: true, slots: [] };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6 pb-12">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-300 pb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight flex items-center gap-2">
              <User className="w-7 h-7 text-[#087E80] stroke-[2.5]" />
              {resolvedDoctorId ? 'Doctor Profile & Practice Management' : 'My Profile & Workstation Details'}
            </h1>
            <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
              {resolvedDoctorId
                ? 'Manage personal credentials, clinical expertise, consultation guidelines, and OPD availability.'
                : 'Manage your personal contact details, workstation department, educational qualifications, and security.'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {resolvedDoctorId && (
              <Link
                href={`/doctors/${encodeURIComponent(resolvedDoctorId)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-black text-xs font-black hover:bg-slate-100 transition shadow-xs"
                title="Preview public doctor profile"
              >
                <Eye className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                <span>Preview Profile</span>
              </Link>
            )}

            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-teal-100 border border-teal-300 text-teal-950 text-xs font-black shadow-xs">
              <Shield className="w-4 h-4 stroke-[2.5]" />
              <span className="capitalize">{user?.role_name || user?.role || 'Staff'} Access</span>
            </div>
          </div>
        </div>

        {/* Multi-Doctor Switcher for Super Admin & Clinic Admin */}
        {allDoctorsList.length > 0 && isSuperAdmin && (
          <div className="bg-white border border-slate-300 p-4 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80]">
                <Stethoscope className="w-4 h-4 stroke-[2.5]" />
              </div>
              <div>
                <span className="text-xs font-black text-black block">Super Admin Profile Switcher</span>
                <span className="text-[11px] font-bold text-slate-600">
                  Switch between your own Super Admin account and any doctor's profile.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start md:self-auto flex-wrap max-w-full">
              <select
                value={resolvedDoctorId || 'self'}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'self') {
                    setResolvedDoctorId(null);
                    setDoctorData(null);
                  } else {
                    setResolvedDoctorId(val);
                  }
                }}
                className="max-w-full min-w-0 px-3 py-2 rounded-xl border border-slate-300 font-extrabold bg-slate-50 text-black text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                <option value="self">👤 My Super Admin Profile ({user?.full_name || user?.username})</option>
                <optgroup label="Manage Clinic Doctors">
                  {allDoctorsList.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.specialization}) — {d.room}
                    </option>
                  ))}
                </optgroup>
              </select>

              {doctorData && resolvedDoctorId && (
                <button
                  type="button"
                  onClick={handleToggleAccountStatus}
                  className={`px-3 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                    doctorStatus === 'Active'
                      ? 'bg-rose-50 text-rose-900 border-rose-300 hover:bg-rose-100'
                      : 'bg-emerald-50 text-emerald-950 border-emerald-300 hover:bg-emerald-100'
                  }`}
                  title="Activate or deactivate doctor account"
                >
                  {doctorStatus === 'Active' ? 'Deactivate Doctor' : 'Activate Doctor'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-300 gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('account')}
            className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'account'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-700 hover:text-black'
            }`}
          >
            <User className="w-4 h-4 stroke-[2.5]" />
            Personal &amp; Contact
          </button>

          {resolvedDoctorId ? (
            <button
              onClick={() => setActiveTab('clinical')}
              className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'clinical'
                  ? 'border-[#087E80] text-[#087E80]'
                  : 'border-transparent text-slate-700 hover:text-black'
              }`}
            >
              <Stethoscope className="w-4 h-4 stroke-[2.5]" />
              Professional &amp; Clinical Services
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('professional')}
              className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'professional'
                  ? 'border-[#087E80] text-[#087E80]'
                  : 'border-transparent text-slate-700 hover:text-black'
              }`}
            >
              <Briefcase className="w-4 h-4 stroke-[2.5]" />
              Workstation &amp; Qualifications
            </button>
          )}

          {resolvedDoctorId && (
            <>
              <button
                onClick={() => setActiveTab('quick_select')}
                className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'quick_select'
                    ? 'border-[#087E80] text-[#087E80]'
                    : 'border-transparent text-slate-700 hover:text-black'
                }`}
              >
                <Sparkles className="w-4 h-4 stroke-[2.5]" />
                Prescription Quick Selects
              </button>

              <button
                onClick={() => setActiveTab('letterhead')}
                className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'letterhead'
                    ? 'border-[#087E80] text-[#087E80]'
                    : 'border-transparent text-slate-700 hover:text-black'
                }`}
              >
                <FileText className="w-4 h-4 stroke-[2.5]" />
                Prescription Letterhead
                {profileForm.letterhead_image ? (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" title="Custom letterhead pad active" />
                ) : (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-mono font-bold">Default</span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('availability')}
                className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'availability'
                    ? 'border-[#087E80] text-[#087E80]'
                    : 'border-transparent text-slate-700 hover:text-black'
                }`}
              >
                <CalendarClock className="w-4 h-4 stroke-[2.5]" />
                Working Hours &amp; Availability
                {availConflicts.length > 0 && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-pulse" />
                )}
              </button>

              <button
                onClick={() => setActiveTab('documents')}
                className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'documents'
                    ? 'border-[#087E80] text-[#087E80]'
                    : 'border-transparent text-slate-700 hover:text-black'
                }`}
              >
                <Award className="w-4 h-4 stroke-[2.5]" />
                Certifications &amp; Documents
              </button>

              <button
                onClick={() => setActiveTab('history')}
                className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'history'
                    ? 'border-[#087E80] text-[#087E80]'
                    : 'border-transparent text-slate-700 hover:text-black'
                }`}
              >
                <History className="w-4 h-4 stroke-[2.5]" />
                Profile Audit Trail
              </button>
            </>
          )}

          <button
            onClick={() => setActiveTab('permissions')}
            className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'permissions'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-700 hover:text-black'
            }`}
          >
            <Shield className="w-4 h-4 stroke-[2.5]" />
            Role &amp; Capabilities
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`pb-3 px-4 text-xs sm:text-sm font-extrabold flex items-center gap-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'security'
                ? 'border-[#087E80] text-[#087E80]'
                : 'border-transparent text-slate-700 hover:text-black'
            }`}
          >
            <Key className="w-4 h-4 stroke-[2.5]" />
            Password &amp; Security
          </button>
        </div>

        {/* Global Feedback Banners */}
        {profileSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-black flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{profileSuccess}</span>
          </div>
        )}

        {profileError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-black flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 1: PERSONAL & CONTACT OVERVIEW                                       */}
        {/* ========================================================================= */}
        {activeTab === 'account' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Identity Card */}
            <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm flex flex-col items-center text-center">
              <div className="relative group">
                {profileForm.profile_photo ? (
                  <img
                    src={profileForm.profile_photo}
                    alt={profileForm.name}
                    className="w-24 h-24 rounded-full object-cover shadow-md ring-4 ring-teal-100 mb-4"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-full bg-[#087E80] text-white flex items-center justify-center text-3xl font-black shadow-md ring-4 ring-teal-100 mb-4">
                    {(profileForm.name || user?.full_name || 'US')
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2)}
                  </div>
                )}

                {/* Upload Photo Button */}
                <label
                  htmlFor="photo-upload-input"
                  className="absolute bottom-4 right-0 w-8 h-8 rounded-full bg-[#087E80] text-white flex items-center justify-center cursor-pointer shadow-md hover:bg-teal-700 transition"
                  title="Upload profile photograph"
                >
                  <Camera className="w-4 h-4 stroke-[2.5]" />
                  <input
                    id="photo-upload-input"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
              </div>

              <h2 className="text-lg font-black text-black">
                {profileForm.name || doctorData?.name || user?.full_name}
              </h2>
              <p className="text-xs font-bold text-teal-800 mt-0.5">
                {resolvedDoctorId
                  ? `${profileForm.specialization} · ${doctorData?.id || resolvedDoctorId}`
                  : `${user?.role_name || user?.role || 'Staff Member'} · Staff ID: ${user?.id ? `STF-${String(user.id).padStart(3, '0')}` : 'USR-1'}`}
              </p>

              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-300">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                {resolvedDoctorId ? `${doctorStatus} Account` : 'Active Staff Account'}
              </div>

              <div className="w-full border-t border-slate-200 mt-6 pt-5 space-y-3 text-left">
                {resolvedDoctorId ? (
                  <>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Building className="w-4 h-4 text-black stroke-[2.5]" /> Assigned Cabin
                      </span>
                      <span className="font-black text-[#087E80]">{profileForm.room}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-black stroke-[2.5]" /> Qualifications
                      </span>
                      <span className="font-bold text-black">{profileForm.qualifications}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-black stroke-[2.5]" /> Experience
                      </span>
                      <span className="font-bold text-black">{profileForm.experience_years}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <FileCheck className="w-4 h-4 text-black stroke-[2.5]" /> Registration No.
                      </span>
                      <span className="font-mono font-bold text-slate-900">{profileForm.registration_number}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-black stroke-[2.5]" /> Consultation Fee
                      </span>
                      <span className="font-black text-black">{profileForm.consultation_fee}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Building className="w-4 h-4 text-black stroke-[2.5]" /> Department / Unit
                      </span>
                      <span className="font-black text-[#087E80] truncate max-w-[140px] text-right">
                        {profileForm.department || user?.department || 'Operations'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-black stroke-[2.5]" /> Qualifications
                      </span>
                      <span className="font-bold text-black truncate max-w-[140px] text-right">
                        {profileForm.qualifications || user?.qualifications || 'Certified'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-black stroke-[2.5]" /> Experience
                      </span>
                      <span className="font-bold text-black">{profileForm.experience_years || user?.experience || '5 yrs'}</span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-black stroke-[2.5]" /> Spoken Languages
                      </span>
                      <span className="font-bold text-slate-900 truncate max-w-[140px] text-right">
                        {profileForm.languages || user?.languages || 'English, Hindi'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs sm:text-sm">
                      <span className="text-slate-800 font-bold flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-black stroke-[2.5]" /> Emergency Contact
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {profileForm.emergency_contact || user?.emergency_contact || 'None'}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {resolvedDoctorId && (
                <div className="w-full mt-4 p-3.5 rounded-xl border border-teal-200 bg-teal-50/50 text-left space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-[#087E80]" /> Prescription Letterhead
                    </span>
                    {profileForm.letterhead_image ? (
                      <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                        Custom Pad Active
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold text-slate-600 bg-slate-200/80 px-2 py-0.5 rounded-full">
                        Default Pad
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 leading-snug">
                    {profileForm.letterhead_image
                      ? 'Your unique custom letterhead pad image is uploaded and active on prescriptions.'
                      : 'Using the clinic default letterhead pad. You can upload your personalized letterhead pad image.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('letterhead')}
                    className="w-full text-center py-2 px-3 bg-[#087E80] hover:bg-[#06696B] text-white text-xs font-black rounded-xl transition cursor-pointer shadow-2xs flex items-center justify-center gap-1.5"
                  >
                    <span>Manage Prescription Letterhead</span>
                    <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                </div>
              )}
            </div>

            {/* Editable Personal Form */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
              <div className="pb-4 border-b border-slate-200">
                <h3 className="text-lg font-black text-black tracking-tight">
                  Personal &amp; Contact Information
                </h3>
                <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                  Update your contact phone, email, date of birth, address, and emergency contact details.
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      {resolvedDoctorId ? 'Full Doctor Name *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.name}
                      onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder={resolvedDoctorId ? 'e.g. Dr. Rajesh Sharma' : 'e.g. Suresh Gupta'}
                    />
                  </div>

                  {/* Gender */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      Gender
                    </label>
                    <select
                      value={profileForm.gender}
                      onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white cursor-pointer"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="user@clinic.com"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      Primary Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  {/* Date of Birth */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      Date of Birth
                    </label>
                    <input
                      type="date"
                      value={profileForm.dob}
                      onChange={(e) => setProfileForm({ ...profileForm, dob: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    />
                  </div>

                  {/* Emergency Contact */}
                  <div>
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      Emergency Contact Number
                    </label>
                    <input
                      type="text"
                      value={profileForm.emergency_contact}
                      onChange={(e) => setProfileForm({ ...profileForm, emergency_contact: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="+91 98111 22334"
                    />
                  </div>

                  {/* Residential / Clinic Address */}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-extrabold text-slate-900 mb-1">
                      {resolvedDoctorId ? 'Clinic / Residential Address' : 'Residential / Permanent Address'}
                    </label>
                    <textarea
                      rows={2}
                      value={profileForm.address}
                      onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                      placeholder="Flat / House No., Street, City, State, PIN"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={profileSaving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs sm:text-sm font-black transition cursor-pointer disabled:opacity-50 shadow-sm"
                  >
                    <Save className="w-4 h-4 stroke-[2.5]" />
                    <span>{profileSaving ? 'Saving Changes...' : 'Save Personal Details'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: PROFESSIONAL & CLINICAL SERVICES                                  */}
        {/* ========================================================================= */}
        {activeTab === 'clinical' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-black text-black tracking-tight flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                Professional Credentials, Specialization &amp; Clinical Services
              </h3>
              <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                Manage degrees, medical council registration, consultation pricing, duration, and link available clinical procedures.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Row 1: Specialization, Department, Cabin */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Medical Specialization *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.specialization}
                    onChange={(e) => setProfileForm({ ...profileForm, specialization: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. Cardiology, Dermatology"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Department *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. General OPD, Cardiology"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Assigned OPD Cabin / Room *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.room}
                    onChange={(e) => setProfileForm({ ...profileForm, room: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. OPD-101"
                  />
                </div>
              </div>

              {/* Row 2: Qualifications, Registration Number, Medical Council */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Qualifications &amp; Degrees *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.qualifications}
                    onChange={(e) => setProfileForm({ ...profileForm, qualifications: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="MBBS, MD (Cardiology)"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Medical Registration Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.registration_number}
                    onChange={(e) => setProfileForm({ ...profileForm, registration_number: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="DMC-12345"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Medical Council / Board
                  </label>
                  <input
                    type="text"
                    value={profileForm.medical_council}
                    onChange={(e) => setProfileForm({ ...profileForm, medical_council: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="Delhi Medical Council"
                  />
                </div>
              </div>

              {/* Row 3: Experience, Consultation Fee, Consultation Duration */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Years of Clinical Experience
                  </label>
                  <input
                    type="text"
                    value={profileForm.experience_years}
                    onChange={(e) => setProfileForm({ ...profileForm, experience_years: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. 10 yrs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Consultation Fee *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.consultation_fee}
                    onChange={(e) => setProfileForm({ ...profileForm, consultation_fee: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. ₹700, ₹1000"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Consultation Duration (Minutes) *
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    required
                    value={profileForm.consultation_duration}
                    onChange={(e) => setProfileForm({ ...profileForm, consultation_duration: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="15"
                  />
                </div>
              </div>

              {/* Row 4: Languages & Clinical Expertise */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Languages Spoken (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={profileForm.languages}
                    onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="English, Hindi, Bengali"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Clinical Expertise &amp; Core Competencies
                  </label>
                  <input
                    type="text"
                    value={profileForm.clinical_expertise}
                    onChange={(e) => setProfileForm({ ...profileForm, clinical_expertise: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="Echocardiography, Heart Failure, Hypertension"
                  />
                </div>
              </div>

              {/* Row 5: Professional Biography */}
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Professional Biography &amp; Practice Summary
                </label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                  placeholder="Share clinical background, training, fellowship, and patient care philosophy..."
                />
              </div>

              {/* Row 6: Procedures Offered & Linked Clinical Services */}
              <div className="space-y-3 p-4 bg-slate-50 border border-slate-300 rounded-xl">
                <div>
                  <h4 className="text-sm font-black text-black">
                    Linked Clinical Services (from Catalogue)
                  </h4>
                  <p className="text-xs font-bold text-slate-700 mt-0.5">
                    Select procedures from the clinic catalogue that this doctor performs. Prevents duplicate service records.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-2">
                  {clinicalServicesCatalogue.map((srv) => {
                    const isChecked = profileForm.services_offered.includes(srv.id) || profileForm.services_offered.includes(srv.name);
                    return (
                      <label
                        key={srv.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                          isChecked
                            ? 'bg-teal-50 border-teal-300 text-teal-950 font-black'
                            : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            const cur = [...profileForm.services_offered];
                            if (e.target.checked) {
                              cur.push(srv.id);
                            } else {
                              const idx = cur.indexOf(srv.id);
                              if (idx > -1) cur.splice(idx, 1);
                              const idxName = cur.indexOf(srv.name);
                              if (idxName > -1) cur.splice(idxName, 1);
                            }
                            setProfileForm({ ...profileForm, services_offered: cur });
                          }}
                          className="w-4 h-4 text-[#087E80] rounded border-slate-400 focus:ring-teal-500"
                        />
                        <span className="truncate">
                          {srv.name} (₹{srv.price})
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Row 7: Clinical Guidelines & Instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Patient Preparation Instructions
                  </label>
                  <textarea
                    rows={2}
                    value={profileForm.patient_instructions}
                    onChange={(e) => setProfileForm({ ...profileForm, patient_instructions: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. Fasting required for 8 hours prior to diagnostic checkup..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Follow-up Instructions &amp; OPD Guidelines
                  </label>
                  <textarea
                    rows={2}
                    value={profileForm.follow_up_instructions}
                    onChange={(e) => setProfileForm({ ...profileForm, follow_up_instructions: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. Follow-up after 7 days with repeat blood pressure reading..."
                  />
                </div>
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs sm:text-sm font-black transition cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  <span>{profileSaving ? 'Saving Changes...' : 'Save Clinical Profile'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: PRESCRIPTION QUICK SELECTS & CONSULTATION PRESETS                   */}
        {/* ========================================================================= */}
        {activeTab === 'quick_select' && resolvedDoctorId && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
                  <Sparkles className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-black flex items-center gap-2">
                    Prescription Quick Select Presets
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-[#087E80]">
                      Doctor Personalized
                    </span>
                  </h3>
                  <p className="text-xs font-bold text-slate-600 mt-0.5">
                    Configure your personalized 1-click Chief Complaints and Patient Advice templates that appear on your Prescription &amp; OPD Consultation console.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/consultation"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-black transition cursor-pointer"
                >
                  <span>Open OPD Console</span>
                  <ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />
                </Link>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer shadow-sm disabled:opacity-50"
                >
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  <span>{profileSaving ? 'Saving...' : 'Save Quick Selects'}</span>
                </button>
              </div>
            </div>

            {/* Notification Alerts */}
            {profileSuccess && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center gap-3 text-emerald-900 text-xs font-bold animate-in fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{profileSuccess}</span>
              </div>
            )}
            {profileError && (
              <div className="p-3.5 bg-red-50 border border-red-300 rounded-xl flex items-center gap-3 text-red-900 text-xs font-bold animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                <span>{profileError}</span>
              </div>
            )}

            {/* Doctor Attribution Banner */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center font-black text-xs">
                  {profileForm.name ? profileForm.name.slice(0, 2).toUpperCase() : 'DR'}
                </div>
                <div>
                  <span className="text-xs font-black text-black block leading-tight">
                    {profileForm.name || 'Doctor'}
                  </span>
                  <span className="text-[11px] font-bold text-slate-600">
                    {profileForm.specialization || 'Consultant'} · {profileForm.department || 'Clinical OPD'}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                Active ID: <strong className="text-black font-mono">{resolvedDoctorId}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-6">
              {/* ========================================================= */}
              {/* SECTION 1: CHIEF COMPLAINTS & PATIENT SYMPTOMS            */}
              {/* ========================================================= */}
              <div className="border border-slate-200 rounded-2xl p-5 bg-gradient-to-br from-white to-teal-50/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-teal-50 text-[#087E80] flex items-center justify-center border border-teal-200">
                      <Sparkles className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-black">
                        1. Chief Complaints &amp; Patient Symptoms Quick Select
                      </h4>
                      <p className="text-[11px] font-bold text-slate-600">
                        1-click chips that appear above the Chief Complaints box in your Consultation console.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[#087E80] bg-teal-50 px-2.5 py-1 rounded-lg border border-teal-200 self-start sm:self-auto">
                    {profileForm.quick_complaints?.length || 0} Presets
                  </span>
                </div>

                {/* Add New Complaint Input */}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newComplaintInput}
                    onChange={(e) => setNewComplaintInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddQuickComplaint();
                      }
                    }}
                    placeholder="Enter custom complaint / symptom (e.g., Severe migraine with nausea, Chest discomfort on exertion)..."
                    className="flex-1 px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] focus:outline-none placeholder-slate-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddQuickComplaint()}
                    className="px-4 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                    <span>Add Preset</span>
                  </button>
                </div>

                {/* Current Active Presets Chips */}
                <div className="space-y-2">
                  <span className="text-xs font-black text-black block">
                    Active Chief Complaint Presets:
                  </span>
                  {(!profileForm.quick_complaints || profileForm.quick_complaints.length === 0) ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center text-xs font-bold text-slate-600">
                      No custom complaints configured yet. Add presets above or select from recommended templates below.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2 p-3 bg-white border border-slate-200 rounded-xl min-h-[60px] items-center">
                      {profileForm.quick_complaints.map((chip, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-50 text-slate-900 border border-teal-300 text-xs font-bold group shadow-2xs hover:bg-teal-100/70 transition"
                        >
                          <span>{chip}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveQuickComplaint(idx)}
                            className="w-4 h-4 rounded-full hover:bg-teal-200 text-slate-500 hover:text-red-700 inline-flex items-center justify-center cursor-pointer transition text-xs font-black ml-0.5"
                            title="Remove preset"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Add Suggestions */}
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-black text-slate-700">
                    Recommended Presets (Click to add to your profile):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_QUICK_COMPLAINTS.filter(
                      (c) => !(profileForm.quick_complaints || []).includes(c)
                    ).slice(0, 8).map((suggestion, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => handleAddQuickComplaint(suggestion)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-300 hover:text-[#087E80] text-slate-700 transition cursor-pointer"
                      >
                        + {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* SECTION 2: ADVICE & LIFESTYLE INSTRUCTIONS TO PATIENT    */}
              {/* ========================================================= */}
              <div className="border border-slate-200 rounded-2xl p-5 bg-gradient-to-br from-white to-emerald-50/20 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-200 gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                      <FileText className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-black">
                        2. Advice &amp; Lifestyle Instructions to Patient Quick Select
                      </h4>
                      <p className="text-[11px] font-bold text-slate-600">
                        1-click templates for dietary guidelines, hydration, rest, and home-care recommendations in prescriptions.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 self-start sm:self-auto">
                    {profileForm.quick_advice?.length || 0} Instructions
                  </span>
                </div>

                {/* Add New Advice Input */}
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    value={newAdviceInput}
                    onChange={(e) => setNewAdviceInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                        e.preventDefault();
                        handleAddQuickAdvice();
                      }
                    }}
                    placeholder="Enter patient instruction or advice template (e.g. Soft non-spicy diet, avoid cold drinks, steam inhalation twice daily)..."
                    className="w-full px-3.5 py-2.5 text-xs font-bold text-black border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 focus:outline-none placeholder-slate-400"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">
                      Tip: Press Ctrl+Enter or click Add Instruction
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddQuickAdvice()}
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>Add Instruction</span>
                    </button>
                  </div>
                </div>

                {/* Current Active Advice Cards */}
                <div className="space-y-2">
                  <span className="text-xs font-black text-black block">
                    Active Advice &amp; Instruction Presets:
                  </span>
                  {(!profileForm.quick_advice || profileForm.quick_advice.length === 0) ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center text-xs font-bold text-slate-600">
                      No custom instructions configured yet. Add templates above or pick from recommendations below.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {profileForm.quick_advice.map((adv, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-3 p-3 bg-white border border-slate-200 rounded-xl hover:border-emerald-300 transition group shadow-2xs"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-900 flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">
                              #{idx + 1}
                            </span>
                            <p className="text-xs font-bold text-slate-900 leading-relaxed">
                              {adv}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveQuickAdvice(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition cursor-pointer shrink-0"
                            title="Delete instruction"
                          >
                            <Trash2 className="w-4 h-4 stroke-[2]" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Add Advice Suggestions */}
                <div className="pt-2 border-t border-slate-200 space-y-1.5">
                  <span className="text-[11px] font-black text-slate-700">
                    Recommended Clinical Instructions (Click to add to your profile):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {DEFAULT_QUICK_ADVICE.filter(
                      (a) => !(profileForm.quick_advice || []).includes(a)
                    ).slice(0, 6).map((suggestion, sIdx) => (
                      <button
                        key={sIdx}
                        type="button"
                        onClick={() => handleAddQuickAdvice(suggestion)}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-900 text-slate-700 transition cursor-pointer text-left"
                      >
                        + {suggestion.slice(0, 40)}...
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Save Action Bar */}
            <div className="pt-4 border-t border-slate-200 flex items-center justify-between flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setProfileForm((prev) => ({
                    ...prev,
                    quick_complaints: DEFAULT_QUICK_COMPLAINTS,
                    quick_advice: DEFAULT_QUICK_ADVICE,
                  }));
                }}
                className="text-xs font-bold text-slate-600 hover:text-black underline cursor-pointer"
              >
                Reset to Standard Clinical Presets
              </button>

              <div className="flex items-center gap-3">
                <Link
                  href="/consultation"
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-xs sm:text-sm font-black hover:bg-slate-100 transition cursor-pointer"
                >
                  Open OPD Consultation Console
                </Link>

                <button
                  type="button"
                  onClick={handleSaveProfile}
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs sm:text-sm font-black transition cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  <span>{profileSaving ? 'Saving Changes...' : 'Save Quick Select Presets'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB: PRESCRIPTION LETTERHEAD CUSTOMIZER                                  */}
        {/* ========================================================================= */}
        {activeTab === 'letterhead' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-200 gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] shrink-0">
                  <FileText className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black text-black">
                      Doctor Prescription Letterhead Pad
                    </h3>
                    {profileForm.letterhead_image ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        Unique Letterhead Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
                        Default Clinic Template Active
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                    Doctors can upload their unique letterhead pad image. If no custom image is uploaded, the default normal letterhead is used automatically.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <Link
                  href="/consultation"
                  className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-black transition cursor-pointer flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open OPD Consultation</span>
                </Link>
              </div>
            </div>

            {/* Letterhead Management & Preview Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Upload Controls & Details (6 cols) */}
              <div className="lg:col-span-6 space-y-6">
                {/* Upload Action Card */}
                <div className="border border-slate-200 rounded-2xl p-5 bg-gradient-to-br from-white to-teal-50/20 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                    <h4 className="text-sm font-black text-black flex items-center gap-2">
                      <Upload className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                      Upload Unique Letterhead
                    </h4>
                    <span className="text-[11px] font-bold text-slate-600">
                      Standard A4 (JPG, PNG, WEBP)
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 font-medium">
                    Upload a high-resolution scan or artwork of your letterhead stationery. This image will serve as the background on all digital prescriptions printed for your consultations.
                  </p>

                  <div className="space-y-3">
                    <label
                      htmlFor="letterhead-file-input"
                      className="group relative flex flex-col items-center justify-center p-6 border-2 border-dashed border-teal-300 hover:border-[#087E80] bg-teal-50/30 hover:bg-teal-50/70 rounded-2xl cursor-pointer transition text-center"
                    >
                      <input
                        id="letterhead-file-input"
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/webp"
                        onChange={handleLetterheadSelect}
                        className="hidden"
                      />
                      <div className="w-12 h-12 rounded-xl bg-white shadow-xs border border-teal-200 flex items-center justify-center text-[#087E80] mb-3 group-hover:scale-105 transition-transform">
                        <Upload className="w-6 h-6 stroke-[2.5]" />
                      </div>
                      <span className="text-xs font-black text-slate-900 mb-1">
                        Click or drag to upload custom letterhead
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">
                        Maximum file size: 8MB · Dimensions: 210mm × 297mm (A4 ratio recommended)
                      </span>
                    </label>

                    {profileForm.letterhead_image ? (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span className="text-xs font-bold text-emerald-950">
                            Custom Letterhead is currently saved &amp; active.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveLetterhead}
                          className="px-3 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-black transition cursor-pointer flex items-center gap-1 shadow-2xs"
                        >
                          <Trash2 className="w-3.5 h-3.5 stroke-[2]" />
                          <span>Revert to Default Normal</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-xs font-bold text-slate-700">
                          Currently using default clinic letterhead (Dr. Abhishek Anand template).
                        </span>
                        <span className="text-[11px] font-bold text-teal-800 bg-teal-50 px-2 py-0.5 rounded-md border border-teal-200">
                          Default Active
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Practical Advice & Guidelines Card */}
                <div className="border border-slate-200 rounded-2xl p-5 bg-white space-y-3">
                  <h4 className="text-xs font-black text-black uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#087E80]" /> How Doctor Letterheads Work in Clinic
                  </h4>
                  <ul className="text-xs text-slate-700 space-y-2 font-medium">
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] shrink-0 mt-1.5" />
                      <span>
                        <strong>Unique per Doctor:</strong> When you consult and click &quot;Print Prescription&quot;, your unique letterhead image is rendered automatically.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] shrink-0 mt-1.5" />
                      <span>
                        <strong>Automatic Fallback:</strong> If a doctor has not uploaded their unique letterhead, the system automatically uses the default normal template without any errors.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] shrink-0 mt-1.5" />
                      <span>
                        <strong>Physical Pad Stationery Friendly:</strong> If you use pre-printed physical paper pad in your clinic cabin, you can toggle the background image off with 1 click in the print dialog.
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Right Column: Live Interactive A4 Letterhead Preview (6 cols) */}
              <div className="lg:col-span-6 flex flex-col items-center">
                <div className="w-full flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#087E80]" />
                    Live Letterhead Preview
                  </span>
                  <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                    A4 Canvas Proportion (210 × 297mm)
                  </span>
                </div>

                {/* A4 Sheet Container */}
                <div className="relative w-full max-w-[420px] aspect-[210/297] bg-white rounded-lg shadow-xl border border-slate-300 overflow-hidden select-none">
                  {/* Background Letterhead Image */}
                  <img
                    src={profileForm.letterhead_image || '/templates/dr_abhishek_letterhead.jpg'}
                    alt="Letterhead Preview"
                    className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
                    style={{
                      WebkitPrintColorAdjust: 'exact',
                      printColorAdjust: 'exact',
                      imageRendering: '-webkit-optimize-contrast',
                    }}
                  />

                  {/* Watermark Overlay indicator */}
                  <div className="absolute top-3 right-3 z-10">
                    {profileForm.letterhead_image ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/90 text-white shadow-xs backdrop-blur-xs">
                        Custom Letterhead
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-slate-800/80 text-white shadow-xs backdrop-blur-xs">
                        Default Template
                      </span>
                    )}
                  </div>

                  {/* Guide Zones Overlay */}
                  <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-4">
                    {/* Top zone hint */}
                    <div className="h-[18%] border-b border-dashed border-teal-500/30 flex items-end justify-center pb-1">
                      <span className="text-[9px] font-mono font-bold text-teal-700/60 bg-white/70 px-1.5 rounded">
                        [ Header &amp; Doctor Credentials Zone ]
                      </span>
                    </div>

                    {/* Middle printable zone hint with sample prescription text */}
                    <div className="flex-1 my-2 flex flex-col justify-center items-center opacity-40">
                      <span className="text-3xl font-serif font-black text-slate-400 select-none">
                        ℞
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 mt-1">
                        Clinical Symptoms · Diagnosis · Rx Medicines
                      </span>
                    </div>

                    {/* Bottom zone hint */}
                    <div className="h-[14%] border-t border-dashed border-teal-500/30 flex items-start justify-center pt-1">
                      <span className="text-[9px] font-mono font-bold text-teal-700/60 bg-white/70 px-1.5 rounded">
                        [ Signature &amp; Clinic Footer Zone ]
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 text-center mt-3">
                  This preview reflects the exact letterhead template that will appear on printed and exported prescriptions for{' '}
                  <strong className="text-black">{profileForm.name || doctorData?.name || 'Dr. Clinician'}</strong>.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: DOCTOR AVAILABILITY & WORKING HOURS                                */}
        {/* ========================================================================= */}
        {activeTab === 'availability' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            {availLoading && !doctorData ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <div className="w-10 h-10 border-4 border-[#087E80] border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-black text-slate-800">Loading Doctor Availability &amp; OPD Sessions...</p>
              </div>
            ) : (
              <>
                {/* Doctor Info & Real-Time Status Bar */}
                <div className="bg-gradient-to-r from-teal-50 to-slate-50 p-4 sm:p-5 rounded-2xl border border-teal-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-lg sm:text-xl font-extrabold text-black">
                        {doctorData?.name || profileForm.name || user?.full_name}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-white border border-teal-300 text-teal-900 text-xs font-extrabold">
                        {doctorData?.specialization || profileForm.specialization}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-800">
                      <span className="flex items-center gap-1 text-[#087E80]">
                        <Building className="w-3.5 h-3.5 stroke-[2.5]" />
                        Cabin: {doctorData?.room || profileForm.room}
                      </span>
                      <span>•</span>
                      <span>Fee: {profileForm.consultation_fee}</span>
                      <span>•</span>
                      <span>Slot: {profileForm.consultation_duration} mins</span>
                    </div>
                  </div>

                  {/* Real-time Status Buttons */}
                  <div className="space-y-1.5 self-start md:self-auto">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 block">
                      1-Click Live Status Switcher
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange('Available')}
                        disabled={statusUpdating}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          doctorStatus === 'Available'
                            ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300'
                            : 'bg-white text-emerald-950 border border-emerald-300 hover:bg-emerald-50'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Available
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange('In Consultation')}
                        disabled={statusUpdating}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          doctorStatus === 'In Consultation'
                            ? 'bg-amber-600 text-white shadow-xs ring-2 ring-amber-300'
                            : 'bg-white text-amber-950 border border-amber-300 hover:bg-amber-50'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                        In Consultation
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange('On Break')}
                        disabled={statusUpdating}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          doctorStatus === 'On Break'
                            ? 'bg-orange-600 text-white shadow-xs ring-2 ring-orange-300'
                            : 'bg-white text-orange-950 border border-orange-300 hover:bg-orange-50'
                        }`}
                      >
                        <Coffee className="w-3.5 h-3.5" />
                        On Break
                      </button>

                      <button
                        type="button"
                        onClick={() => handleQuickStatusChange('On Leave')}
                        disabled={statusUpdating}
                        className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                          doctorStatus === 'On Leave'
                            ? 'bg-rose-600 text-white shadow-xs ring-2 ring-rose-300'
                            : 'bg-white text-rose-950 border border-rose-300 hover:bg-rose-50'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-rose-400" />
                        On Leave
                      </button>
                    </div>
                  </div>
                </div>

                {/* Schedule Section Header & Save Button */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h3 className="text-base font-extrabold text-black flex items-center gap-2">
                      <CalendarClock className="w-5 h-5 text-[#087E80]" />
                      Weekly Consultation Sessions &amp; OPD Hours
                    </h3>
                    <p className="text-xs font-bold text-slate-800 mt-0.5">
                      Configure your weekly consultation slots. Receptionists and walk-in patients can book appointments within these published hours.
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={saveAvailability}
                      disabled={availSaving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] text-white text-xs font-extrabold hover:bg-teal-700 transition cursor-pointer disabled:opacity-50 shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {availSaving ? 'Saving Schedule...' : 'Save Schedule Changes'}
                    </button>
                  </div>
                </div>

                {availSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{availSuccess}</span>
                  </div>
                )}

                {availError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-extrabold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                    <span>{availError}</span>
                  </div>
                )}

                {availConflicts.length > 0 && (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
                    <div className="flex items-center gap-2 font-black text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>Existing Appointment Conflicts Detected</span>
                    </div>
                    <p className="text-xs text-amber-900 font-bold">
                      The following active appointments fall outside your updated consultation hours. They have been flagged for front desk rescheduling without silent cancellation:
                    </p>
                    <div className="divide-y divide-amber-300/60 max-h-40 overflow-y-auto">
                      {availConflicts.map((c) => (
                        <div key={c.appointment_id} className="py-1.5 flex items-center justify-between text-xs">
                          <span className="font-extrabold text-black">{c.patient_name || 'Patient'}</span>
                          <span className="font-mono font-bold text-slate-800">
                            {c.date} at {c.time || c.start_time}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Days Tabs */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-300 pb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {WEEK_DAYS.map((d) => {
                      const cfg = daySlots[d.key] || { enabled: false, slots: [] };
                      const isSelected = activeDayTab === d.key;
                      return (
                        <button
                          key={d.key}
                          onClick={() => setActiveDayTab(d.key)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer flex items-center gap-1.5 ${
                            isSelected
                              ? 'bg-teal-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-900 hover:bg-slate-200 border border-slate-300'
                          }`}
                        >
                          <span>{d.short}</span>
                          <span
                            className={`w-2 h-2 rounded-full ${
                              cfg.enabled && (cfg.slots?.length || 0) > 0
                                ? isSelected ? 'bg-emerald-300' : 'bg-emerald-600'
                                : 'bg-slate-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={copyToAll}
                    className="text-xs text-[#087E80] hover:text-teal-900 font-extrabold flex items-center gap-1 transition cursor-pointer self-start sm:self-auto"
                    title="Copy current day's sessions to all other weekdays"
                  >
                    <Copy className="w-3.5 h-3.5 stroke-[2.5]" />
                    {copyFeedback ? 'Copied to all days!' : 'Apply to All Weekdays'}
                  </button>
                </div>

                {/* Day Editor Panel */}
                <div className="p-4 rounded-xl border border-slate-300 bg-slate-50 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="font-black text-sm text-black">
                        {WEEK_DAYS.find((d) => d.key === activeDayTab)?.label} Consultation Schedule
                      </span>
                      <label className="flex items-center gap-2 text-xs font-black text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={currentDayConfig.enabled}
                          onChange={() => toggleDay(activeDayTab)}
                          className="w-4 h-4 text-[#087E80] rounded border-slate-400 focus:ring-teal-500"
                        />
                        <span>Working Day</span>
                      </label>
                    </div>

                    {currentDayConfig.enabled && (
                      <button
                        onClick={() => addSlot(activeDayTab)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-extrabold text-black hover:bg-slate-100 transition cursor-pointer shadow-xs self-start sm:self-auto"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#087E80] stroke-[2.5]" />
                        Add Session
                      </button>
                    )}
                  </div>

                  {!currentDayConfig.enabled ? (
                    <div className="py-8 text-center text-xs font-bold text-slate-700 bg-white rounded-xl border border-dashed border-slate-300">
                      This day is marked as <span className="font-black text-rose-700">Unavailable / Off Duty</span>.
                      Enable &apos;Working Day&apos; above to configure OPD consultation sessions.
                    </div>
                  ) : (currentDayConfig.slots || []).length === 0 ? (
                    <div className="py-8 text-center text-xs font-bold text-slate-700 bg-white rounded-xl border border-dashed border-slate-300 space-y-2">
                      <p>No consultation sessions configured for this day yet.</p>
                      <button
                        type="button"
                        onClick={() => addSlot(activeDayTab)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#087E80] text-white text-xs font-bold hover:bg-teal-700 transition cursor-pointer shadow-xs"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        Add Session
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {(currentDayConfig.slots || []).map((slot, sIdx) => (
                        <div
                          key={slot.id || sIdx}
                          className="p-3.5 bg-white rounded-xl border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#087E80] shrink-0 stroke-[2.5]" />
                            <input
                              type="text"
                              value={slot.name || ''}
                              onChange={(e) =>
                                updateSlot(activeDayTab, sIdx, 'name', e.target.value)
                              }
                              placeholder="Session Name (e.g. Morning OPD)"
                              className="font-extrabold text-black border-b border-slate-300 hover:border-slate-500 focus:border-[#087E80] outline-hidden px-1.5 py-0.5 rounded text-xs"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-800 font-bold text-[11px]">Start:</span>
                              <input
                                type="text"
                                value={slot.startTime || slot.start_time || ''}
                                onChange={(e) =>
                                  updateSlot(activeDayTab, sIdx, 'startTime', e.target.value)
                                }
                                placeholder="09:00 AM"
                                className="w-24 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-800 font-bold text-[11px]">End:</span>
                              <input
                                type="text"
                                value={slot.endTime || slot.end_time || ''}
                                onChange={(e) =>
                                  updateSlot(activeDayTab, sIdx, 'endTime', e.target.value)
                                }
                                placeholder="01:00 PM"
                                className="w-24 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                              />
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-800 font-bold text-[11px]">Max Patients:</span>
                              <input
                                type="number"
                                min="1"
                                max="50"
                                value={slot.maxCapacity || 10}
                                onChange={(e) =>
                                  updateSlot(activeDayTab, sIdx, 'maxCapacity', e.target.value)
                                }
                                className="w-16 text-center font-mono font-bold text-xs border border-slate-300 rounded-md py-1 px-1 focus:ring-1 focus:ring-teal-500 outline-hidden text-black"
                              />
                            </div>

                            {(currentDayConfig.slots || []).length > 1 && (
                              <button
                                onClick={() => removeSlot(activeDayTab, sIdx)}
                                className="p-1 text-slate-500 hover:text-rose-600 rounded transition cursor-pointer"
                                title="Remove session"
                              >
                                <Trash2 className="w-4 h-4 stroke-[2]" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: CERTIFICATIONS & DOCUMENTS                                         */}
        {/* ========================================================================= */}
        {activeTab === 'documents' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-black text-black tracking-tight flex items-center gap-2">
                <Award className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                Certificates, Medical Registration Proof &amp; Documents
              </h3>
              <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                Upload and view qualification certificates, Medical Council licenses, and professional credentials.
              </p>
            </div>

            {docSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-black flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{docSuccess}</span>
              </div>
            )}

            {docError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-black flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{docError}</span>
              </div>
            )}

            {/* Document Upload Form */}
            <form onSubmit={handleAddDocument} className="p-4 bg-slate-50 border border-slate-300 rounded-xl space-y-3">
              <span className="text-xs font-black text-black block">Add Professional Certificate or License</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Document Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="e.g. State Medical Council License"
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-black"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Document Category
                  </label>
                  <select
                    value={newDocType}
                    onChange={(e) => setNewDocType(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-bold border border-slate-300 rounded-lg bg-white text-black cursor-pointer"
                  >
                    <option value="Medical Registration Certificate">Medical Registration Certificate</option>
                    <option value="Qualification Certificate">Qualification Certificate</option>
                    <option value="Postgraduate Degree">Postgraduate Degree</option>
                    <option value="Fellowship Certificate">Fellowship Certificate</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-slate-700 mb-1">
                    Select File (PDF / Image)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={handleDocFileSelect}
                    className="w-full text-xs text-slate-700 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-black file:bg-[#087E80] file:text-white hover:file:bg-teal-700 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={docUploading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs font-black transition cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{docUploading ? 'Saving...' : 'Add Certificate'}</span>
                </button>
              </div>
            </form>

            {/* Uploaded Documents List */}
            <div className="space-y-2">
              <span className="text-xs font-black text-black block">Registered Certificates &amp; Credentials</span>
              {(!doctorData?.documents || doctorData.documents.length === 0) ? (
                <div className="p-8 text-center text-xs font-bold text-slate-600 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                  No professional credentials or certificates uploaded yet. Use the form above to add certifications.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {doctorData.documents.map((doc, idx) => (
                    <div
                      key={doc.id || idx}
                      className="p-3.5 bg-white border border-slate-300 rounded-xl shadow-xs flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-[#087E80] flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 stroke-[2]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-black text-black truncate">{doc.title}</p>
                          <p className="text-[11px] font-bold text-slate-600">{doc.type}</p>
                        </div>
                      </div>

                      {doc.url && doc.url !== '#' && (
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 text-xs font-black text-[#087E80] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition shrink-0"
                        >
                          View
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5: PROFILE AUDIT TRAIL                                               */}
        {/* ========================================================================= */}
        {activeTab === 'history' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-black tracking-tight flex items-center gap-2">
                  <History className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                  Doctor Profile Audit Trail
                </h3>
                <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                  Complete chronological history of changes made to this doctor&apos;s credentials, fees, and schedule.
                </p>
              </div>

              {resolvedDoctorId && (
                <button
                  type="button"
                  onClick={() => loadAuditHistory(resolvedDoctorId)}
                  disabled={historyLoading}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-black text-black hover:bg-slate-100 transition cursor-pointer self-start sm:self-auto"
                >
                  {historyLoading ? 'Refreshing...' : 'Refresh History'}
                </button>
              )}
            </div>

            {historyLoading ? (
              <div className="py-12 text-center text-xs font-black text-slate-700 flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-[#087E80] border-t-transparent rounded-full animate-spin" />
                <span>Loading change history...</span>
              </div>
            ) : auditHistory.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-slate-600 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                No modifications recorded in the audit trail yet. Updates to profile, fees, or availability will be logged automatically.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-black font-black">
                      <th className="py-2.5 px-3">Date &amp; Time</th>
                      <th className="py-2.5 px-3">Field Modified</th>
                      <th className="py-2.5 px-3">Previous Value</th>
                      <th className="py-2.5 px-3">Updated Value</th>
                      <th className="py-2.5 px-3">Modified By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {auditHistory.map((rec) => {
                      const dt = rec.created_at ? new Date(rec.created_at) : new Date();
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-[11px] font-bold text-slate-700 whitespace-nowrap">
                            {dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="py-2.5 px-3 font-black text-black capitalize">
                            {rec.field_updated?.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate" title={rec.previous_value || '—'}>
                            {rec.previous_value || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-bold text-teal-950 max-w-[200px] truncate" title={rec.new_value || '—'}>
                            {rec.new_value || '—'}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-bold text-black">{rec.modified_by_name || 'System'}</span>
                            <span className="text-[10px] text-slate-500 block capitalize">{rec.user_role || 'Staff'}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2B: STAFF PROFESSIONAL WORKSTATION & QUALIFICATIONS                  */}
        {/* ========================================================================= */}
        {activeTab === 'professional' && !resolvedDoctorId && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-black text-black tracking-tight flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                Professional Workstation, Qualifications &amp; Bio
              </h3>
              <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                Manage your clinical department, qualifications, years of experience, spoken languages, and professional background.
              </p>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-6">
              {/* Row 1: Role / Designation, Department, Staff Code */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Primary Role / Designation
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user?.role_name || user?.role || 'Staff Member'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-700 bg-slate-100 cursor-not-allowed capitalize"
                  />
                  <span className="text-[10px] font-bold text-slate-500 mt-1 block">Assigned by System Administrator</span>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Department / Unit *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. Pharmacy Counter 1, Front Desk, Billing"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Staff ID / Employee Code
                  </label>
                  <input
                    type="text"
                    disabled
                    value={user?.id ? `STF-${String(user.id).padStart(3, '0')}` : 'STF-001'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-slate-700 bg-slate-100 cursor-not-allowed"
                  />
                  <span className="text-[10px] font-bold text-slate-500 mt-1 block">Permanent Staff ID</span>
                </div>
              </div>

              {/* Row 2: Qualifications, Years of Experience, Languages */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Educational Qualifications &amp; Degrees *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.qualifications}
                    onChange={(e) => setProfileForm({ ...profileForm, qualifications: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. B.Pharm, D.Pharm / B.Com, Tally / MHA"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Years of Professional Experience *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.experience_years}
                    onChange={(e) => setProfileForm({ ...profileForm, experience_years: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. 5 years, 3+ yrs in Healthcare"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-900 mb-1">
                    Languages Spoken (comma-separated) *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileForm.languages}
                    onChange={(e) => setProfileForm({ ...profileForm, languages: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                    placeholder="e.g. English, Hindi, Bengali"
                  />
                </div>
              </div>

              {/* Row 3: Professional Biography */}
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1">
                  Professional Biography &amp; Role Summary
                </label>
                <textarea
                  rows={4}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-black focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                  placeholder="Describe your background, responsibilities, counter duties, or specialized healthcare training..."
                />
              </div>

              {/* Workstation Info Box */}
              <div className="p-4 bg-teal-50/70 border border-teal-200 rounded-xl space-y-2">
                <span className="text-xs font-black text-teal-950 flex items-center gap-2">
                  <Building className="w-4 h-4 text-[#087E80] stroke-[2.5]" />
                  Active Workstation &amp; Shift Assignment
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <span className="text-slate-600 font-bold block">Assigned Workstation:</span>
                    <span className="font-extrabold text-slate-900">{profileForm.department || 'Main Counter'}</span>
                  </div>
                  <div>
                    <span className="text-slate-600 font-bold block">Standard Shift Hours:</span>
                    <span className="font-extrabold text-slate-900">09:00 AM – 06:00 PM (IST)</span>
                  </div>
                  <div>
                    <span className="text-slate-600 font-bold block">Account Status:</span>
                    <span className="font-extrabold text-emerald-800">● Active &amp; Verified</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 flex justify-end">
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#087E80] hover:bg-teal-700 text-white text-xs sm:text-sm font-black transition cursor-pointer disabled:opacity-50 shadow-sm"
                >
                  <Save className="w-4 h-4 stroke-[2.5]" />
                  <span>{profileSaving ? 'Saving Changes...' : 'Save Workstation Details'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 5B: ROLE & SYSTEM CAPABILITIES                                       */}
        {/* ========================================================================= */}
        {activeTab === 'permissions' && (
          <div className="bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div className="pb-4 border-b border-slate-200">
              <h3 className="text-lg font-black text-black tracking-tight flex items-center gap-2">
                <Shield className="w-5 h-5 text-[#087E80] stroke-[2.5]" />
                Role &amp; System Capabilities
              </h3>
              <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
                Overview of security permissions and operational access granted to your user account.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs font-bold text-slate-600 block">Assigned Role</span>
                <span className="text-base font-black text-black capitalize block mt-1">
                  {user?.role_name || user?.role || 'Staff'}
                </span>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs font-bold text-slate-600 block">Super Admin Privilege</span>
                <span className="text-base font-black text-black block mt-1">
                  {user?.is_super_admin ? 'Yes (Full Access)' : 'Standard Access'}
                </span>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <span className="text-xs font-bold text-slate-600 block">Account Status</span>
                <span className="text-base font-black text-emerald-700 block mt-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Active &amp; Authenticated
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-black text-black mb-3">
                Granted Operational Capabilities
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {(user?.permissions && user.permissions.length > 0
                  ? user.permissions
                  : [
                      'inventory:read',
                      'inventory:manage',
                      'billing:create',
                      'billing:read',
                      'patients:read',
                      'appointments:read',
                    ]
                ).map((perm, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-teal-50/50 border border-teal-200 rounded-xl flex items-center gap-2.5"
                  >
                    <CheckSquare className="w-4 h-4 text-[#087E80] shrink-0" />
                    <span className="text-xs font-mono font-bold text-slate-900 truncate">
                      {perm}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 6: SECURITY & PASSWORD SETTINGS                                      */}
        {/* ========================================================================= */}
        {activeTab === 'security' && (
          <div className="max-w-xl bg-white rounded-2xl border border-slate-300 p-6 shadow-sm space-y-6">
            <div>
              <h3 className="text-base font-extrabold text-black flex items-center gap-2">
                <Lock className="w-5 h-5 text-[#087E80]" />
                Change Password
              </h3>
              <p className="text-xs font-bold text-slate-800 mt-1">
                Ensure your account is protected with a strong, distinct password.
              </p>
            </div>

            {pwdSuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            {pwdError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-extrabold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{pwdError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  value={pwdForm.current_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, current_password: e.target.value })
                  }
                  required
                  placeholder="••••••••••••"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={pwdForm.new_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, new_password: e.target.value })
                  }
                  required
                  placeholder="Min 6 characters"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-black mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={pwdForm.confirm_password}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, confirm_password: e.target.value })
                  }
                  required
                  placeholder="Repeat new password"
                  className="w-full text-xs font-bold px-3 py-2 border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] outline-hidden text-black"
                />
              </div>

              <button
                type="submit"
                disabled={pwdLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#087E80] text-white text-xs font-extrabold hover:bg-teal-700 transition cursor-pointer disabled:opacity-50 shadow-xs flex items-center justify-center gap-2"
              >
                <Key className="w-3.5 h-3.5" />
                {pwdLoading ? 'Updating Password...' : 'Update Password'}
              </button>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="max-w-6xl mx-auto py-12 text-center text-slate-800 font-bold">
            Loading doctor profile &amp; practice settings...
          </div>
        </DashboardLayout>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}
