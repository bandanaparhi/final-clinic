// Doctor Slot Availability helper data and functions

export const timeSlots = [
  { label: '9:00 AM', hour: 9, minute: 0, totalMinutes: 540 },
  { label: '9:30 AM', hour: 9, minute: 30, totalMinutes: 570 },
  { label: '10:00 AM', hour: 10, minute: 0, totalMinutes: 600 },
  { label: '10:30 AM', hour: 10, minute: 30, totalMinutes: 630 },
  { label: '11:00 AM', hour: 11, minute: 0, totalMinutes: 660 },
  { label: '11:30 AM', hour: 11, minute: 30, totalMinutes: 690 },
  { label: '12:00 PM', hour: 12, minute: 0, totalMinutes: 720 },
  { label: '12:30 PM', hour: 12, minute: 30, totalMinutes: 750 },
  { label: '1:00 PM', hour: 13, minute: 0, totalMinutes: 780, isLunch: true },
  { label: '1:30 PM', hour: 13, minute: 30, totalMinutes: 810, isLunch: true },
  { label: '2:00 PM', hour: 14, minute: 0, totalMinutes: 840 },
  { label: '2:30 PM', hour: 14, minute: 30, totalMinutes: 870 },
  { label: '3:00 PM', hour: 15, minute: 0, totalMinutes: 900 },
  { label: '3:30 PM', hour: 15, minute: 30, totalMinutes: 930 },
  { label: '4:00 PM', hour: 16, minute: 0, totalMinutes: 960 },
  { label: '4:30 PM', hour: 16, minute: 30, totalMinutes: 990 },
  { label: '5:00 PM', hour: 17, minute: 0, totalMinutes: 1020 },
  { label: '5:30 PM', hour: 17, minute: 30, totalMinutes: 1050 },
];

export const hourColumns = [
  '9:00 AM',
  '10:00 AM',
  '11:00 AM',
  '12:00 PM',
  '1:00 PM',
  '2:00 PM',
  '3:00 PM',
  '4:00 PM',
  '5:00 PM',
];

export const appointmentStatusColors = {
  Scheduled: {
    bg: 'bg-[#EBF5FF]',
    border: 'border-[#3B82F6]',
    text: 'text-[#1E40AF]',
    dot: 'bg-[#3B82F6]',
    label: 'Scheduled',
  },
  'In Consultation': {
    bg: 'bg-[#F3E8FF]',
    border: 'border-[#A855F7]',
    text: 'text-[#6B21A8]',
    dot: 'bg-[#A855F7]',
    label: 'In Consultation',
  },
  Completed: {
    bg: 'bg-[#ECFDF5]',
    border: 'border-[#10B981]',
    text: 'text-[#065F46]',
    dot: 'bg-[#10B981]',
    label: 'Completed',
  },
  Cancelled: {
    bg: 'bg-[#FFFBEB]',
    border: 'border-[#F59E0B]',
    text: 'text-[#92400E]',
    dot: 'bg-[#F59E0B]',
    label: 'Cancelled',
  },
  'No Show': {
    bg: 'bg-[#FEF2F2]',
    border: 'border-[#EF4444]',
    text: 'text-[#991B1B]',
    dot: 'bg-[#EF4444]',
    label: 'No Show',
  },
};
