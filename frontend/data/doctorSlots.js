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
