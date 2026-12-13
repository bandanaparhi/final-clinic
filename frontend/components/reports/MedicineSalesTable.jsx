'use client';

import React, { useDeferredValue, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Search } from 'lucide-react';
import { formatProfit, profitClass } from './profitDisplay';

const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const money = (v) => (v == null ? '—' : inr(v));

// A recorded price range from the server ({min, max}) as text; "—" when none was recorded.
const priceRange = (r) => {
  if (!r) return '—';
  return r.min === r.max ? inr(r.min) : `${inr(r.min)}–${inr(r.max)}`;
};

// Units as strips + loose tablets when the medicine comes in strips.
const unitsLabel = (units, pack) => {
  if (!pack || pack <= 1) return `${units} units`;
  const strips = Math.floor(units / pack);
  const loose = units % pack;
  return `${units} units (${strips} strip${strips === 1 ? '' : 's'}${loose ? ` + ${loose}` : ''})`;
};

function ProfitCell({ row, className = '' }) {
  return (
    <td className={`text-right font-black ${profitClass(row.profit)} ${className}`}>
      {formatProfit(row.profit)}
      {row.margin_percent != null && <span className="block text-[10px] font-bold text-slate-500">{row.margin_percent}% margin</span>}
      {row.profit != null && row.lines_without_cost > 0 && (
        <span className="block text-[10px] font-bold text-amber-700">partial</span>
      )}
    </td>
  );
}

function CostCell({ row, className = '' }) {
  return (
    <td className={`text-right font-semibold text-slate-700 ${className}`}>
      {row.profit == null && row.lines_without_cost > 0 ? '—' : inr(row.cost)}
      {row.lines_without_cost > 0 && (
        <span className="block text-[10px] text-amber-700 font-bold">
          {row.lines_without_cost} line(s) without cost{row.net_sales_without_cost ? ` · ${inr(row.net_sales_without_cost)} sales` : ''}
        </span>
      )}
    </td>
  );
}

