// Helpers shared by the manual stock-entry forms (Add Medicine, Stock In, Add Batch, Restock).
// Prices are per pack and stock is counted in units, as on the server (core/stock_entry.py).
import { toPaise, toRupees, lineAmountPaise, includedGstPaise } from '@/services/pharmacyPricing';

/** One id per opened form: a repeated submit returns the first entry instead of adding twice. */
export function newTxnId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A typed number, or undefined when the box is empty (never replaced by a guess). */
export const optionalNumber = (value) =>
  value === '' || value === null || value === undefined ? undefined : Number(value);

export const findBatch = (medicine, batchNumber) => {
  const wanted = String(batchNumber || '').trim().toLowerCase();
  if (!wanted) return null;
  return (medicine?.batches || []).find((b) => String(b.batch_number || '').trim().toLowerCase() === wanted) || null;
};

/**
 * Purchase value, MRP value and potential profit of `units`. A value that can't be known
 * is null. Purchase price and MRP both include GST; profit compares both without it,
 * the same rule as backend/app/core/inventory_valuation.py.
 */
export function entryValuation({ units, packSize, purchasePrice, mrp, gstPercent }) {
  const count = Math.max(0, Math.floor(Number(units) || 0));
  const cost = toPaise(purchasePrice || 0);
  const retail = toPaise(mrp || 0);
  const purchaseP = count && cost > 0 ? lineAmountPaise(count, packSize, cost) : null;
  const mrpP = count && retail > 0 ? lineAmountPaise(count, packSize, retail) : null;
  const profitP =
    purchaseP !== null && mrpP !== null
      ? mrpP - includedGstPaise(mrpP, Number(gstPercent) || 0)
        - (purchaseP - includedGstPaise(purchaseP, Number(gstPercent) || 0))
      : null;
  return {
    purchaseValue: purchaseP === null ? null : toRupees(purchaseP),
    mrpValue: mrpP === null ? null : toRupees(mrpP),
    potentialProfit: profitP === null ? null : toRupees(profitP),
  };
}

/** The first thing wrong with a new batch's dates and prices, or null. */
export function batchProblem({ expiryDate, manufacturingDate, mrp, sellingPrice, purchasePrice }) {
  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local
  if (!expiryDate) return 'Expiry date is required.';
  if (expiryDate < today) return 'Expiry date has already passed.';
  if (manufacturingDate && manufacturingDate > today) return "Manufacturing date can't be in the future.";
  if (manufacturingDate && manufacturingDate >= expiryDate) return 'Expiry date must be after the manufacturing date.';
  if (!(Number(mrp) > 0)) return 'Enter the MRP per pack.';
  if (Number(sellingPrice) > Number(mrp)) return "Selling price can't be above the MRP.";
  if (Number(purchasePrice) < 0 || Number(sellingPrice) < 0) return "Prices can't be negative.";
  return null;
}
