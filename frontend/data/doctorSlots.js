export const WEEK_DAYS = [
  { key: 'Mon', label: 'Monday', short: 'Mon' },
  { key: 'Tue', label: 'Tuesday', short: 'Tue' },
  { key: 'Wed', label: 'Wednesday', short: 'Wed' },
  { key: 'Thu', label: 'Thursday', short: 'Thu' },
  { key: 'Fri', label: 'Friday', short: 'Fri' },
  { key: 'Sat', label: 'Saturday', short: 'Sat' },
  { key: 'Sun', label: 'Sunday', short: 'Sun' },
];

export function createDefaultDaySlots() {
  return {
    Mon: {
      enabled: true,
      slots: [
        { id: 'mon_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        { id: 'mon_s2', name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
      ],
    },
    Tue: {
      enabled: true,
      slots: [
        { id: 'tue_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        { id: 'tue_s2', name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
      ],
    },
    Wed: {
      enabled: true,
      slots: [
        { id: 'wed_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        { id: 'wed_s2', name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
      ],
    },
    Thu: {
      enabled: true,
      slots: [
        { id: 'thu_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        { id: 'thu_s2', name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
      ],
    },
    Fri: {
      enabled: true,
      slots: [
        { id: 'fri_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
        { id: 'fri_s2', name: 'Evening OPD', startTime: '04:00 PM', endTime: '08:00 PM', maxCapacity: 10 },
      ],
    },
    Sat: {
      enabled: true,
      slots: [
        { id: 'sat_s1', name: 'Morning OPD', startTime: '09:00 AM', endTime: '01:00 PM', maxCapacity: 10 },
      ],
    },
    Sun: {
      enabled: false,
      slots: [
        { id: 'sun_s1', name: 'Morning OPD', startTime: '10:00 AM', endTime: '01:00 PM', maxCapacity: 8 },
      ],
    },
  };
}

/**
 * Get day key (Mon, Tue, etc.) from a date string (YYYY-MM-DD or DD/MM/YYYY)
 */
export function getDayKeyFromDate(dateStr) {
  if (!dateStr) return 'Mon';
  try {
    let d;
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      // DD/MM/YYYY
      d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    } else {
      d = new Date(dateStr);
    }
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return dayNames[d.getDay()] || 'Mon';
  } catch (e) {
    return 'Mon';
  }
}

/**
 * Get the doctor's active slots for a specific day or date
 */
export function getDoctorSlotsForDay(doctor, dateOrDayKey) {
  if (!doctor) return [];
  const dayKey = dateOrDayKey && dateOrDayKey.length === 3 ? dateOrDayKey : getDayKeyFromDate(dateOrDayKey);
  const daySlots = doctor.daySlots || doctor.day_slots || doctor.slot1?.day_slots;

  if (daySlots && daySlots[dayKey]) {
    const config = daySlots[dayKey];
    if (config.enabled === false) return [];
    return config.slots || [];
  }

  // Fallback to legacy workingDays and slot1/slot2
  const workingDays = doctor.workingDays || doctor.working_days || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  if (!workingDays.includes(dayKey)) return [];

  const legacySlots = [];
  if (doctor.slot1 && doctor.slot1.startTime) {
    legacySlots.push({
      id: 'legacy_s1',
      name: doctor.slot1.name || 'Morning OPD',
      startTime: doctor.slot1.startTime || '09:00 AM',
      endTime: doctor.slot1.endTime || '01:00 PM',
      maxCapacity: doctor.slot1.maxCapacity || 10,
    });
  }
  if (doctor.slot2 && doctor.slot2.startTime) {
    legacySlots.push({
      id: 'legacy_s2',
      name: doctor.slot2.name || 'Evening OPD',
      startTime: doctor.slot2.startTime || '04:00 PM',
      endTime: doctor.slot2.endTime || '08:00 PM',
      maxCapacity: doctor.slot2.maxCapacity || 10,
    });
  }
  return legacySlots;
}

/**
 * Convert time string like "09:00 AM", "01:00 PM" into minutes from midnight (0..1439)
 */
export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/(\d+):(\d+)\s*(AM|PM)?/i);
  if (!match) return 0;
  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const ampm = match[3] ? match[3].toUpperCase() : null;

  if (ampm === 'PM' && hours < 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

/**
 * Check if a specific slot timing has passed for a given date
 * (Only applies if date is TODAY and current time exceeds the slot's endTime)
 */
export function isSlotExpiredForDate(slot, dateStr) {
  if (!slot || !dateStr) return false;

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayIso = `${y}-${m}-${d}`;

  let targetDateIso = dateStr;
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      targetDateIso = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  } else {
    targetDateIso = dateStr.slice(0, 10);
  }

  // If date is in the past, all slots are closed
  if (targetDateIso < todayIso) return true;

  // If date is in the future, slots haven't happened yet -> not expired
  if (targetDateIso > todayIso) return false;

  // Date is TODAY: compare current time with slot end time
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const endTimeStr = slot.endTime || slot.end_time || slot.startTime || slot.start_time;
  const endMinutes = parseTimeToMinutes(endTimeStr);

  return currentMinutes >= endMinutes;
}

/**
 * Select the most suitable active slot according to current time:
 * - If currentSelectedId is provided, valid, and not expired, keep it.
 * - If date is TODAY, pick the currently ongoing slot or the next upcoming non-expired slot.
 * - Otherwise, automatically select the first non-expired slot.
 */
export function getAutoSelectedSlotId(slots, dateStr, currentSelectedId = null) {
  if (!slots || slots.length === 0) return '';

  const activeSlots = slots.filter((s) => !isSlotExpiredForDate(s, dateStr));
  if (activeSlots.length === 0) return '';

  // If currently selected slot is still valid and not expired, keep it
  if (currentSelectedId && activeSlots.some((s) => s.id === currentSelectedId)) {
    return currentSelectedId;
  }

  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const todayIso = `${y}-${m}-${d}`;

  let targetDateIso = dateStr;
  if (dateStr && dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      targetDateIso = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
    }
  } else if (dateStr) {
    targetDateIso = dateStr.slice(0, 10);
  }

  // If date is TODAY: prioritize ongoing slot, or first upcoming slot
  if (targetDateIso === todayIso) {
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    // 1. Is any active slot ongoing right now? (start <= now < end)
    const ongoingSlot = activeSlots.find((s) => {
      const startMin = parseTimeToMinutes(s.startTime || s.start_time);
      const endMin = parseTimeToMinutes(s.endTime || s.end_time);
      return currentMinutes >= startMin && currentMinutes < endMin;
    });
    if (ongoingSlot) {
      return ongoingSlot.id;
    }

    // 2. Otherwise find the earliest upcoming slot (start > currentMinutes)
    const upcomingSlot = activeSlots.find((s) => {
      const startMin = parseTimeToMinutes(s.startTime || s.start_time);
      return startMin > currentMinutes;
    });
    if (upcomingSlot) {
      return upcomingSlot.id;
    }
  }

  // Fallback to first active slot
  return activeSlots[0].id;
}

/**
 * Format schedule summary for table display (e.g. "Mon-Fri: 2 slots · Sat: 1 slot")
 */
export function formatDoctorScheduleSummary(doctor) {
  if (!doctor) return 'Schedule not set';
  const daySlots = doctor.daySlots || doctor.day_slots || doctor.slot1?.day_slots;
  if (!daySlots) {
    const days = (doctor.workingDays || doctor.working_days || []).join(', ');
    return days ? `${days} (2 sessions)` : 'Mon-Sat (2 sessions)';
  }

  const activeDays = WEEK_DAYS.filter((d) => daySlots[d.key]?.enabled && (daySlots[d.key]?.slots?.length || 0) > 0);
  if (activeDays.length === 0) return 'No active slots';

  const parts = activeDays.map((d) => {
    const count = daySlots[d.key]?.slots?.length || 0;
    return `${d.key}: ${count} slot${count > 1 ? 's' : ''}`;
  });

  return parts.slice(0, 3).join(', ') + (parts.length > 3 ? ` +${parts.length - 3} more` : '');
}
