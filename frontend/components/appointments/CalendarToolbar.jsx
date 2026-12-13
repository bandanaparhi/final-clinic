'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  SlidersHorizontal,
  Check,
  List,
  LayoutGrid,
  HelpCircle,
  Stethoscope,
  ChevronDown,
  Filter,
} from 'lucide-react';

export const mainViews = ['List', 'Calendar'];
export const calendarModes = ['Day', 'Week', 'Month'];

const viewIcons = {
  List: List,
  Calendar: LayoutGrid,
};

const viewDescriptions = {
  List: 'Table view with search & filters',
  Calendar: 'Visual OPD slot schedule',
};

const modeDescriptions = {
  Day: "See each doctor's morning & evening slots",
  Week: 'Weekly overview of appointments',
  Month: 'Monthly calendar bird-eye view',
};

export function getLocalTodayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function CalendarToolbar({
  currentView,
  setCurrentView,
  calendarMode,
  setCalendarMode,
  selectedDate,
  setSelectedDate,
  onTodayClick,
  doctorFilter,
  setDoctorFilter,
  doctors = [],
  statusFilter,
  setStatusFilter,
  onResetDate,
}) {
  const [showFiltersPopover, setShowFiltersPopover] = useState(false);
  const [showDoctorPopover, setShowDoctorPopover] = useState(false);
  const [hoveredView, setHoveredView] = useState(null);
  const [hoveredMode, setHoveredMode] = useState(null);
  const filtersRef = useRef(null);
  const doctorFilterRef = useRef(null);

  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const isToday = selectedDate === todayIso;
  const isPast = selectedDate < todayIso;

  // Active doctor display name
  const activeDoctorName = useMemo(() => {
    if (!doctorFilter || doctorFilter === 'All Doctors' || doctorFilter === 'All') {
      return 'All Doctors';
    }
    const found = doctors.find((d) => d.id === doctorFilter || d.name === doctorFilter);
    return found ? found.name : doctorFilter;
  }, [doctorFilter, doctors]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filtersRef.current && !filtersRef.current.contains(e.target)) {
        setShowFiltersPopover(false);
      }
      if (doctorFilterRef.current && !doctorFilterRef.current.contains(e.target)) {
        setShowDoctorPopover(false);
      }
    };
    if (showFiltersPopover || showDoctorPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showFiltersPopover, showDoctorPopover]);

  // Format date display with day of week (e.g. "Mon, 26/10/2026")
  const formatDisplayDate = (isoDate) => {
    if (!isoDate) return '26/10/2026';
    const parts = isoDate.split('-');
    if (parts.length === 3) {
      const [y, m, d] = parts.map(Number);
      const dt = new Date(y, m - 1, d);
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayName = days[dt.getDay()];
      return `${dayName}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
    }
    return isoDate;
  };

  const handlePrevDay = () => {
    if (!selectedDate) return;
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    const nextStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    setSelectedDate(nextStr);
  };

  const handleNextDay = () => {
    if (!selectedDate) return;
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + 1);
    const nextStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    setSelectedDate(nextStr);
  };

  const activeFilterCount = (statusFilter && statusFilter !== 'All' ? 1 : 0) + (doctorFilter && doctorFilter !== 'All Doctors' ? 1 : 0);

  return (
    <div className="bg-white px-4 py-2.5 rounded-xl border border-slate-200/80 shadow-card space-y-2 select-none">
      {/* Main Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left Area: View Switcher + Date Navigation */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Main View Tabs (List | Calendar) with icons and tooltip */}
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/60 relative">
            {mainViews.map((view) => {
              const Icon = viewIcons[view];
              return (
                <button
                  key={view}
                  onClick={() => setCurrentView(view)}
                  onMouseEnter={() => setHoveredView(view)}
                  onMouseLeave={() => setHoveredView(null)}
                  className={`relative flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    currentView === view
                      ? 'bg-[#087E80] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                  title={viewDescriptions[view]}
                >
                  {Icon && <Icon className="w-3 h-3" />}
                  {view}
                </button>
              );
            })}
          </div>

          {/* Date Selector with Reset Icon, Date Box, and Chevrons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {/* Date Picker Button with reset icon & Today Indicator */}
            <div className="relative flex items-center bg-white border border-slate-200 rounded-lg px-2.5 py-1 gap-2 text-xs font-semibold text-slate-800 shadow-xs hover:border-slate-300 transition-colors">
              <button
                type="button"
                onClick={onResetDate}
                title="Reset to today"
                className="text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
              <span className="font-mono text-slate-900 font-bold">
                {formatDisplayDate(selectedDate)}
              </span>

              {/* Explicit check: Today vs Past vs Future */}
              {isToday ? (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-[#087E80] border border-teal-200 inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#087E80] animate-pulse" />
                  Today
                </span>
              ) : (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 ${
                    isPast
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}
                  title={isPast ? "You are viewing a past date" : "You are viewing a future date"}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isPast ? 'bg-amber-500' : 'bg-blue-500'}`} />
                  {isPast ? 'Past Date' : 'Future Date'}
                </span>
              )}

              <label className="cursor-pointer text-slate-400 hover:text-[#087E80] transition-colors" title="Select date from calendar">
                <CalendarIcon className="w-3.5 h-3.5" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Prev / Next Arrows */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrevDay}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-xs cursor-pointer"
                title="Previous date"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleNextDay}
                className="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors shadow-xs cursor-pointer"
                title="Next date"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Today Button */}
            <button
              type="button"
              onClick={onTodayClick}
              className={`px-3 py-1 rounded-lg border text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                isToday
                  ? 'bg-teal-50 border-teal-300 text-[#087E80] font-bold'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-[#087E80]'
              }`}
              title={isToday ? "Currently viewing today's date" : "Jump back to today's date"}
            >
              {isToday ? '● Today' : 'Today'}
            </button>
          </div>
        </div>

        {/* Right Area: Day/Week/Month + Doctor Dropdown + Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Calendar Mode (Day | Week | Month) — only show in Calendar view */}
          {currentView === 'Calendar' && (
            <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/60">
              {calendarModes.map((mode) => (
                <button
                  key={mode}
                  onClick={() => setCalendarMode(mode)}
                  onMouseEnter={() => setHoveredMode(mode)}
                  onMouseLeave={() => setHoveredMode(null)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all ${
                    calendarMode === mode
                      ? 'bg-[#087E80] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                  title={modeDescriptions[mode]}
                >
                  {mode}
                </button>
              ))}
            </div>
          )}

          {/* Doctor Filter Button with Popover containing "All" and each doctor's name */}
          <div className="relative" ref={doctorFilterRef}>
            <button
              type="button"
              onClick={() => setShowDoctorPopover(!showDoctorPopover)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition-colors cursor-pointer ${
                showDoctorPopover || (doctorFilter !== 'All Doctors' && doctorFilter !== 'All')
                  ? 'bg-teal-50 border-teal-300 text-[#087E80] font-bold'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title="Filter appointments by doctor"
            >
              <Stethoscope className="w-3.5 h-3.5 text-[#087E80]" />
              <span className="max-w-[130px] truncate">{activeDoctorName}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                  showDoctorPopover ? 'rotate-180' : ''
                }`}
              />
            </button>

            {/* Doctor Popover Menu */}
            {showDoctorPopover && (
              <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 z-40 text-xs text-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-1.5">
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1">
                    <Filter className="w-3 h-3 text-[#087E80]" />
                    Filter by Doctor
                  </span>
                  {doctorFilter !== 'All Doctors' && doctorFilter !== 'All' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDoctorFilter('All Doctors');
                        setShowDoctorPopover(false);
                      }}
                      className="text-[10px] text-[#087E80] font-bold hover:underline cursor-pointer"
                    >
                      Reset (All)
                    </button>
                  )}
                </div>

                <div className="space-y-1 max-h-64 overflow-y-auto pr-0.5">
                  {/* All option */}
                  <button
                    type="button"
                    onClick={() => {
                      setDoctorFilter('All Doctors');
                      setShowDoctorPopover(false);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                      doctorFilter === 'All Doctors' || doctorFilter === 'All'
                        ? 'bg-teal-50 text-[#087E80] font-bold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-teal-100/70 text-[#087E80] flex items-center justify-center text-[10px] font-black">
                        ALL
                      </div>
                      <span>All Doctors ({doctors.length})</span>
                    </div>
                    {(doctorFilter === 'All Doctors' || doctorFilter === 'All') && (
                      <Check className="w-3.5 h-3.5 text-[#087E80]" />
                    )}
                  </button>

                  {/* Each Doctor option */}
                  {doctors.map((doc) => {
                    const isSelected = doctorFilter === doc.id || doctorFilter === doc.name;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => {
                          setDoctorFilter(doc.id);
                          setShowDoctorPopover(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                          isSelected
                            ? 'bg-teal-50 text-[#087E80] font-bold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center text-[10px] font-bold shrink-0">
                            {doc.avatar || doc.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-bold">{doc.name}</div>
                            <div className="text-[10px] text-slate-400 font-normal truncate">
                              {doc.specialization || 'OPD'}
                            </div>
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-[#087E80] shrink-0 ml-1.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Filters Popover Button */}
          <div className="relative" ref={filtersRef}>
            <button
              onClick={() => setShowFiltersPopover(!showFiltersPopover)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold shadow-xs transition-colors ${
                showFiltersPopover || statusFilter !== 'All'
                  ? 'bg-teal-50 border-teal-200 text-[#087E80]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              title="Filter by appointment status"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 w-4 h-4 rounded-full bg-[#087E80] text-white text-[9px] font-bold flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Filters Dropdown Popover */}
            {showFiltersPopover && (
              <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-xl shadow-xl border border-slate-200 p-3 z-30 text-xs text-slate-800 animate-in fade-in zoom-in-95 duration-100">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                  <span className="font-bold text-slate-900 text-xs">
                    Filter by Status
                  </span>
                  <button
                    onClick={() => {
                      setStatusFilter('All');
                      setShowFiltersPopover(false);
                    }}
                    className="text-[10px] text-[#087E80] hover:underline"
                  >
                    Reset
                  </button>
                </div>

                <div className="space-y-1">
                  {['All', 'Scheduled', 'In Consultation', 'Completed', 'Cancelled', 'No Show'].map(
                    (status) => (
                      <button
                        key={status}
                        onClick={() => {
                          setStatusFilter(status);
                          setShowFiltersPopover(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left ${
                          statusFilter === status
                            ? 'bg-teal-50 text-[#087E80] font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{status === 'All' ? 'All Statuses' : status}</span>
                        {statusFilter === status && (
                          <Check className="w-3.5 h-3.5 text-[#087E80]" />
                        )}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Doctor Filter Buttons Bar: contains 'All' and each doctor's name */}
      {doctors && doctors.length > 0 && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3 text-[#087E80]" />
            <span>Doctor:</span>
          </span>

          {/* 'All' Filter Button */}
          <button
            type="button"
            onClick={() => setDoctorFilter('All Doctors')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-2xs ${
              doctorFilter === 'All Doctors' || doctorFilter === 'All'
                ? 'bg-[#087E80] text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200/70 text-slate-700 hover:text-slate-900 border border-slate-200/70'
            }`}
            title="Show appointments for all doctors"
          >
            <span>All</span>
          </button>

          {/* Individual Doctor Buttons */}
          {doctors.map((doc) => {
            const isSelected = doctorFilter === doc.id || doctorFilter === doc.name;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => setDoctorFilter(isSelected ? 'All Doctors' : doc.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                  isSelected
                    ? 'bg-[#087E80] text-white shadow-xs ring-2 ring-[#087E80]/30'
                    : 'bg-white hover:bg-teal-50/70 text-slate-700 hover:text-[#087E80] border border-slate-200 hover:border-teal-300'
                }`}
                title={`Filter by ${doc.name} (${doc.specialization || 'OPD'})`}
              >
                <div
                  className={`w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center ${
                    isSelected ? 'bg-white text-[#087E80]' : 'bg-teal-50 text-[#087E80]'
                  }`}
                >
                  {doc.avatar || doc.name?.replace('Dr.', '').trim().charAt(0) || 'D'}
                </div>
                <span>{doc.name}</span>
                {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </button>
            );
          })}

          {doctorFilter !== 'All Doctors' && doctorFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setDoctorFilter('All Doctors')}
              className="text-[11px] font-bold text-[#087E80] hover:underline ml-1 cursor-pointer"
            >
              Reset to All
            </button>
          )}
        </div>
      )}
    </div>
  );
}
