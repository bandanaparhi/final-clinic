'use client';

import React from 'react';
import { initialPaymentMethods } from '@/data/mockPaymentMethods';

export default function PaymentMethodsChart({
  methods = initialPaymentMethods,
  totalRevenue = 124580,
}) {
  // SVG Donut chart math
  // Radius = 40, Circumference = 2 * Math.PI * 40 = ~251.327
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
            {methods.map((method) => {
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
            })}
          </svg>

          {/* Center Text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[11px] font-bold text-slate-900 leading-tight">
              ₹{(totalRevenue / 1000).toFixed(0)}k
            </span>
            <span className="text-[9px] text-slate-400 font-medium leading-none mt-0.5">
              Total Revenue
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 space-y-1.5">
          {methods.map((method) => (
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
              <span className="font-bold text-slate-800">{method.percentage}%</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
