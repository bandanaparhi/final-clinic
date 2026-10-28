// Doctor Follow-ups Management System synchronized with DB
export const mockDoctorsList = [
  { id: 'DOC-893', name: 'Dr. jiyu', specialization: 'Dermatology' },
  { id: 'DOC-102', name: 'Dr. Rajesh Sharma', specialization: 'Cardiology' },
  { id: 'DOC-103', name: 'Dr. Priya Venkat', specialization: 'Pediatrics' },
];

export const mockPatientsPool = [
  { id: 'UHID-2026-1001', patientId: 'UHID-2026-1001', name: 'Vikram Malhotra', patientName: 'Vikram Malhotra', phone: '+91 98765 01234', patientPhone: '+91 98765 01234', doctorId: 'DOC-893', doctorName: 'Dr. jiyu' },
  { id: 'UHID-2026-1002', patientId: 'UHID-2026-1002', name: 'Pooja Sharma', patientName: 'Pooja Sharma', phone: '+91 98234 56789', patientPhone: '+91 98234 56789', doctorId: 'DOC-893', doctorName: 'Dr. jiyu' },
  { id: 'UHID-2026-1003', patientId: 'UHID-2026-1003', name: 'Ramesh Iyer', patientName: 'Ramesh Iyer', phone: '+91 98451 23456', patientPhone: '+91 98451 23456', doctorId: 'DOC-102', doctorName: 'Dr. Rajesh Sharma' },
  { id: 'UHID-2026-1004', patientId: 'UHID-2026-1004', name: 'Aarav Gupta', patientName: 'Aarav Gupta', phone: '+91 99887 76655', patientPhone: '+91 99887 76655', doctorId: 'DOC-103', doctorName: 'Dr. Priya Venkat' },
  { id: 'UHID-2026-1005', patientId: 'UHID-2026-1005', name: 'Kavita Rao', patientName: 'Kavita Rao', phone: '+91 96543 21098', patientPhone: '+91 96543 21098', doctorId: 'DOC-102', doctorName: 'Dr. Rajesh Sharma' },
];

export const mockPatientsDirectory = mockPatientsPool;

export const initialFollowUps = [
  {
    id: 'FOL-101',
    patientName: 'Vikram Malhotra',
    patientId: 'UHID-2026-1001',
    patientPhone: '+91 98765 01234',
    doctorName: 'Dr. jiyu',
    specialization: 'Dermatology',
    followUpType: 'Routine Review',
    followUpDate: '2026-10-30',
    followUpTime: '10:00 AM',
    duration: '20 mins',
    status: 'Scheduled',
    reason: 'Follow-up on contact dermatitis recovery.',
    notes: 'Evaluate response to topical corticosteroid.',
  },
  {
    id: 'FOL-102',
    patientName: 'Pooja Sharma',
    patientId: 'UHID-2026-1002',
    patientPhone: '+91 98234 56789',
    doctorName: 'Dr. jiyu',
    specialization: 'Dermatology',
    followUpType: 'Post-Procedure Review',
    followUpDate: '2026-10-31',
    followUpTime: '11:00 AM',
    duration: '20 mins',
    status: 'Scheduled',
    reason: 'Post chemical peel skin barrier assessment.',
    notes: 'Check for erythema or peeling.',
  },
  {
    id: 'FOL-103',
    patientName: 'Ramesh Iyer',
    patientId: 'UHID-2026-1003',
    patientPhone: '+91 98451 23456',
    doctorName: 'Dr. Rajesh Sharma',
    specialization: 'Cardiology',
    followUpType: 'Chronic Condition Check',
    followUpDate: '2026-11-02',
    followUpTime: '12:00 PM',
    duration: '25 mins',
    status: 'Scheduled',
    reason: 'Hypertension blood pressure calibration.',
    notes: 'Review ambulatory BP log.',
  },
];

export const followUpTypesList = [
  'Post-Procedure Review',
  'Post-Op Review',
  'Routine Review',
  'Report Review',
  'Medication Review',
  'Lab Test Follow-up',
  'Chronic Condition Check',
];

export const followUpStatusesList = [
  'Confirmed',
  'Scheduled',
  'Pending Confirmation',
  'Overdue',
  'Completed',
  'Cancelled',
];
