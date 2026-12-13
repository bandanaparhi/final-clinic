/**
 * Pharmacy sale pricing: the browser copy of backend/app/core/pharmacy_pricing.py.
 * Same rules, same integer-paise rounding (half-up), so the sale screen shows exactly what
 * the server records. Change both files together.
 *
 * - Stock is in units; a batch's selling price is per pack (strip) of `packSize` units.
 * - Default pack price = selling price (else MRP), capped at MRP; a typed price may not exceed MRP.
 * - line amount = round(units * packPrice / packSize)
 * - Prices are GST-inclusive: gst = amount - round(amount * 100 / (100 + rate))
 * - Flat discount (0..subtotal); included GST scales: round(gstSum * net / subtotal)
 */

export function toPaise(rupees) {
  const n = Number(rupees);
  if (!Number.isFinite(n)) return 0;
  // Round the number's shortest decimal form, which is what the server rounds
  // (Decimal(str(x))). Below 1e-6 that form is exponential, and is 0 paise anyway.
  const size = Math.abs(n);
  const [whole, frac = ''] = (size < 1e-6 ? '0' : String(size)).split('.');
  const digits = `${frac}000`;
  const paise = Number(whole) * 100 + Number(digits.slice(0, 2)) + (Number(digits[2]) >= 5 ? 1 : 0);
  return n < 0 ? -paise : paise;
}

export const toRupees = (paise) => Math.round(paise) / 100;

const divHalfUp = (numerator, denominator) => Math.floor((2 * numerator + denominator) / (2 * denominator));

export function lineAmountPaise(units, packSize, packPricePaise) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  return divHalfUp(Math.floor(units) * packPricePaise, pack);
}

/** `percent` (to 2 decimals) of an amount in paise, rounded half-up. (backend: percent_of_paise) */
export function percentOfPaise(amountPaise, percent) {
  return divHalfUp(amountPaise * toPaise(percent), 10000);
}

/**
 * Why a typed discount can't be applied, or null. mode is 'percent' or 'flat';
 * an empty box means no discount.
 */
export function discountError(value, mode, subtotalPaise) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return 'Enter a valid number.';
  if (n < 0) return 'Discount cannot be negative.';
  if (mode === 'percent') return n > 100 ? 'Discount cannot exceed 100%.' : null;
  return toPaise(n) > subtotalPaise ? 'Discount cannot exceed the subtotal.' : null;
}

/** A batch's total GST %: gst_rate if set, else IGST, else CGST + SGST. */
export function gstRatePercent(batch) {
  const rate = Number(batch?.gst_rate) || 0;
  if (rate > 0) return rate;
  const igst = Number(batch?.igst_percent) || 0;
  if (igst > 0) return igst;
  return (Number(batch?.cgst_percent) || 0) + (Number(batch?.sgst_percent) || 0);
}

export function includedGstPaise(amountPaise, ratePercent) {
  // Same half-up rounding of the rate to basis points as the server (toPaise is exact).
  const rateBp = toPaise(ratePercent);
  if (rateBp <= 0 || amountPaise <= 0) return 0;
  return amountPaise - divHalfUp(amountPaise * 10000, 10000 + rateBp);
}

export function billTotals(lineAmounts, lineGst, discountPaise) {
  const subtotal = lineAmounts.reduce((a, b) => a + b, 0);
  const gstSum = lineGst.reduce((a, b) => a + b, 0);
  const discount = Math.max(0, Math.min(Math.round(discountPaise || 0), subtotal));
  const net = subtotal - discount;
  const gst = subtotal > 0 ? divHalfUp(gstSum * net, subtotal) : 0;
  return { subtotal, discount, net, gst };
}

/**
 * Split `total` paise (may be negative) over `weights` so the parts add up exactly
 * (largest remainder; ties go to the earlier line). Mirrors allocate_paise() in Python:
 * the server spreads the bill discount and GST over the lines with it.
 */
export function allocatePaise(total, weights) {
  const n = weights.length;
  if (n === 0 || !total) return new Array(n).fill(0);
  let positive = weights.map((w) => Math.max(0, Math.trunc(w)));
  let base = positive.reduce((a, b) => a + b, 0);
  if (base <= 0) {
    positive = new Array(n).fill(1);
    base = n;
  }
  const sign = total < 0 ? -1 : 1;
  const amount = Math.abs(Math.trunc(total));
  const raw = positive.map((w) => amount * w);
  const parts = raw.map((r) => Math.floor(r / base));
  let leftover = amount - parts.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => i)
    .sort((i, j) => (raw[j] % base) - (raw[i] % base) || positive[j] - positive[i] || i - j);
  for (const i of order) {
    if (leftover <= 0) break;
    parts[i] += 1;
    leftover -= 1;
  }
  return parts.map((p) => sign * p);
}

/**
 * Total stock units for whole packs plus loose units: packs * packSize + loose.
 * null when a part is negative or fractional, or the total is not positive.
 * (backend: units_from_parts)
 */
export function unitsFromParts(packQuantity, unitQuantity, packSize) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const packs = packQuantity === '' || packQuantity == null ? 0 : Number(packQuantity);
  const loose = unitQuantity === '' || unitQuantity == null ? 0 : Number(unitQuantity);
  if (!Number.isInteger(packs) || !Number.isInteger(loose) || packs < 0 || loose < 0) return null;
  const units = packs * pack + loose;
  return units > 0 ? units : null;
}

/** [whole packs, loose units] for a number of stock units. (backend: split_units) */
export function splitUnits(units, packSize) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const u = Math.max(0, Math.floor(Number(units) || 0));
  return pack === 1 ? [0, u] : [Math.floor(u / pack), u % pack];
}

