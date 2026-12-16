'use client';

import React, { useState } from 'react';
import {
  Eye,
  Pen,
  CheckCircle2,
  CalendarClock,
  Trash2,
  AlertCircle,
  Phone,
  ChevronLeft,
  ChevronRight,
  UserCheck,
} from 'lucide-react';
import FollowUpStatusBadge from './FollowUpStatusBadge';
import { calculateDaysLeft } from '@/services/api';

export default function FollowUpTable({
  followUps = [],
  onViewDetails,
  onEditFollowUp,
  onMarkCompleted,
  onReschedule,
  onCancelFollowUp,
  onResetFilters,
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const totalPages = Math.ceil(followUps.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentItems = followUps.slice(startIndex, startIndex + itemsPerPage);

  const isOverdue = (dateStr, status) => {
    if (status === 'Completed' || status === 'Cancelled') return false;
    const info = calculateDaysLeft(dateStr);
    return info.status === 'overdue';
  };

  const isToday = (dateStr) => {
    const info = calculateDaysLeft(dateStr);
    return info.status === 'today';
  };

  const getTypeBadgeClass = (type) => {
    switch (type) {
      case 'Post-Procedure Review':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Medication Review':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Report Review':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Chronic Condition Review':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'Routine Review':
      default:
        return 'bg-teal-50 text-[#087E80] border-teal-200';
    }
  };

  if (followUps.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-12 text-center shadow-card">
        <div className="w-12 h-12 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center mx-auto text-slate-400 mb-3">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h3 className="font-bold text-slate-900 text-sm">No follow-ups found</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
          No records match your selected tab or filter criteria. Try adjusting your search query or reset filters.
        </p>
        {onResetFilters && (
          <button
            onClick={onResetFilters}
            className="mt-4 px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
              <th className="py-3 px-4">PATIENT</th>
              <th className="py-3 px-4">DOCTOR</th>
              <th className="py-3 px-4">FOLLOW-UP TYPE</th>
              <th className="py-3 px-4">LAST VISIT</th>
              <th className="py-3 px-4">FOLLOW-UP DATE</th>
              <th className="py-3 px-4">TIME</th>
              <th className="py-3 px-4">STATUS</th>
              <th className="py-3 px-4 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {currentItems.map((item) => {
              const overdue = isOverdue(item.followUpDate, item.status);
              const todayVisit = isToday(item.followUpDate);
              const daysInfo = calculateDaysLeft(item.followUpDate);

              return (
                <tr
                  key={item.id}
                  className={`hover:bg-slate-50/80 transition-colors ${
                    overdue ? 'bg-rose-50/20' : ''
                  }`}
                >
                  {/* 1. Patient */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-8 h-8 rounded-full ${
                          item.avatarBg || 'bg-teal-600'
                        } text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        {item.avatar}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{item.patientName}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 mt-0.5">
                          <span>{item.patientId}</span>
                          <span>·</span>
                          <a
                            href={`tel:${item.patientPhone.replace(/[^0-9]/g, '')}`}
                            className="text-slate-500 hover:text-[#087E80] flex items-center gap-0.5 transition-colors font-sans"
                            title="Call Patient"
                          >
                            <Phone className="w-2.5 h-2.5 text-slate-400" />
                            <span>{item.patientPhone}</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* 2. Doctor */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-800">{item.doctorName}</div>
                    <div className="text-[11px] text-slate-400">{item.specialization}</div>
                  </td>

                  {/* 3. Follow-up Type */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${getTypeBadgeClass(
                        item.followUpType
                      )}`}
                    >
                      {item.followUpType}
                    </span>
                  </td>

                  {/* 4. Last Visit */}
                  <td className="py-3 px-4 text-slate-600 font-medium whitespace-nowrap">
                    {item.lastVisitDate}
                  </td>

                  {/* 5. Follow-up Date with exact date and days left */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 font-mono text-xs">
                          {item.followUpDate || item.formattedFollowUpDate}
                        </span>
                        <span
                          className={`text-[10px] font-black px-1.5 py-0.2 rounded-full border shadow-2xs ${daysInfo.badgeColor}`}
                        >
                          {daysInfo.text}
                        </span>
                      </div>
                      {item.formattedFollowUpDate &&
                        item.formattedFollowUpDate !== item.followUpDate && (
                          <span className="text-[10px] text-slate-500 font-medium">
                            {item.formattedFollowUpDate}
                          </span>
                        )}
                    </div>
                  </td>

                  {/* 6. Time */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="font-mono text-slate-700 font-medium">{item.followUpTime}</span>
                    {item.duration && <span className="text-[10px] text-slate-400 ml-1 font-sans">({item.duration})</span>}
                  </td>

                  {/* 7. Status */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <FollowUpStatusBadge status={item.status} />
                  </td>

                  {/* 8. Actions (5 square subtle buttons) */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {/* View */}
                      <button
                        onClick={() => onViewDetails(item)}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-[#087E80] hover:border-[#087E80] hover:bg-teal-50/50 transition-colors"
                        title="View follow-up details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit */}
                      <button
                        onClick={() => onEditFollowUp(item)}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-amber-600 hover:border-amber-300 hover:bg-slate-50 transition-colors"
                        title="Edit follow-up"
                      >
                        <Pen className="w-3.5 h-3.5" />
                      </button>

                      {/* Mark Completed */}
                      {item.status !== 'Completed' && item.status !== 'Cancelled' && (
                        <button
                          onClick={() => onMarkCompleted(item.id)}
                          className="p-1 rounded border border-slate-200 text-slate-500 hover:text-emerald-600 hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
                          title="Mark as completed"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Reschedule */}
                      {item.status !== 'Completed' && item.status !== 'Cancelled' && (
                        <button
                          onClick={() => onReschedule(item)}
                          className="p-1 rounded border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-blue-50/50 transition-colors"
                          title="Reschedule follow-up"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {/* Cancel */}
                      {item.status !== 'Cancelled' && (
                        <button
                          onClick={() => onCancelFollowUp(item)}
                          className="p-1 rounded border border-slate-200 text-rose-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition-colors"
                          title="Cancel follow-up"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination & Status Footer */}
      <div className="px-5 py-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 bg-white">
        <div>
          Showing{' '}
          <strong className="text-slate-800">
            {startIndex + 1} to {Math.min(startIndex + itemsPerPage, followUps.length)}
          </strong>{' '}
          of <strong className="text-slate-800">{followUps.length}</strong> follow-ups
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              className="p-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-600 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrentPage(i + 1)}
                className={`w-7 h-7 rounded text-xs font-semibold transition-colors ${
                  currentPage === i + 1
                    ? 'bg-[#087E80] text-white shadow-xs'
                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {i + 1}
              </button>
            ))}

            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-600 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
