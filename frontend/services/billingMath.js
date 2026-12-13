/**
 * Line and bill arithmetic for the invoice screens, in integer paise with half-up rounding.
 * Medicine prices include GST; the bill's GST % is added on the other lines only.
 */
import {
  toPaise,
  toRupees,
  percentOfPaise,
  allocatePaise,
  discountError,
  lineAmountPaise,
  unitPricePaise,
} from './pharmacyPricing';

export { discountError };

/**
 * A line's amount before discount, in paise. A loose-unit medicine line is priced from the
 * pack price (units x pack price / pack size, rounded once), as long as its unit price is
 * still the one that came with it; multiplying the rounded unit price would drift
 * (14 of 15 at 100 per strip is 93.33, not 14 x 6.67). Backend: billed_line_paise.
 */
export function linePaise(item) {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.unitPrice) || 0;
  const pack = Math.floor(Number(item.pack_size) || 1);
  const stripPaise = toPaise(item.stripPrice);
  if (
    item.unit_type === 'unit' && pack > 1 && stripPaise > 0 && qty > 0 && Number.isInteger(qty) &&
    toPaise(price) === unitPricePaise(stripPaise, pack)
  ) {
    return lineAmountPaise(qty, pack, stripPaise);
  }
  return toPaise(qty * price);
}
const withDiscount = (item, discountPaise, extra) => ({
  ...item,
  ...extra,
  discount: toRupees(discountPaise),
  total: toRupees(linePaise(item) - discountPaise),
});
const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0));

/** A line after the user edits one of its fields. */
export function changeLine(item, field, value) {
  const updated = { ...item, [field]: value };
  const raw = linePaise(updated);
  if (field === 'discountPercent') {
    // Keep what was typed ("2." / "2.50") so decimals can be entered; only clamp the range.
    const n = Number(value);
    updated.discountPercent = n > 100 ? 100 : n < 0 ? 0 : value;
    updated.discountType = 'percent';
  } else if (field === 'discount') {
    updated.discountType = 'flat';
  }
  let discount;
  if (updated.discountType === 'flat' || !(Number(updated.discountPercent) > 0)) {
    discount = field === 'discountPercent' ? 0 : Math.min(raw, Math.max(0, toPaise(updated.discount)));
    if (updated.discountType === 'flat') updated.discountPercent = raw > 0 ? Math.round((discount * 10000) / raw) / 100 : 0;
  } else {
    discount = percentOfPaise(raw, clampPercent(updated.discountPercent));
  }
  return withDiscount(updated, discount);
}

/** The same percentage on one line. */
export function percentLine(item, percent) {
  const pct = clampPercent(percent);
  return withDiscount(item, percentOfPaise(linePaise(item), pct), { discountPercent: pct, discountType: 'percent' });
}

/** A line priced from a medicine, so GST is already inside its price. Backend: is_medicine_price_line. */
export const isMedicineLine = (item) =>
  ['medicines', 'pharmacy'].includes(String(item.category || '').trim().toLowerCase()) ||
  Boolean(item.medicine_id || item.medicineId);

/** Whether the bill's GST % is added on this line. */
const addsGst = (item) => !isMedicineLine(item) || Boolean(item.gst_on_top);

/**
 * For the lines of an already saved bill: medicine lines saved without the GST-included mark
 * were billed with the bill's GST on top, and keep it when the bill is edited (as the server does).
 */
export const keepStoredGst = (items) =>
  (items || []).map((it) => (isMedicineLine(it) && !it.gst_included ? { ...it, gst_on_top: true } : it));

/** Lines a bill-level flat discount applies to: the medicines, or every line if there are none. */
const flatTargets = (items) => (items.some(isMedicineLine) ? items.filter(isMedicineLine) : items);

export const flatDiscountBasePaise = (items) => flatTargets(items).reduce((sum, it) => sum + linePaise(it), 0);

/** Split a flat amount over those lines so the shares add up exactly. An invalid amount applies nothing. */
export function applyFlatDiscount(items, amount) {
  const targets = flatTargets(items);
  const weights = targets.map(linePaise);
  const base = weights.reduce((a, b) => a + b, 0);
  if (base <= 0) return items;
  const total = discountError(amount, 'flat', base) ? 0 : toPaise(amount);
  const shares = allocatePaise(total, weights);
  return items.map((item) => {
    const i = targets.indexOf(item);
    if (i < 0) return item;
    const percent = weights[i] > 0 ? Math.round((shares[i] * 10000) / weights[i]) / 100 : 0;
    return withDiscount(item, shares[i], { discountPercent: percent, discountType: 'flat' });
  });
}

/** Subtotal, discount, add-on GST (not on medicines) and grand total for a list of lines (rupees). */
export function invoiceTotals(items, taxPercentage) {
  const subtotal = items.reduce((sum, it) => sum + linePaise(it), 0);
  const discount = items.reduce((sum, it) => sum + toPaise(it.discount), 0);
  const taxable = Math.max(0, subtotal - discount);
  // Medicine prices already include GST, so the bill's GST % is added on the other lines only.
  const gstBase = Math.max(0, items.filter(addsGst).reduce((sum, it) => sum + linePaise(it) - toPaise(it.discount), 0));
  const tax = percentOfPaise(gstBase, taxPercentage || 0);
  return {
    subtotal: toRupees(subtotal),
    discount: toRupees(discount),
    taxable: toRupees(taxable),
    tax: toRupees(tax),
    total: toRupees(taxable + tax),
  };
}
