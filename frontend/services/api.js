const API_BASE =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'
    : 'http://localhost:8000/api/v1';

export function normalizeAppointment(apt) {
  if (!apt) return null;
  const serial = apt.serial_no ?? apt.serialNo ?? 1;
  const token = apt.token || `#${serial}`;
  const startTime = apt.start_time ?? apt.startTime ?? '09:00 AM';
  const endTime = apt.end_time ?? apt.endTime ?? '09:30 AM';

  return {
    ...apt,
    id: apt.id,
    serialNo: serial,
    serial_no: serial,
    token: token,
    patientId: apt.patient_id ?? apt.patientId ?? null,
    patient_id: apt.patient_id ?? apt.patientId ?? null,
    patientName: apt.patient_name ?? apt.patientName ?? 'Walk-in Patient',
    patient_name: apt.patient_name ?? apt.patientName ?? 'Walk-in Patient',
    patientPhone: apt.patient_phone ?? apt.patientPhone ?? '',
    patient_phone: apt.patient_phone ?? apt.patientPhone ?? '',
    doctorId: apt.doctor_id ?? apt.doctorId ?? '',
    doctor_id: apt.doctor_id ?? apt.doctorId ?? '',
    doctorName: apt.doctor_name ?? apt.doctorName ?? '',
    doctor_name: apt.doctor_name ?? apt.doctorName ?? '',
    specialization: apt.specialization ?? 'General OPD',
    date: apt.date,
    startTime: startTime,
    start_time: startTime,
    endTime: endTime,
    end_time: endTime,
    startMinutes: apt.start_minutes ?? apt.startMinutes ?? 540,
    endMinutes: apt.end_minutes ?? apt.endMinutes ?? 570,
    status: apt.status || 'Scheduled',
    appointmentType: apt.appointment_type ?? apt.appointmentType ?? 'General Consultation',
    appointment_type: apt.appointment_type ?? apt.appointmentType ?? 'General Consultation',
    notes: apt.notes || '',
    bookedAt:
      apt.booked_at ||
      apt.bookedAt ||
      (apt.created_at
        ? new Date(apt.created_at).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null),
    booked_at:
      apt.booked_at ||
      apt.bookedAt ||
      (apt.created_at
        ? new Date(apt.created_at).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
        : null),
    preferredTimeSlot:
      apt.preferred_time_slot ||
      apt.preferredTimeSlot ||
      startTime,
    preferred_time_slot:
      apt.preferred_time_slot ||
      apt.preferredTimeSlot ||
      startTime,
    createdAt: apt.created_at ?? apt.createdAt,
  };
}

export function toBackendPayload(apt) {
  const getActualNowTime = () =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });

  const preferredTime =
    apt.preferredTimeSlot ||
    apt.preferred_time_slot ||
    apt.startTime ||
    apt.start_time ||
    getActualNowTime();

  let startMinutes = 540;
  const sTime = preferredTime;
  const match = sTime.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const ampm = match[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    startMinutes = h * 60 + m;
  }

  const todayStr = new Date().toISOString().split('T')[0];

  return {
    patient_name: apt.patientName || apt.patient_name || 'Patient',
    patient_phone: apt.patientPhone || apt.patient_phone || '',
    patient_id: apt.patientId || apt.patient_id || null,
    patient_dob: apt.patientDob || apt.patient_dob || apt.dob || null,
    patient_blood_group: apt.patientBloodGroup || apt.patient_blood_group || apt.bloodGroup || null,
    patient_gender: apt.patientGender || apt.patient_gender || apt.gender || null,
    patient_age: apt.patientAge || apt.patient_age || apt.age ? parseInt(apt.patientAge || apt.patient_age || apt.age, 10) : null,
    patient_email: apt.patientEmail || apt.patient_email || apt.email || null,
    patient_address: apt.patientAddress || apt.patient_address || apt.address || null,
    patient_allergies: apt.patientAllergies || apt.patient_allergies || apt.allergies || null,
    doctor_id: apt.doctorId || apt.doctor_id || undefined,
    doctor_name: apt.doctorName || apt.doctor_name || undefined,
    specialization: apt.specialization || 'General OPD',
    date: apt.date || todayStr,
    start_time: preferredTime,
    preferred_time_slot: preferredTime,
    end_time: apt.endTime || apt.end_time || '09:30 AM',
    start_minutes: startMinutes,
    end_minutes: startMinutes + 30,
    status: apt.status || 'Scheduled',
    appointment_type: apt.appointmentType || apt.appointment_type || 'General Consultation',
    notes: apt.notes || '',
    booked_at:
      apt.bookedAt ||
      apt.booked_at ||
      new Date().toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
  };
}

