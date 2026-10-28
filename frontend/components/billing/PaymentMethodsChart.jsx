'use client';

import React from 'react';

const defaultMethodTemplates = [
  { id: 'upi', name: 'UPI', percentage: 0, color: '#087E80' },
  { id: 'cash', name: 'Cash', percentage: 0, color: '#3B82F6' },
  { id: 'card', name: 'Card', percentage: 0, color: '#8B5CF6' },
  { id: 'bank_transfer', name: 'Bank Transfer', percentage: 0, color: '#38BDF8' },
];

export default function PaymentMethodsChart({
  methods = [],
  totalRevenue = 0,
}) {
  const activeMethods = methods && methods.length > 0 ? methods : defaultMethodTemplates;
  const hasData = totalRevenue > 0 && activeMethods.some((m) => m.percentage > 0 || m.amount > 0);

  // SVG Donut chart math: Radius = 40, Circumference = ~251.327
  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-2xs">
      <h3 className="text-xs font-bold text-slate-900 tracking-tight mb-3">
        Payment Methods
      </h3>

      <div className="flex items-center gap-4">
        {/* SVG Donut Chart */}
        <div className="relative w-28 h-28 shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {hasData ? (
              activeMethods.map((method) => {
                const strokeDasharray = `${(method.percentage / 100) * circumference} ${circumference}`;
                const strokeDashoffset = -((accumulatedPercent / 100) * circumference);
                accumulatedPercent += method.percentage;

                return (
                  <circle
                    key={method.id}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke={method.color}
                    strokeWidth="14"
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-500 hover:opacity-90 cursor-pointer"
                  />
                );
              })
            ) : (
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="transparent"
                stroke="#E2E8F0"
                strokeWidth="14"
              />
            )}
          </svg>

          {/* Center Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[11px] font-bold text-slate-900 leading-tight">
              ₹{totalRevenue >= 1000 ? `${(totalRevenue / 1000).toFixed(1)}k` : totalRevenue.toFixed(0)}
            </span>
            <span className="text-[9px] text-slate-400 font-medium leading-none mt-0.5">
              Collected
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-1.5">
          {activeMethods.map((method) => (
            <div
              key={method.id}
              className="flex items-center justify-between text-[11px]"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: method.color }}
                />
                <span className="text-slate-600 font-medium">{method.name}</span>
              </div>
              <span className="font-bold text-slate-800">
                {method.percentage}%
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