/** Price of one loose unit in paise (display only; amounts use lineAmountPaise). */
export function unitPricePaise(packPricePaise, packSize) {
  return lineAmountPaise(1, packSize, packPricePaise);
}

/** [pack noun, unit noun], e.g. ['strip', 'tablet'] or ['pack', 'unit']. (backend: pack_unit_nouns) */
export function packUnitNouns(dosageForm) {
  const form = String(dosageForm || '').toLowerCase();
  const unit = form.includes('tablet') ? 'tablet' : form.includes('capsule') ? 'capsule' : 'unit';
  return [unit === 'unit' ? 'pack' : 'strip', unit];
}

const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** Stock or sale quantity as packs + loose units: '2 strips + 5 tablets'. (backend: quantity_label) */
export function packUnitsText(units, packSize, dosageForm) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const [packNoun, unitNoun] = packUnitNouns(dosageForm);
  const u = Math.max(0, Math.floor(Number(units) || 0));
  if (pack === 1) return plural(u, unitNoun);
  const [packs, loose] = splitUnits(u, pack);
  const parts = [];
  if (packs) parts.push(plural(packs, packNoun));
  if (loose || !packs) parts.push(plural(loose, unitNoun));
  return parts.join(' + ');
}

/** packUnitsText plus the unit total when there are packs: '2 strips + 5 tablets (25 tablets)'. */
export function quantityLabel(units, packSize, dosageForm) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const text = packUnitsText(units, pack, dosageForm);
  const u = Math.max(0, Math.floor(Number(units) || 0));
  return pack > 1 && u >= pack ? `${text} (${plural(u, packUnitNouns(dosageForm)[1])})` : text;
}

/**
 * Stock units recorded on a saved sale line, or null when the line doesn't say.
 * Only values frozen on the line are used (never the medicine's current pack size).
 */
export function recordedUnits(line) {
  if (Number(line?.units) > 0) return Number(line.units);
  const taken = (line?.deducted_batches || []).reduce((sum, d) => sum + (Number(d.quantity) || 0), 0);
  if (taken > 0) return taken;
  const qty = Number(line?.quantity) || 0;
  if (line?.unit_type === 'strip' && Number(line?.pack_size) > 1) return Math.round(qty * Number(line.pack_size));
  return null;
}

/** Quantity of a saved sale / invoice line as packs + loose units, for display. */
export function lineQuantityText(line) {
  if (line?.quantity_label) return line.quantity_label;
  const units = recordedUnits(line);
  const pack = Number(line?.pack_size) || 0;
  if (units && pack > 0) return quantityLabel(units, pack, line?.dosage_form);
  const type = line?.unit_type ? ` ${line.unit_type}` : '';
  return `${line?.quantity ?? ''}${type}`;
}

/** Stock units for a quantity, or null if it isn't a whole number of units. */
export function unitsForQuantity(quantity, unitType, packSize) {
  const pack = Math.max(1, Math.floor(Number(packSize) || 1));
  const qty = Number(quantity);
  if (!Number.isFinite(qty) || qty <= 0) return null;
  const units = unitType === 'strip' && pack > 1 ? qty * pack : qty;
  const rounded = Math.round(units);
  return Math.abs(units - rounded) < 1e-9 && rounded > 0 ? rounded : null;
}

/** Sellable batches of a medicine, earliest expiry first (FEFO). Expired and empty ones excluded. */
export function sellableBatches(medicine, todayIso) {
  return (medicine?.batches || [])
    .filter((b) => (Number(b.batch_quantity) || 0) > 0 && !(b.expiry_date && String(b.expiry_date).slice(0, 10) < todayIso))
    .sort((a, b) => String(a.expiry_date || '9999').localeCompare(String(b.expiry_date || '9999')));
}

/** Highest pack price a batch may be sold at: its MRP (or the selling price if no MRP is set). */
export function batchPriceCeiling(batch) {
  const mrp = toPaise(batch?.mrp || 0);
  return toRupees(mrp > 0 ? mrp : toPaise(batch?.selling_price || 0));
}

/** A batch's default pack price: its selling price (else MRP), never above the MRP. */
export function batchPackPrice(batch) {
  const selling = toPaise(batch?.selling_price || 0);
  const price = selling > 0 ? selling : toPaise(batch?.mrp || 0);
  return toRupees(Math.min(price, toPaise(batchPriceCeiling(batch))));
}

/**
 * The catalogue medicines behind the invoice screens' quick-add buttons. A preset is only
 * a name and strength: the price always comes from the batch that sells first (never above
 * MRP). A preset with no matching medicine that has a sellable, priced batch is left out.
 * A brand name match wins over an exact generic name match.
 */
export function presetMedicines(medicines, presets, todayIso) {
  const squash = (text) => String(text || '').toLowerCase().replace(/\s+/g, '');
  return presets.flatMap(({ name, strength }) => {
    const term = squash(name);
    const amount = squash(strength);
    const hasStrength = (m) => squash(`${m.name} ${m.strength}`).includes(amount) || `${squash(m.strength)}mg` === amount;
    const priced = (medicines || [])
      .filter(hasStrength)
      .map((medicine) => ({ medicine, price: batchPackPrice(sellableBatches(medicine, todayIso)[0] || null) }))
      .filter((entry) => entry.price > 0);
    const match =
      priced.find(({ medicine }) => squash(medicine.name).startsWith(term)) ||
      priced.find(({ medicine }) => squash(medicine.genericName || medicine.generic_name) === term);
    return match ? [match] : [];
  });
}
