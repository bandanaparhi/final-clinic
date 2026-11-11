'use client';

import React, { useState, useMemo } from 'react';
import { Search, Check, X } from 'lucide-react';

export default function DoctorFilterPanel({
  doctors = [],
  selectedDoctorIds = [],
  setSelectedDoctorIds,
  onManageAvailability,
}) {
  const [searchDoctor, setSearchDoctor] = useState('');

  const filteredDoctors = useMemo(() => {
    if (!searchDoctor.trim()) return doctors;
    const q = searchDoctor.trim().toLowerCase();
    return doctors.filter((doc) => {
      const name = (doc.name || '').toLowerCase();
      const spec = (doc.specialization || doc.specialty || '').toLowerCase();
      const room = (doc.room || '').toLowerCase();
      const phone = (doc.phone || '').toLowerCase();
      return name.includes(q) || spec.includes(q) || room.includes(q) || phone.includes(q);
    });
  }, [doctors, searchDoctor]);

  const isAllFilteredSelected =
    filteredDoctors.length > 0 &&
    filteredDoctors.every((d) => selectedDoctorIds.includes(d.id));

  const handleToggleAll = () => {
    if (isAllFilteredSelected) {
      const filteredIds = new Set(filteredDoctors.map((d) => d.id));
      setSelectedDoctorIds(selectedDoctorIds.filter((id) => !filteredIds.has(id)));
    } else {
      const newIds = new Set([...selectedDoctorIds, ...filteredDoctors.map((d) => d.id)]);
      setSelectedDoctorIds(Array.from(newIds));
    }
  };

  const handleToggleDoctor = (id) => {
    if (selectedDoctorIds.includes(id)) {
      setSelectedDoctorIds(selectedDoctorIds.filter((dId) => dId !== id));
    } else {
      setSelectedDoctorIds([...selectedDoctorIds, id]);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card space-y-3">
      {/* Title */}
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-xs text-slate-900">Doctors</h3>
        <span className="text-[10px] text-slate-400 font-medium">
          {selectedDoctorIds.length} of {doctors.length} visible
        </span>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
        <input
          type="text"
          value={searchDoctor}
          onChange={(e) => setSearchDoctor(e.target.value)}
          placeholder="Search doctor..."
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
        />
        {searchDoctor && (
          <button
            type="button"
            onClick={() => setSearchDoctor('')}
            className="absolute right-2 top-2 p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer"
            title="Clear search"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Doctor Checklist */}
      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
        {doctors.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-xs text-slate-500 font-medium">No doctors registered</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Add doctors under Staff</p>
          </div>
        ) : (
          <>
            {/* All Doctors toggle */}
            <div
              onClick={handleToggleAll}
              className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-50 cursor-pointer select-none transition-colors"
            >
              <div
                className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                  isAllFilteredSelected
                    ? 'bg-[#087E80] border-[#087E80] text-white'
                    : selectedDoctorIds.length > 0
                    ? 'bg-teal-50 border-[#087E80] text-[#087E80]'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isAllFilteredSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                {!isAllFilteredSelected && selectedDoctorIds.length > 0 && (
                  <span className="w-1.5 h-0.5 bg-[#087E80] rounded" />
                )}
              </div>
              <span className="text-xs font-bold text-slate-800">
                {searchDoctor ? 'All Matching Doctors' : 'All Doctors'}
              </span>
            </div>

            {/* Individual Doctor Items */}
            {filteredDoctors.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">
                No matching doctors found for &quot;{searchDoctor}&quot;
              </div>
            ) : (
              filteredDoctors.map((doc) => {
                const isSelected = selectedDoctorIds.includes(doc.id);

                return (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-1 rounded-lg hover:bg-slate-50 group transition-colors"
                  >
                    <div
                      onClick={() => handleToggleDoctor(doc.id)}
                      className="flex items-center gap-2 cursor-pointer flex-1 min-w-0 select-none"
                    >
                      <div
                        className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 transition-all ${
                          isSelected
                            ? 'bg-[#087E80] border-[#087E80] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>

                      <div
                        className={`w-6 h-6 rounded-full ${
                          doc.avatarBg || 'bg-teal-600'
                        } text-white text-[10px] font-bold flex items-center justify-center shrink-0 shadow-2xs`}
                      >
                        {doc.avatar}
                      </div>

                      <div className="truncate">
                        <div className="text-[11px] font-semibold text-slate-800 truncate leading-tight">
                          {doc.name}
                        </div>
                        <div className="text-[9px] text-slate-400 truncate leading-tight">
                          {doc.specialization}
                        </div>
                      </div>
                    </div>

                    {/* Manage Availability trigger button */}
                    {onManageAvailability && (
                      <button
                        type="button"
                        onClick={() => onManageAvailability(doc)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-[#087E80] rounded transition-opacity cursor-pointer"
                        title="Manage Availability"
                      >
                        ⚙
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </>
        )}
      </div>
    </div>
  );
}
