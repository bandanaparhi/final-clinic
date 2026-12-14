// Potential profit of the stock on hand, as the server computes it per medicine
// (backend/app/core/inventory_valuation.py, `potential` on every medicine and batch).
//
// The browser only adds those figures up, in integer paise so the totals are exact; it
// never prices stock itself and never fills in a missing cost. The server's
// GET /pharmacy/analytics `inventory_valuation` gives the same totals for all medicines.
//
// Purchase price and MRP both include GST. Potential profit = MRP without its GST -
// purchase price without its GST, for unexpired stock with a known cost. It is an estimate for unsold stock and is never
// part of revenue or actual (realised) profit.

const toPaise = (v) => Math.round(Number(v || 0) * 100);
const toRupees = (p) => Math.round(p) / 100;

/**
 * Total profit of a medicine's stock as MRP - purchase price, GST left in, over the same
 * batches as the potential profit (unexpired, with a known cost). Null when there are none.
 */
export function totalProfit(potential) {
  if (!potential?.sellable_batches) return null;
  return toRupees(toPaise(potential.mrp_value) - toPaise(potential.purchase_value));
}

export function summarizeInventoryPotential(medicines) {
  const t = {
    purchase: 0, mrp: 0, gst: 0, mrpExGst: 0, profit: 0,
    sellableBatches: 0, sellableUnits: 0,
    negativeBatches: 0, negativeLoss: 0,
    expiredBatches: 0, expiredUnits: 0, expiredPurchase: 0, expiredMrp: 0, expiredUncosted: 0,
    uncostedBatches: 0, uncostedUnits: 0, uncostedMrp: 0, uncostedMedicines: 0,
    noMrpBatches: 0, packDiffers: 0, negativeMedicines: 0, medicinesWithoutPotential: 0,
  };
  for (const m of medicines || []) {
    const p = m?.potential;
    if (!p) { t.medicinesWithoutPotential += 1; continue; }
    t.purchase += toPaise(p.purchase_value);
    t.mrp += toPaise(p.mrp_value);
    t.gst += toPaise(p.gst_in_mrp);
    t.mrpExGst += toPaise(p.mrp_value_ex_gst);
    if (p.potential_profit != null) t.profit += toPaise(p.potential_profit);
    t.sellableBatches += p.sellable_batches || 0;
    t.sellableUnits += p.sellable_units || 0;
    t.negativeBatches += p.negative_margin_batches || 0;
    t.negativeLoss += toPaise(p.negative_margin_loss);
    if (p.potential_profit != null && p.potential_profit < 0) t.negativeMedicines += 1;
    const e = p.expired || {};
    t.expiredBatches += e.batches || 0;
    t.expiredUnits += e.units || 0;
    t.expiredPurchase += toPaise(e.purchase_value);
    t.expiredMrp += toPaise(e.mrp_value);
    t.expiredUncosted += e.batches_without_cost || 0;
    const mc = p.missing_cost || {};
    t.uncostedBatches += mc.batches || 0;
    t.uncostedUnits += mc.units || 0;
    t.uncostedMrp += toPaise(mc.mrp_value);
    if (mc.batches) t.uncostedMedicines += 1;
    t.noMrpBatches += p.missing_mrp?.batches || 0;
    t.packDiffers += p.pack_size_differs_batches || 0;
  }
  return {
    purchaseValue: toRupees(t.purchase),
    mrpValue: toRupees(t.mrp),
    gstInMrp: toRupees(t.gst),
    mrpValueExGst: toRupees(t.mrpExGst),
    potentialProfit: t.sellableBatches > 0 ? toRupees(t.profit) : null,
    marginPercent: t.mrpExGst > 0 ? Math.round((t.profit * 10000) / t.mrpExGst) / 100 : null,
    sellableBatches: t.sellableBatches,
    sellableUnits: t.sellableUnits,
    negativeBatches: t.negativeBatches,
    negativeLoss: toRupees(t.negativeLoss),
    negativeMedicines: t.negativeMedicines,
    expired: {
      batches: t.expiredBatches,
      units: t.expiredUnits,
      purchaseValue: toRupees(t.expiredPurchase),
      mrpValue: toRupees(t.expiredMrp),
      batchesWithoutCost: t.expiredUncosted,
    },
    missingCost: {
      batches: t.uncostedBatches,
      units: t.uncostedUnits,
      mrpValue: toRupees(t.uncostedMrp),
      medicines: t.uncostedMedicines,
    },
    missingMrpBatches: t.noMrpBatches,
    packSizeDiffersBatches: t.packDiffers,
    medicinesWithoutPotential: t.medicinesWithoutPotential,
  };
}

const INR = (digits) => ({ minimumFractionDigits: digits, maximumFractionDigits: digits });

/** "₹1,234" / "−₹56" (a real minus sign, so negative margins are never hidden). */
export function formatSignedRupees(value, digits = 0) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  const n = Number(value);
  const abs = Math.abs(n).toLocaleString('en-IN', INR(digits));
  return n < 0 ? `−₹${abs}` : `₹${abs}`;
}

export function formatPercent(value, digits = 1) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  const n = Number(value);
  return `${n < 0 ? '−' : ''}${Math.abs(n).toFixed(digits)}%`;
}

/** Tailwind text colour for a profit figure: emerald, rose when negative, slate when unknown. */
export function profitTone(value) {
  if (value == null) return 'text-slate-400';
  return Number(value) < 0 ? 'text-rose-600' : 'text-emerald-700';
}
