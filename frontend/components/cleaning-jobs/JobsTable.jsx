'use client';

import React from 'react';
import {
  FileText,
  UserPlus,
  Edit2,
  Trash2,
  Phone,
  MessageCircle,
  ExternalLink,
  MapPin,
  Calendar,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import JobStatusBadge from './JobStatusBadge';

export default function JobsTable({ jobs = [] }) {
  const {
    setSelectedJobForDetails,
    setSelectedJobForEdit,
    setSelectedJobForAssign,
    setSelectedJobForDelete,
    setIsNewJobModalOpen,
  } = useApp();



  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden">
      <div className="overflow-x-auto min-h-[350px]">
        {jobs.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <p className="text-xs text-slate-500 font-medium">
              No cleaning jobs match your current search and filter criteria.{' '}
              <button
                onClick={() => setIsNewJobModalOpen(true)}
                className="text-[#087E80] font-bold hover:underline ml-1"
              >
                Create a new job →
              </button>
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-white">
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Job ID
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Client
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Assigned Team
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Date & Time
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Service / Payment
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Status
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {jobs.map((job) => (
                <tr
                  key={job.id}
                  className="hover:bg-slate-50/70 transition-colors group"
                >
                  <td className="py-3 px-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                    {job.token || (job.serialNo ? `#${job.serialNo}` : `#${job.id.slice(-2)}`)}
                  </td>

                  {/* Column 2: Client with avatar, demographic tag & phone actions */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      {/* Avatar Initials */}
                      <div
                        className={`w-7 h-7 rounded-full ${
                          job.avatarBg || 'bg-teal-600'
                        } text-white flex items-center justify-center font-bold text-[11px] shrink-0 shadow-2xs`}
                      >
                        {job.avatar}
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 leading-tight hover:text-[#087E80] transition-colors cursor-pointer"
                            onClick={() => setSelectedJobForDetails(job)}
                          >
                            {job.client}
                          </span>
                          {job.clientAgeGender && (
                            <span className="text-[10px] text-slate-400 font-medium">
                              {job.clientAgeGender}
                            </span>
                          )}
                        </div>

                        {/* Phone & Call / WhatsApp Action Buttons */}
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-mono text-slate-400">
                            {job.phone}
                          </span>
                          <a
                            href={`tel:${job.phone?.replace(/[^0-9]/g, '')}`}
                            className="p-0.5 rounded text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center"
                            title={`Call ${job.client}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Phone className="w-2.5 h-2.5" />
                          </a>
                          <a
                            href={`https://wa.me/${job.phone?.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-0.5 rounded text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center"
                            title={`WhatsApp ${job.client}`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MessageCircle className="w-2.5 h-2.5" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Column 3: Assigned Team */}
                  <td className="py-3 px-4 text-slate-800 font-medium whitespace-nowrap">
                    {job.team}
                  </td>

                  {/* Column 4: Date & Time */}
                  <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                    <div className="font-medium text-slate-800">{job.date}</div>
                    <div className="text-[10px] text-slate-400">{job.time}</div>
                  </td>

                  {/* Column 5: Service / Source & Payment Status */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/60">
                        {job.source || 'Walk-in'}
                      </span>
                      <span className="text-slate-300">/</span>
                      <span
                        className={`text-[11px] font-bold ${
                          job.paymentStatus === 'Paid'
                            ? 'text-emerald-600'
                            : 'text-rose-500'
                        }`}
                      >
                        {job.paymentStatus}
                      </span>
                    </div>
                  </td>

                  {/* Column 6: Status Badge */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <JobStatusBadge status={job.status} />
                  </td>

                  {/* Column 7: Row Action Buttons matching screenshot */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {/* View Details */}
                      <button
                        onClick={() => setSelectedJobForDetails(job)}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-[#087E80] hover:border-[#087E80] hover:bg-slate-50 transition-colors"
                        title="View job details & checklist"
                      >
                        <FileText className="w-3.5 h-3.5" />
                      </button>

                      {/* Assign Team */}
                      <button
                        onClick={() => setSelectedJobForAssign(job)}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-blue-600 hover:border-blue-300 hover:bg-slate-50 transition-colors"
                        title="Assign cleaning team"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Job */}
                      <button
                        onClick={() => setSelectedJobForEdit(job)}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-amber-600 hover:border-amber-300 hover:bg-slate-50 transition-colors"
                        title="Edit job details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      {/* Delete Job */}
                      <button
                        onClick={() => setSelectedJobForDelete(job)}
                        className="p-1 rounded border border-slate-200 text-rose-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition-colors"
                        title="Delete job"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
