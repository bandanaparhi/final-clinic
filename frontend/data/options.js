// Fixed option lists used by forms and filters. These are choices, not records:
// nothing here should be shown as clinic data. Real data always comes from the API.

export const invoiceCategories = [
  'Consultation',
  'Procedure',
  'Medicines',
  'Laboratory Tests',
  'Follow-up',
  'Other',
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

// Category names and badge colours. Counts are computed from the real medicines.
export const medicineCategories = [
  { name: 'Antibiotics', color: 'text-blue-600 bg-blue-50' },
  { name: 'Analgesics', color: 'text-teal-600 bg-teal-50' },
  { name: 'Antihistamines', color: 'text-purple-600 bg-purple-50' },
  { name: 'Gastrointestinal', color: 'text-amber-600 bg-amber-50' },
  { name: 'Respiratory', color: 'text-indigo-600 bg-indigo-50' },
  { name: 'Cardiovascular', color: 'text-rose-600 bg-rose-50' },
  { name: 'Anti-diabetic', color: 'text-emerald-600 bg-emerald-50' },
  { name: 'Others', color: 'text-slate-600 bg-slate-100' },
];

// Built-in medicine types. Users can type their own; a new type is kept on the
// medicine (`dosage_form`) and is then offered for other medicines too.
export const dosageForms = [
  'Tablet',
  'Capsule',
  'Syrup / Liquid',
  'Powder',
  'Gel',
  'Ointment / Cream',
  'Injection / Vial',
  'Inhaler / Resp',
  'Drops',
  'Medical Consumable',
];
