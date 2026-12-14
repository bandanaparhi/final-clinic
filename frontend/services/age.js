// Infants' ages are given in months. `age` stays the completed years; `ageMonths` is set only
// when the age was given in months. Mirrors backend/app/core/age.py.
export const MAX_AGE_MONTHS = 59;
export const MAX_AGE_YEARS = 130;

const toInt = (value) => {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
};

/** "8 months", "34 yrs", or '' when no age is recorded. */
export function formatAge(years, months, unit = 'yrs') {
  const m = toInt(months);
  if (m !== null) return `${m} ${m === 1 ? 'month' : 'months'}`;
  const y = toInt(years);
  return y === null ? '' : `${y} ${unit}`;
}

/** The entry box's text and unit for a stored age. */
export function toAgeInput(years, months) {
  const m = toInt(months);
  if (m !== null) return { value: String(m), unit: 'months' };
  const y = toInt(years);
  return { value: y === null ? '' : String(y), unit: 'years' };
}

/** What to send for a typed age; both null when the box is empty. */
export function fromAgeInput(value, unit) {
  const n = toInt(value);
  if (n === null) return { age: null, ageMonths: null };
  return unit === 'months' ? { age: Math.floor(n / 12), ageMonths: n } : { age: n, ageMonths: null };
}

export function ageInputError(value, unit) {
  if (String(value ?? '').trim() === '') return '';
  const n = Number(value);
  const max = unit === 'months' ? MAX_AGE_MONTHS : MAX_AGE_YEARS;
  return Number.isInteger(n) && n >= 0 && n <= max ? '' : `Age in ${unit} must be a whole number from 0 to ${max}.`;
}

/** Age from a YYYY-MM-DD date of birth: months under one year, otherwise completed years. */
export function ageInputFromDob(dob, today = new Date()) {
  const [y, m, d] = String(dob || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  let months = (today.getFullYear() - y) * 12 + (today.getMonth() + 1 - m);
  if (today.getDate() < d) months -= 1;
  if (months < 0) return null;
  return months < 12
    ? { value: String(months), unit: 'months' }
    : { value: String(Math.floor(months / 12)), unit: 'years' };
}