async function requestApi(endpoint, options = {}) {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  
  const baseBackend = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';
  const urlsToTry = [
    `${baseBackend}${cleanEndpoint}`,
    `http://127.0.0.1:8000/api/v1${cleanEndpoint}`,
    `/api/v1${cleanEndpoint}`,
  ];

  let lastError = null;
  for (const url of urlsToTry) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, {
        ...options,
        signal: options.signal || controller.signal,
      });
      clearTimeout(timeoutId);
      if (res.ok || res.status < 500) {
        return res;
      }
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error(`Failed to connect to API on ${endpoint}`);
}

/**
 * Fetch all appointments from the PostgreSQL database
 */
export async function getAppointments(filters = {}) {
  try {
    const params = new URLSearchParams();
    if (filters.date) params.append('date', filters.date);
    if (filters.doctor_id) params.append('doctor_id', filters.doctor_id);
    if (filters.status && filters.status !== 'All') params.append('status', filters.status);
    if (filters.search) params.append('search', filters.search);

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const res = await requestApi(`/appointments/${queryString}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!res.ok) {
      console.error(`Failed to fetch appointments: ${res.status} ${res.statusText}`);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data) ? data.map(normalizeAppointment) : [];
  } catch (error) {
    console.error('Network error fetching appointments:', error);
    return [];
  }
}

/**
 * Create and persist a new appointment permanently into PostgreSQL database
 */
export async function createAppointment(appointmentData) {
  try {
    const payload = toBackendPayload(appointmentData);
    const res = await requestApi('/appointments/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`Failed to create appointment in database: ${res.status}`, errText);
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const saved = await res.json();
    return normalizeAppointment(saved);
  } catch (error) {
    console.error('Error in createAppointment:', error);
    throw error;
  }
}

/**
 * Update an appointment in PostgreSQL database
 */
export async function updateAppointment(appointmentId, updates) {
  try {
    const backendUpdates = {};
    if (updates.status !== undefined) backendUpdates.status = updates.status;
    if (updates.date !== undefined) backendUpdates.date = updates.date;
    if (updates.startTime !== undefined || updates.start_time !== undefined) {
      backendUpdates.start_time = updates.startTime || updates.start_time;
    }
    if (updates.endTime !== undefined || updates.end_time !== undefined) {
      backendUpdates.end_time = updates.endTime || updates.end_time;
    }
    if (updates.doctorId !== undefined || updates.doctor_id !== undefined) {
      backendUpdates.doctor_id = updates.doctorId || updates.doctor_id;
    }
    if (updates.doctorName !== undefined || updates.doctor_name !== undefined) {
      backendUpdates.doctor_name = updates.doctorName || updates.doctor_name;
    }
    if (updates.notes !== undefined) backendUpdates.notes = updates.notes;

    const res = await requestApi(`/appointments/${appointmentId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(backendUpdates),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`Failed to update appointment: ${res.status}`, errText);
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const updated = await res.json();
    return normalizeAppointment(updated);
  } catch (error) {
    console.error('Error in updateAppointment:', error);
    throw error;
  }
}

/**
 * Delete / remove an appointment from PostgreSQL database
 */
export async function deleteAppointment(appointmentId) {
  try {
    const res = await requestApi(`/appointments/${appointmentId}`, {
      method: 'DELETE',
    });

    if (!res.ok && res.status !== 404) {
      console.error(`Failed to delete appointment: ${res.status}`);
      throw new Error(`Server returned ${res.status}`);
    }

    return true;
  } catch (error) {
    console.error('Error in deleteAppointment:', error);
    throw error;
  }
}

/**
 * Doctor helpers & API
 */
export function normalizeDoctor(doc) {
  if (!doc) return null;
  const daySlots = doc.day_slots || doc.daySlots || doc.slot1?.day_slots || null;
  return {
    ...doc,
    id: doc.id,
    name: doc.name,
    specialization: doc.specialization,
    avatar: doc.avatar || 'DR',
    avatarBg: doc.avatar_bg || doc.avatarBg || 'bg-teal-600',
    available: doc.available ?? true,
    status: doc.status || 'Active',
    room: doc.room || 'OPD-101',
    phone: doc.phone || '+91 98765 43210',
    email: doc.email || '',
    workingDays: doc.working_days || doc.workingDays || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    slot1: doc.slot1 || { name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
    slot2: doc.slot2 || { name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
    daySlots: daySlots,
    day_slots: daySlots,
    consultationFee: doc.consultationFee || doc.consultation_fee || '₹700',
    consultation_fee: doc.consultationFee || doc.consultation_fee || '₹700',
  };
}

export async function getDoctors() {
  try {
    const res = await requestApi('/doctors/', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.map(normalizeDoctor) : [];
  } catch (err) {
    console.error('Error fetching doctors:', err);
    return [];
  }
}

export function normalizePatient(p) {
  if (!p) return null;
  const rawMobile = p.mobile || p.phone || '';
  const phone = p.formatted_mobile || rawMobile;
  const vitals = typeof p.vitals === 'object' && p.vitals !== null ? p.vitals : {};
  const weight = p.weight || vitals.weight || '';
  return {
    ...p,
    id: p.id,
    patientId: p.id,
    name: p.name,
    client: p.name,
    patientName: p.name,
    phone: phone,
    patientPhone: phone,
    mobile: rawMobile,
    formattedMobile: phone,
    formatted_mobile: phone,
    dob: p.dob || '',
    weight: weight,
    gender: p.gender || 'Unknown',
    age: p.age ?? 30,
    bloodGroup: p.blood_group || p.bloodGroup || 'O+',
    blood_group: p.blood_group || p.bloodGroup || 'O+',
    doctor: p.doctor || '',
    type: p.type || 'General OPD',
    department: p.type || 'General OPD',
    diagnosis: p.diagnosis || '',
    allergies: p.allergies || '',
    vitals: { ...vitals, weight: weight },
    notes: p.notes || '',
    email: p.email || '',
    address: p.address || '',
    avatar: p.avatar,
    avatarBg: p.avatar_bg || p.avatarBg || 'bg-teal-600',
  };
}

export async function getPatients(search = '') {
  try {
    const qs = search ? `?search=${encodeURIComponent(search)}` : '';
    const res = await requestApi(`/patients/${qs}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.map(normalizePatient) : [];
  } catch (err) {
    console.error('Error fetching patients:', err);
    return [];
  }
}

export async function getPatient(patientId) {
  try {
    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return normalizePatient(data);
  } catch (err) {
    console.error(`Error fetching patient ${patientId}:`, err);
    return null;
  }
}

export async function createPatient(patientData) {
  try {
    const rawMobile = patientData.mobile ? patientData.mobile.replace(/[^0-9]/g, '').slice(-10) : '';
    const weightVal = patientData.weight || (patientData.vitals && patientData.vitals.weight) || null;
    const vitalsObj = patientData.vitals ? { ...patientData.vitals } : {};
    if (weightVal) vitalsObj.weight = weightVal;

    const payload = {
      id: patientData.id || undefined,
      name: patientData.name || patientData.client,
      mobile: rawMobile || patientData.mobile,
      age: patientData.age ? parseInt(patientData.age, 10) : null,
      dob: patientData.dob || null,
      weight: weightVal,
      gender: patientData.gender || null,
      blood_group: patientData.bloodGroup || patientData.blood_group || null,
      type: patientData.type || patientData.department || 'General OPD',
      email: patientData.email || null,
      address: patientData.address || null,
      doctor: patientData.doctor || null,
      diagnosis: patientData.diagnosis || null,
      allergies: patientData.allergies || null,
      vitals: vitalsObj,
      notes: patientData.notes || null,
    };
    const res = await requestApi('/patients/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return normalizePatient(data);
  } catch (err) {
    console.error('Error creating patient:', err);
    throw err;
  }
}

export async function updatePatient(patientId, patientData) {
  try {
    const rawMobile = patientData.mobile ? patientData.mobile.replace(/[^0-9]/g, '').slice(-10) : undefined;
    const weightVal = patientData.weight || (patientData.vitals && patientData.vitals.weight) || undefined;
    const vitalsObj = patientData.vitals ? { ...patientData.vitals } : {};
    if (weightVal) {
      vitalsObj.weight = weightVal;
    }

    const payload = {
      name: patientData.name || patientData.client,
      mobile: rawMobile,
      age: patientData.age ? parseInt(patientData.age, 10) : undefined,
      dob: patientData.dob || undefined,
      weight: weightVal,
      gender: patientData.gender || undefined,
      blood_group: patientData.bloodGroup || patientData.blood_group || undefined,
      type: patientData.type || patientData.department || undefined,
      email: patientData.email || undefined,
      address: patientData.address || undefined,
      doctor: patientData.doctor || undefined,
      diagnosis: patientData.diagnosis || undefined,
      allergies: patientData.allergies || undefined,
      vitals: Object.keys(vitalsObj).length > 0 ? vitalsObj : undefined,
      notes: patientData.notes || undefined,
    };

    // Remove undefined keys
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return normalizePatient(data);
  } catch (err) {
    console.error(`Error updating patient ${patientId}:`, err);
    throw err;
  }
}

export async function deletePatient(patientId) {
  try {
    const res = await requestApi(`/patients/${encodeURIComponent(patientId)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error deleting patient:', err);
    throw err;
  }
}


export async function createDoctor(doctorData) {
  try {
    const payload = {
      name: doctorData.name,
      specialization: doctorData.specialization,
      avatar: doctorData.avatar || 'DR',
      avatar_bg: doctorData.avatarBg || doctorData.avatar_bg || 'bg-teal-600',
      available: doctorData.status === 'Active',
      status: doctorData.status || 'Active',
      room: doctorData.room || 'OPD-101',
      phone: doctorData.phone || '+91 98765 43210',
      email: doctorData.email || '',
      working_days: doctorData.workingDays || doctorData.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      slot1: doctorData.slot1,
      slot2: doctorData.slot2,
      day_slots: doctorData.daySlots || doctorData.day_slots,
    };
    if (doctorData.id) payload.id = doctorData.id;

    const res = await requestApi('/doctors/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const saved = await res.json();
    return normalizeDoctor(saved);
  } catch (err) {
    console.error('Error creating doctor:', err);
    throw err;
  }
}

export async function updateDoctor(doctorId, doctorData) {
  try {
    const payload = {
      name: doctorData.name,
      specialization: doctorData.specialization,
      status: doctorData.status,
      available: doctorData.status === 'Active',
      room: doctorData.room,
      phone: doctorData.phone,
      email: doctorData.email,
      working_days: doctorData.workingDays || doctorData.working_days,
      slot1: doctorData.slot1,
      slot2: doctorData.slot2,
      day_slots: doctorData.daySlots || doctorData.day_slots,
    };

    const res = await requestApi(`/doctors/${doctorId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Server returned ${res.status}: ${errText}`);
    }

    const updated = await res.json();
    return normalizeDoctor(updated);
  } catch (err) {
    console.error('Error updating doctor:', err);
    throw err;
  }
}

export async function deleteDoctor(doctorId) {
  try {
    const res = await requestApi(`/doctors/${doctorId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Error deleting doctor:', err);
    throw err;
  }
}

// ==========================================
// PHARMACY & INVENTORY SERVICES
// ==========================================

export function normalizeMedicine(m) {
  if (!m) return null;
  const stockQty = m.stock_qty ?? m.stockQuantity ?? 0;
  const reorder = m.reorder_level ?? m.reorderLevel ?? m.minimumStock ?? 20;
  let status = m.status;
  if (!status) {
    if (stockQty <= 0) status = 'Out of Stock';
    else if (stockQty <= reorder) status = 'Low Stock';
    else status = 'In Stock';
  }

  return {
    ...m,
    id: m.id,
    name: m.name,
    genericName: m.generic_name || m.genericName || '',
    brandName: m.name,
    category: m.category || 'General',
    dosageForm: m.dosage_form || m.dosageForm || 'Tablet',
    strength: m.strength || '',
    stockQuantity: stockQty,
    stock_qty: stockQty,
    reorderLevel: reorder,
    reorder_level: reorder,
    minimumStock: reorder,
    unitPrice: m.unit_price ?? m.unitPrice ?? m.sellingPrice ?? 0,
    unit_price: m.unit_price ?? m.unitPrice ?? m.sellingPrice ?? 0,
    sellingPrice: m.unit_price ?? m.unitPrice ?? m.sellingPrice ?? 0,
    costPrice: m.cost_price ?? m.costPrice ?? m.purchasePrice ?? 0,
    cost_price: m.cost_price ?? m.costPrice ?? m.purchasePrice ?? 0,
    purchasePrice: m.cost_price ?? m.costPrice ?? m.purchasePrice ?? 0,
    gstPercent: m.gst_percent ?? m.gstPercent ?? 12,
    batchNumber: m.batch_no || m.batchNumber || 'BAT-001',
    batch_no: m.batch_no || m.batchNumber || 'BAT-001',
    expiryDate: m.expiry_date || m.expiryDate || '2027-12-31',
    expiry_date: m.expiry_date || m.expiryDate || '2027-12-31',
    manufacturer: m.manufacturer || 'Standard Pharma',
    rackLocation: m.rack_location || m.rackLocation || 'Shelf A-1',
    status: status,
    sku: m.sku || m.id,
  };
}

export async function getMedicines(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.category && params.category !== 'ALL') query.set('category', params.category);
    if (params.search) query.set('search', params.search);
    if (params.lowStock) query.set('low_stock', 'true');
    const qs = query.toString() ? `?${query.toString()}` : '';

    const res = await requestApi(`/pharmacy/medicines${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (data || []).map(normalizeMedicine);
  } catch (err) {
    console.error('Error fetching medicines:', err);
    return [];
  }
}

export async function createMedicine(medData) {
  try {
    const payload = {
      name: medData.name,
      generic_name: medData.genericName || medData.generic_name,
      category: medData.category || 'General',
      dosage_form: medData.dosageForm || medData.dosage_form || 'Tablet',
      strength: medData.strength || '',
      stock_qty: parseInt(medData.stockQuantity || medData.stock_qty || 0, 10),
      reorder_level: parseInt(medData.minimumStock || medData.reorder_level || 20, 10),
      unit_price: parseFloat(medData.unitPrice || medData.unit_price || 0),
      cost_price: parseFloat(medData.costPrice || medData.cost_price || 0),
      gst_percent: parseFloat(medData.gstPercent || medData.gst_percent || 12),
      batch_no: medData.batchNumber || medData.batch_no || 'BAT-001',
      expiry_date: medData.expiryDate || medData.expiry_date || '2027-12-31',
      manufacturer: medData.manufacturer || 'Standard Pharma',
      rack_location: medData.rackLocation || medData.rack_location || 'Shelf A-1',
      sku: medData.sku || undefined,
    };

    const res = await requestApi('/pharmacy/medicines', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const created = await res.json();
    return normalizeMedicine(created);
  } catch (err) {
    console.error('Error creating medicine:', err);
    throw err;
  }
}

export async function updateMedicine(medId, medData) {
  try {
    const payload = {
      name: medData.name,
      generic_name: medData.genericName || medData.generic_name,
      category: medData.category,
      dosage_form: medData.dosageForm || medData.dosage_form,
      strength: medData.strength,
      stock_qty: medData.stockQuantity !== undefined ? parseInt(medData.stockQuantity, 10) : undefined,
      reorder_level: medData.minimumStock !== undefined ? parseInt(medData.minimumStock, 10) : undefined,
      unit_price: medData.unitPrice !== undefined ? parseFloat(medData.unitPrice) : undefined,
      cost_price: medData.costPrice !== undefined ? parseFloat(medData.costPrice) : undefined,
      gst_percent: medData.gstPercent !== undefined ? parseFloat(medData.gstPercent) : undefined,
      batch_no: medData.batchNumber || medData.batch_no,
      expiry_date: medData.expiryDate || medData.expiry_date,
      manufacturer: medData.manufacturer,
      rack_location: medData.rackLocation || medData.rack_location,
    };

    const res = await requestApi(`/pharmacy/medicines/${medId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    return normalizeMedicine(updated);
  } catch (err) {
    console.error('Error updating medicine:', err);
    throw err;
  }
}

export async function deleteMedicine(medId) {
  try {
    const res = await requestApi(`/pharmacy/medicines/${medId}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch (err) {
    console.error('Error deleting medicine:', err);
    throw err;
  }
}

export async function receiveStockIn(stockInData) {
  try {
    const payload = {
      medicine_id: stockInData.medicineId || stockInData.medicine_id,
      quantity: parseInt(stockInData.quantity, 10),
      batch_no: stockInData.batchNumber || stockInData.batch_no,
      expiry_date: stockInData.expiryDate || stockInData.expiry_date,
      cost_price: stockInData.unitCost ? parseFloat(stockInData.unitCost) : undefined,
      supplier_name: stockInData.supplier || stockInData.supplier_name,
      invoice_no: stockInData.invoiceNumber || stockInData.invoice_no,
      notes: stockInData.notes,
      performed_by: stockInData.receivedBy || 'Pharmacist',
    };

    const res = await requestApi('/pharmacy/stock-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error receiving stock in:', err);
    throw err;
  }
}

export async function adjustStock(adjData) {
  try {
    const payload = {
      medicine_id: adjData.medicineId || adjData.medicine_id,
      quantity_change: parseInt(adjData.quantityChange || adjData.quantity_change, 10),
      reason: adjData.reason || 'Audit Adjustment',
      reference_no: adjData.referenceNo || adjData.reference_no,
      notes: adjData.notes,
      performed_by: adjData.performedBy || 'Pharmacist',
    };

    const res = await requestApi('/pharmacy/stock-adjustment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error adjusting stock:', err);
    throw err;
  }
}

export async function dispenseMedicines(dispenseData) {
  try {
    const payload = {
      patient_id: dispenseData.patientId || dispenseData.patient_id,
      patient_name: dispenseData.patientName || dispenseData.patient_name,
      doctor_name: dispenseData.doctorName || dispenseData.doctor_name,
      items: (dispenseData.items || []).map((item) => ({
        medicine_id: item.medicineId || item.medicine_id,
        quantity: parseInt(item.quantity, 10),
        unit_price: item.unitPrice ? parseFloat(item.unitPrice) : undefined,
      })),
      discount_amount: parseFloat(dispenseData.discountAmount || 0),
      payment_mode: dispenseData.paymentMode || 'Cash',
      notes: dispenseData.notes,
    };

    const res = await requestApi('/pharmacy/dispense', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    return await res.json();
  } catch (err) {
    console.error('Error dispensing medicines:', err);
    throw err;
  }
}

export async function getStockMovements(medicineId = null) {
  try {
    const qs = medicineId ? `?medicine_id=${medicineId}` : '';
    const res = await requestApi(`/pharmacy/movements${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching stock movements:', err);
    return [];
  }
}

export async function getDispensingHistory() {
  try {
    const res = await requestApi('/pharmacy/dispensing');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching dispensing history:', err);
    return [];
  }
}

export async function getPharmacyAnalytics() {
  try {
    const res = await requestApi('/pharmacy/analytics');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching pharmacy analytics:', err);
    return null;
  }
}

// ==========================================
// BILLING & INVOICE API
// ==========================================

export function normalizeInvoice(inv) {
  if (!inv) return null;
  const total = Number(inv.total ?? inv.net_payable ?? 0);
  const subtotal = Number(inv.subtotal ?? inv.gross_total ?? total);
  const amountPaid = Number(inv.amount_paid ?? inv.amountPaid ?? (inv.status === 'Paid' || inv.payment_status === 'Paid' ? total : 0));
  const balanceDue = Number(inv.balance_due ?? inv.balanceDue ?? Math.max(0, total - amountPaid));
  const status = inv.payment_status || inv.status || (balanceDue <= 0.001 ? 'Paid' : amountPaid > 0 ? 'Partially Paid' : 'Pending');
  const paymentMethod = inv.payment_method || inv.paymentMethod || inv.payment_mode || 'Cash';
  const invoiceNumber = inv.invoice_number || inv.invoiceNumber || inv.id;

  return {
    ...inv,
    id: inv.id,
    invoiceNumber: invoiceNumber,
    invoice_number: invoiceNumber,
    date: inv.date,
    time: inv.time || '10:30 AM',
    dueDate: inv.due_date || inv.dueDate || inv.date,
    due_date: inv.due_date || inv.dueDate || inv.date,
    invoiceType: inv.invoice_type || inv.invoiceType || 'Consultation',
    invoice_type: inv.invoice_type || inv.invoiceType || 'Consultation',
    patientId: inv.patient_id || inv.patientId || '',
    patient_id: inv.patient_id || inv.patientId || '',
    patientName: inv.patient_name || inv.patientName || 'Patient',
    patient_name: inv.patient_name || inv.patientName || 'Patient',
    patientPhone: inv.patient_phone || inv.patientPhone || '',
    patient_phone: inv.patient_phone || inv.patientPhone || '',
    doctorId: inv.doctor_id || inv.doctorId || '',
    doctor_id: inv.doctor_id || inv.doctorId || '',
    doctorName: inv.doctor_name || inv.doctorName || '',
    doctor_name: inv.doctor_name || inv.doctorName || '',
    doctorSpecialty: inv.doctor_specialty || inv.doctorSpecialty || 'General OPD',
    doctor_specialty: inv.doctor_specialty || inv.doctorSpecialty || 'General OPD',
    items: Array.isArray(inv.items) ? inv.items : [],
    services: Array.isArray(inv.services) ? inv.services : [],
    medicines: Array.isArray(inv.medicines) ? inv.medicines : [],
    subtotal: subtotal,
    discount: Number(inv.discount || 0),
    taxPercentage: Number(inv.tax_percentage ?? inv.taxPercentage ?? 0),
    tax: Number(inv.tax ?? inv.tax_total ?? 0),
    total: total,
    netPayable: total,
    amountPaid: amountPaid,
    amount_paid: amountPaid,
    balanceDue: balanceDue,
    balance_due: balanceDue,
    status: status,
    paymentStatus: status,
    payment_status: status,
    paymentMethod: paymentMethod,
    payment_method: paymentMethod,
    payment_mode: paymentMethod,
    transactionReference: inv.transaction_reference || inv.transactionReference || '',
    transaction_reference: inv.transaction_reference || inv.transactionReference || '',
    paymentDate: inv.payment_date || inv.paymentDate || inv.date,
    summaryService: inv.summary_service || inv.summaryService || (inv.items?.[0]?.description || 'General Consultation'),
    summaryItems: inv.summary_items || inv.summaryItems || `${(inv.items || []).length} items`,
    notes: inv.notes || '',
    createdAt: inv.created_at || inv.createdAt,
  };
}

export async function getInvoices(params = {}) {
  try {
    const query = new URLSearchParams();
    if (params.date) query.set('date', params.date);
    if (params.fromDate) query.set('from_date', params.fromDate);
    if (params.toDate) query.set('to_date', params.toDate);
    if (params.patientName) query.set('patient_name', params.patientName);
    if (params.status && params.status !== 'ALL') query.set('payment_status', params.status);
    if (params.invoiceType && params.invoiceType !== 'ALL') query.set('invoice_type', params.invoiceType);
    if (params.search) query.set('search', params.search);

    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await requestApi(`/billing/${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return (data || []).map(normalizeInvoice);
  } catch (err) {
    console.error('Error fetching invoices:', err);
    return [];
  }
}

export async function getInvoiceById(invoiceId) {
  try {
    const res = await requestApi(`/billing/${invoiceId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return normalizeInvoice(data);
  } catch (err) {
    console.error(`Error fetching invoice ${invoiceId}:`, err);
    return null;
  }
}

export async function createInvoice(invoiceData) {
  try {
    const payload = {
      date: invoiceData.date || new Date().toISOString().split('T')[0],
      time: invoiceData.time || '10:30 AM',
      due_date: invoiceData.dueDate || invoiceData.due_date || invoiceData.date,
      invoice_type: invoiceData.invoiceType || invoiceData.invoice_type || 'Consultation',
      patient_id: invoiceData.patientId || invoiceData.patient_id,
      patient_name: invoiceData.patientName || invoiceData.patient_name,
      patient_phone: invoiceData.patientPhone || invoiceData.patient_phone,
      doctor_id: invoiceData.doctorId || invoiceData.doctor_id,
      doctor_name: invoiceData.doctorName || invoiceData.doctor_name,
      doctor_specialty: invoiceData.doctorSpecialty || invoiceData.doctor_specialty,
      items: invoiceData.items || [],
      subtotal: invoiceData.subtotal !== undefined ? Number(invoiceData.subtotal) : undefined,
      discount: invoiceData.discount !== undefined ? Number(invoiceData.discount) : undefined,
      tax_percentage: invoiceData.taxPercentage !== undefined ? Number(invoiceData.taxPercentage) : undefined,
      tax: invoiceData.tax !== undefined ? Number(invoiceData.tax) : undefined,
      total: invoiceData.total !== undefined ? Number(invoiceData.total) : undefined,
      amount_paid: invoiceData.amountPaid !== undefined ? Number(invoiceData.amountPaid) : undefined,
      payment_method: invoiceData.paymentMethod || invoiceData.payment_mode || 'Cash',
      payment_status: invoiceData.status || invoiceData.paymentStatus || 'Paid',
      transaction_reference: invoiceData.transactionReference || invoiceData.transaction_reference,
      notes: invoiceData.notes,
    };

    const res = await requestApi('/billing/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const created = await res.json();
    return normalizeInvoice(created);
  } catch (err) {
    console.error('Error creating invoice:', err);
    throw err;
  }
}

export async function updateInvoice(invoiceId, invoiceData) {
  try {
    const payload = {
      items: invoiceData.items,
      subtotal: invoiceData.subtotal !== undefined ? Number(invoiceData.subtotal) : undefined,
      discount: invoiceData.discount !== undefined ? Number(invoiceData.discount) : undefined,
      tax: invoiceData.tax !== undefined ? Number(invoiceData.tax) : undefined,
      total: invoiceData.total !== undefined ? Number(invoiceData.total) : undefined,
      amount_paid: invoiceData.amountPaid !== undefined ? Number(invoiceData.amountPaid) : undefined,
      payment_status: invoiceData.status || invoiceData.paymentStatus,
      payment_method: invoiceData.paymentMethod || invoiceData.payment_mode,
      notes: invoiceData.notes,
      transaction_reference: invoiceData.transactionReference,
    };

    const res = await requestApi(`/billing/${invoiceId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const updated = await res.json();
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error updating invoice:', err);
    throw err;
  }
}

export async function recordInvoicePayment(invoiceId, paymentData) {
  try {
    const payload = {
      invoice_id: invoiceId,
      payment_amount: Number(paymentData.paymentAmount || paymentData.amount),
      payment_method: paymentData.paymentMethod || paymentData.method || 'UPI',
      transaction_reference: paymentData.transactionReference || paymentData.transaction_reference,
      date: paymentData.date || new Date().toISOString().split('T')[0],
      notes: paymentData.notes,
    };

    const res = await requestApi(`/billing/${invoiceId}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Server returned ${res.status}: ${err}`);
    }

    const updated = await res.json();
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error recording payment:', err);
    throw err;
  }
}

export async function cancelInvoice(invoiceId, reason) {
  try {
    const res = await requestApi(`/billing/${invoiceId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Patient requested cancellation' }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error cancelling invoice:', err);
    throw err;
  }
}

export async function refundInvoice(invoiceId, refundData) {
  try {
    const payload = {
      refund_amount: Number(refundData.refundAmount || refundData.amount),
      refund_reason: refundData.refundReason || 'Treatment cancelled or overbilled',
      refund_mode: refundData.refundMode || refundData.mode || 'UPI',
    };

    const res = await requestApi(`/billing/${invoiceId}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const updated = await res.json();
    return normalizeInvoice(updated);
  } catch (err) {
    console.error('Error refunding invoice:', err);
    throw err;
  }
}

export async function getBillingAnalytics() {
  try {
    const res = await requestApi('/billing/analytics');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching billing analytics:', err);
    return null;
  }
}

export async function getBillingPayments() {
  try {
    const res = await requestApi('/billing/payments');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching billing payments:', err);
    return [];
  }
}

export async function getClinicalServices() {
  try {
    const res = await requestApi('/billing/services');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching clinical services:', err);
    return [];
  }
}

export async function getDashboardMetrics() {
  try {
    const res = await requestApi('/dashboard/metrics');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.error('Error fetching dashboard metrics:', err);
    return null;
  }
}



