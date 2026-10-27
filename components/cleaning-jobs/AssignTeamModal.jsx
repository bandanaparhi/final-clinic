'use client';

import React, { useState } from 'react';
import { X, UserPlus, Users, Check } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { availableTeams } from '@/data/mockJobs';

export default function AssignTeamModal() {
  const { selectedJobForAssign, setSelectedJobForAssign, assignTeam } = useApp();

  const [selectedTeam, setSelectedTeam] = useState(
    selectedJobForAssign?.team || availableTeams[0]
  );

  if (!selectedJobForAssign) return null;

  const handleSave = () => {
    assignTeam(selectedJobForAssign.id, selectedTeam);
    setSelectedJobForAssign(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80]">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Assign Cleaning Crew
              </h3>
              <p className="text-[11px] text-slate-500">
                Dispatch team for {selectedJobForAssign.client}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedJobForAssign(null)}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <p className="text-slate-600 mb-2">
            Select an operational cleaning crew to dispatch for{' '}
            <strong className="text-slate-900">{selectedJobForAssign.service}</strong>:
          </p>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {availableTeams.map((teamName) => (
              <div
                key={teamName}
                onClick={() => setSelectedTeam(teamName)}
                className={`p-3 rounded-lg border flex items-center justify-between cursor-pointer transition-colors ${
                  selectedTeam === teamName
                    ? 'border-[#087E80] bg-teal-50/50 text-[#087E80] font-semibold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-slate-400" />
                  <span>{teamName}</span>
                </div>
                {selectedTeam === teamName && (
                  <Check className="w-4 h-4 text-[#087E80]" />
                )}
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2 mt-4">
            <button
              onClick={() => setSelectedJobForAssign(null)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold shadow-xs transition-colors"
            >
              Confirm Assignment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
