/**
 * How an actual-profit figure is shown in the pharmacy and financial reports.
 * Profit itself always comes from the server (app/core/medicine_sales.py); this only styles it.
 * - above zero: green, below zero: red, exactly zero: neutral, unknown (no recorded cost): grey.
 */

export const profitClass = (p) => {
  if (p == null || Number.isNaN(Number(p))) return 'text-slate-400';
  const v = Math.round(Number(p) * 100);
  if (v > 0) return 'text-emerald-700';
  if (v < 0) return 'text-rose-700';
  return 'text-slate-700';
};

/** ₹ amount with a real minus sign for losses; "Cost unknown" when the server sent no profit. */
export const formatProfit = (p, unknown = 'Cost unknown') => {
  if (p == null || Number.isNaN(Number(p))) return unknown;
  const v = Number(p);
  const abs = Math.abs(v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? '−' : ''}₹${abs}`;
};