function exportCsv(rows) {
  const headers = [
    'Medicine', 'Medicine ID', 'Batches', 'Pack Size', 'Units Sold', 'Bills',
    'Purchase Price / Pack', 'MRP / Pack', 'Avg Selling Price / Pack', 'Avg Selling Price / Unit',
    'Gross Sales', 'Discount', 'GST', 'Billed Amount', 'Net Sales (ex-GST)', 'Purchase Cost',
    'Profit', 'Margin %', 'Lines Without Cost',
  ];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const range = (r) => (r ? (r.min === r.max ? r.min : `${r.min}-${r.max}`) : '');
  const lines = rows.map((r) => [
    r.name, r.medicine_id || '', (r.batch_numbers || []).join(' / '), r.pack_size, r.units_sold, r.invoice_count,
    range(r.purchase_price), range(r.mrp), r.avg_pack_price ?? '', r.avg_unit_price ?? '',
    r.gross_sales, r.discount, r.gst, r.billed_amount, r.net_sales, r.profit == null ? '' : r.cost,
    r.profit ?? '', r.margin_percent ?? '', r.lines_without_cost,
  ].map(cell).join(','));
  const blob = new Blob([[headers.map(cell).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Medicine_Wise_Sales_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Medicine-wise sales: one row per medicine with its batches. All figures come from the server. */
export default function MedicineSalesTable({ rows = [], totals = {} }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(null);
  const deferredQuery = useDeferredValue(query);

  const visible = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.name, r.medicine_id, ...(r.batches || []).map((b) => b.batch_number)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [rows, deferredQuery]);

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm p-4 space-y-4">
      <div className="border-b border-slate-200 pb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-black text-slate-900">Medicine-wise Sales &amp; Profit</h3>
          <p className="text-xs font-semibold text-slate-600">
            Quantity, batch prices, discount, GST, purchase cost and profit per medicine. Cancelled, refunded and draft bills are excluded.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search medicine or batch…"
              className="text-xs pl-8 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#087E80] w-56"
            />
          </div>
          <button
            type="button"
            onClick={() => exportCsv(visible)}
            disabled={visible.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-900 font-black">
              <th className="p-3">Medicine</th>
              <th className="p-3">Quantity Sold</th>
              <th className="p-3 text-right">Purchase / Pack</th>
              <th className="p-3 text-right">MRP / Pack</th>
              <th className="p-3 text-right">Selling / Pack</th>
              <th className="p-3 text-right">Gross Sales</th>
              <th className="p-3 text-right">Discount</th>
              <th className="p-3 text-right">GST</th>
              <th className="p-3 text-right">Net Sales</th>
              <th className="p-3 text-right">Purchase Cost</th>
              <th className="p-3 text-right">Actual Profit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={11} className="p-6 text-center text-slate-500 font-bold">
                  {rows.length === 0 ? 'No medicine sales recorded in this period.' : `No medicine matches “${query}”.`}
                </td>
              </tr>
            ) : (
              visible.map((r) => {
                const key = r.medicine_id || r.name;
                const isOpen = open === key;
                const packWord = r.pack_size > 1 ? 'strip' : 'unit';
                return (
                  <React.Fragment key={key}>
                    <tr className="hover:bg-slate-50 transition-colors cursor-pointer" onClick={() => setOpen(isOpen ? null : key)}>
                      <td className="p-3 font-black text-slate-900">
                        <span className="inline-flex items-center gap-1">
                          {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                          {r.name}
                        </span>
                        <span className="block text-[10px] font-mono font-semibold text-slate-500 ml-5">
                          {r.medicine_id || 'not linked to a catalogue item'} · {(r.batch_numbers || []).join(', ') || 'no batch'}
                        </span>
                      </td>
                      <td className="p-3 font-semibold text-slate-800">
                        {unitsLabel(r.units_sold, r.pack_size)}
                        <span className="block text-[10px] font-semibold text-slate-500">
                          {r.pack_size > 1 ? `${r.pack_size} per strip` : 'sold per unit'} · {r.invoice_count} bill{r.invoice_count === 1 ? '' : 's'}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono text-slate-700">{priceRange(r.purchase_price)}</td>
                      <td className="p-3 text-right font-mono text-slate-700">{priceRange(r.mrp)}</td>
                      <td className="p-3 text-right font-mono text-slate-800">
                        {money(r.avg_pack_price)}
                        {r.pack_size > 1 && r.avg_unit_price != null && (
                          <span className="block text-[10px] text-slate-500">{inr(r.avg_unit_price)} / unit</span>
                        )}
                      </td>
                      <td className="p-3 text-right font-semibold text-slate-700">{inr(r.gross_sales)}</td>
                      <td className="p-3 text-right font-semibold text-rose-600">{inr(r.discount)}</td>
                      <td className="p-3 text-right font-semibold text-slate-700">{inr(r.gst)}</td>
                      <td className="p-3 text-right font-black text-slate-950">
                        {inr(r.net_sales)}
                        <span className="block text-[10px] font-semibold text-slate-500">billed {inr(r.billed_amount)}</span>
                      </td>
                      <CostCell row={r} className="p-3" />
                      <ProfitCell row={r} className="p-3" />
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={11} className="px-6 py-3">
                          <table className="w-full text-[11px]">
                            <thead>
                              <tr className="text-slate-600 font-bold">
                                <th className="py-1 text-left">Batch</th>
                                <th className="py-1 text-left">Quantity</th>
                                <th className="py-1 text-right">Purchase / {packWord}</th>
                                <th className="py-1 text-right">MRP / {packWord}</th>
                                <th className="py-1 text-right">Selling / {packWord}</th>
                                <th className="py-1 text-right">Gross</th>
                                <th className="py-1 text-right">Discount</th>
                                <th className="py-1 text-right">GST</th>
                                <th className="py-1 text-right">Net Sales</th>
                                <th className="py-1 text-right">Purchase Cost</th>
                                <th className="py-1 text-right">Actual Profit</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(r.batches || []).map((b) => (
                                <tr key={b.batch_id || b.batch_number} className="border-t border-slate-200 align-top">
                                  <td className="py-1 font-mono font-bold text-slate-800">{b.batch_number}</td>
                                  <td className="py-1 text-slate-700">{unitsLabel(b.units, b.pack_size)}</td>
                                  <td className="py-1 text-right font-mono">
                                    {priceRange(b.purchase_price)}
                                    {b.avg_unit_cost != null && b.pack_size > 1 && (
                                      <span className="block text-[10px] text-slate-500">{inr(b.avg_unit_cost)} / unit</span>
                                    )}
                                  </td>
                                  <td className="py-1 text-right font-mono">{priceRange(b.mrp)}</td>
                                  <td className="py-1 text-right font-mono">
                                    {money(b.avg_pack_price)}
                                    {b.pack_size > 1 && b.avg_unit_price != null && (
                                      <span className="block text-[10px] text-slate-500">{inr(b.avg_unit_price)} / unit</span>
                                    )}
                                  </td>
                                  <td className="py-1 text-right font-mono">{inr(b.gross_sales)}</td>
                                  <td className="py-1 text-right font-mono text-rose-600">{inr(b.discount)}</td>
                                  <td className="py-1 text-right font-mono">{inr(b.gst)}</td>
                                  <td className="py-1 text-right font-mono font-bold">{inr(b.net_sales)}</td>
                                  <CostCell row={b} className="py-1 font-mono" />
                                  <ProfitCell row={b} className="py-1 font-mono" />
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-black text-slate-900">
                <td className="p-3">Total ({rows.length} medicines)</td>
                <td className="p-3">{Number(totals.units_sold || 0).toLocaleString('en-IN')} units</td>
                <td className="p-3" colSpan={3} />
                <td className="p-3 text-right">{inr(totals.gross_sales)}</td>
                <td className="p-3 text-right text-rose-700">{inr(totals.discount)}</td>
                <td className="p-3 text-right">{inr(totals.gst)}</td>
                <td className="p-3 text-right">
                  {inr(totals.net_sales)}
                  <span className="block text-[10px] font-semibold text-slate-500">billed {inr(totals.total_sales ?? totals.billed_amount)}</span>
                </td>
                <td className="p-3 text-right">{inr(totals.cost)}</td>
                <td className={`p-3 text-right ${profitClass(totals.profit)}`}>
                  {formatProfit(totals.profit)}
                  {totals.margin_percent != null && <span className="block text-[10px] font-bold text-slate-500">{totals.margin_percent}% margin</span>}
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="text-[10px] font-semibold text-slate-500">
        Selling price = average price charged per pack before the bill discount. Net sales = after all discounts, excluding GST
        (billed = net sales + GST). Profit = net sales − purchase cost of the batches sold, using the cost recorded at the time of sale;
        margin = profit ÷ net sales. MRP is the batch&apos;s printed MRP.
        {totals.lines_without_cost > 0
          ? ` ${totals.lines_without_cost} sale line(s) (${inr(totals.net_sales_without_cost)} net sales) have no recorded purchase cost: they are left out of cost and profit, never estimated.`
          : ''}
      </p>
    </div>
  );
}
