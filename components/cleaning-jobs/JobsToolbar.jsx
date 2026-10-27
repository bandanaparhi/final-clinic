'use client';

import React, { useState } from 'react';
import { Calendar as CalendarIcon, Plus, ChevronDown } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function JobsToolbar({ totalCount = 125 }) {
  const {
    activeView,
    setActiveView,
    selectedDate,
    setSelectedDate,
    setIsNewJobModalOpen,
  } = useApp();

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);

  const availableDates = [
    '26/10/2026',
    '25/10/2026',
    '24/10/2026',
    '23/10/2026',
    '20/10/2026',
    '19/10/2026',
  ];

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
      {/* Left: View Tabs (List, Board, Calendar) & Date Picker */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Segmented View Tabs */}
        <div className="inline-flex rounded-lg border border-slate-200/80 bg-white p-0.5 shadow-2xs">
          <button
            onClick={() => setActiveView('list')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              activeView === 'list'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            List
          </button>
          <button
            onClick={() => setActiveView('board')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              activeView === 'board'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Board
          </button>
          <button
            onClick={() => setActiveView('calendar')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
              activeView === 'calendar'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Calendar
          </button>
        </div>

        {/* Date Selector Pill */}
        <div className="relative">
          <button
            onClick={() => setIsDatePickerOpen(!isDatePickerOpen)}
            className="flex items-center gap-2 bg-white border border-slate-200/80 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono">{selectedDate}</span>
            <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {isDatePickerOpen && (
            <div className="absolute top-full left-0 mt-1 w-44 bg-white rounded-lg border border-slate-200 shadow-lg py-1 z-50">
              <div className="px-3 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Select Date
              </div>
              {availableDates.map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setSelectedDate(d);
                    setIsDatePickerOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between hover:bg-slate-50 ${
                    selectedDate === d
                      ? 'text-[#087E80] font-bold bg-teal-50/50'
                      : 'text-slate-700'
                  }`}
                >
                  <span className="font-mono">{d}</span>
                  {selectedDate === d && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#087E80]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right: Date String + Total Count & + New Button */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-500 font-medium">
          Mon, 26 Oct · <strong className="text-slate-900 font-bold">{totalCount}</strong>{' '}
          appointments
        </span>

        <button
          onClick={() => setIsNewJobModalOpen(true)}
          className="flex items-center gap-1 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3 py-1 rounded-md text-xs font-semibold shadow-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>New</span>
        </button>
      </div>
    </div>
  );
}
