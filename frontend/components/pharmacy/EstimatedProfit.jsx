'use client';

/**
 * Live estimated profit on the sale screen, from the cart as it is right now. Nothing is
 * stored: actual profit is recorded only by POST /pharmacy/dispense.
 *
 * Same maths as the server (app/core/medicine_sales.py):
 *   net sales = line amount - its share of the bill discount - its share of the included GST
 *   cost      = units x batch purchase price per pack / pack size, without its included GST
 *   profit    = net sales - cost;   margin = profit / net sales
 * A batch with no purchase price has no cost: it is flagged and left out, never assumed.
 * Shown only to roles that may see purchase costs (COST_VIEW_ROLES in app/api/deps.py).
 */
import React from 'react';
import { useAuth } from '@/context/AppContext';
import { toPaise, lineAmountPaise, includedGstPaise, gstRatePercent } from '@/services/pharmacyPricing';
import { formatProfit, profitClass } from '@/components/reports/profitDisplay';

const COST_VIEW_ROLES = ['super_admin', 'clinic_admin', 'pharmacist', 'billing_staff'];

export const useCanViewCosts = () => {
  const { user } = useAuth();
  return Boolean(user?.is_super_admin || COST_VIEW_ROLES.includes(String(user?.role || '').toLowerCase()));
};

// Purchase cost (paise) of `units` from a batch, or null when the batch has no purchase price.
const costPaise = (batch, units, packSize) => {
  const perPack = toPaise(batch?.purchase_price || 0);
  if (perPack <= 0) return null;
  const paid = lineAmountPaise(units, packSize, perPack);
  return paid - includedGstPaise(paid, gstRatePercent(batch)); // supplier prices include GST
};

function ProfitRow({ label, netPaise, cost, unknown = 0 }) {
  const profit = netPaise == null ? null : (netPaise - cost) / 100;
  const margin = profit != null && netPaise > 0 ? Math.round(((netPaise - cost) / netPaise) * 1000) / 10 : null;
  return (
    <div className="text-xs">
      <div className="flex justify-between gap-2 text-slate-600">
        <span>{label}</span>
        <span className={`font-mono font-bold ${profitClass(profit)}`}>
          {formatProfit(profit)}
          {margin != null && <span className="text-slate-500 font-semibold"> ({margin}%)</span>}
        </span>
      </div>
      {unknown > 0 && (
        <p className="text-[10px] font-bold text-amber-700">
          {unknown} line{unknown === 1 ? '' : 's'} without a purchase price: not included.
        </p>
      )}
    </div>
  );
}

/** The medicine being selected, before it is added (no bill discount yet). */
export function StagedProfit({ batch, units, packSize, amountPaise }) {
  if (!useCanViewCosts() || !batch || !units || amountPaise == null) return null;
  const cost = costPaise(batch, units, packSize);
  const net = amountPaise - includedGstPaise(amountPaise, gstRatePercent(batch));
  return <ProfitRow label="Estimated profit (before discount)" netPaise={cost == null ? null : net} cost={cost ?? 0} />;
}

/** The whole cart, after the bill discount. */
export function CartProfit({ lines, totals, medicinesById }) {
  if (!useCanViewCosts() || lines.length === 0) return null;
  let net = 0;
  let cost = 0;
  let unknown = 0;
  lines.forEach((line, i) => {
    const batch = medicinesById.get(String(line.medicineId))?.batches?.find((b) => b.id === line.batchId);
    const lineCost = costPaise(batch, line.units, line.packSize);
    if (lineCost == null) {
      unknown += 1;
      return;
    }
    net += line.amountPaise - (totals.lineDiscounts[i] || 0) - (totals.lineGst[i] || 0);
    cost += lineCost;
  });
  return (
    <ProfitRow
      label="Estimated profit"
      netPaise={unknown === lines.length ? null : net}
      cost={cost}
      unknown={unknown}
    />
  );
}
