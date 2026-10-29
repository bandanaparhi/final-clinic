'use client';

import React from 'react';
import Link from 'next/link';
import { Eye, Edit2, Trash2, Phone, MessageCircle } from 'lucide-react';
import { useApp } from '@/context/AppContext';

export default function ClientsTable({ clients = [], onOpenNewClient }) {
  const {
    setSelectedClientForDetails,
    setSelectedClientForEdit,
    setSelectedClientForDelete,
  } = useApp();



  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-card overflow-hidden">
      <div className="overflow-x-auto min-h-[380px]">
        {clients.length === 0 ? (
          <div className="py-20 text-center flex flex-col items-center justify-center">
            <p className="text-xs text-slate-500 font-medium">
              No patients match your search criteria.{' '}
              <button
                onClick={onOpenNewClient}
                className="text-[#087E80] font-bold hover:underline ml-1"
              >
                Register a new patient →
              </button>
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[850px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-white">
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Patient / UHID
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Age / Gender
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Mobile
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Department / Specialty
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Consulting Doctor
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Consultations
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  Last Consultation
                </th>
                <th className="py-2.5 px-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-slate-50/70 transition-colors group"
                >
                  {/* Column 1: Patient avatar & UHID */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-full ${
                          client.avatarBg || 'bg-teal-600'
                        } text-white flex items-center justify-center font-bold text-[11px] shrink-0 shadow-2xs`}
                      >
                        {client.avatar}
                      </div>
                      <div>
                        <div
                          onClick={() => setSelectedClientForDetails(client)}
                          className="font-bold text-slate-900 leading-tight hover:text-[#087E80] transition-colors cursor-pointer"
                        >
                          {client.name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1">
                          <span>{client.id}</span>
                          {client.bloodGroup && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-rose-600">{client.bloodGroup}</span>
                            </>
                          )}
                          {client.weight && (
                            <>
                              <span>·</span>
                              <span className="font-semibold text-teal-700 bg-teal-50 px-1 rounded">{client.weight}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Column 2: Age / Gender / DOB */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200/70 w-fit">
                        {client.age ? `${client.age} Yrs · ${client.gender || 'OPD'}` : client.type || 'OPD Patient'}
                      </span>
                      {client.dob && (
                        <span className="text-[10px] text-slate-400 font-mono pl-0.5">
                          DOB: {client.dob}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Column 3: Mobile with Quick Actions */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-slate-700 font-medium">
                        {client.formattedMobile || client.mobile}
                      </span>
                      <a
                        href={`tel:${client.mobile?.replace(/[^0-9]/g, '')}`}
                        className="p-0.5 rounded text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center"
                        title={`Call ${client.name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone className="w-2.5 h-2.5" />
                      </a>
                      <a
                        href={`https://wa.me/${client.mobile?.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-0.5 rounded text-emerald-600 hover:bg-emerald-50 transition-colors inline-flex items-center"
                        title={`WhatsApp ${client.name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MessageCircle className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </td>

                  {/* Column 4: Department / Specialty */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-teal-50 text-[#087E80] border border-teal-200/70">
                      {client.department || client.type || 'Dermatology OPD'}
                    </span>
                  </td>

                  {/* Column 5: Consulting Doctor */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-800">
                      {client.doctor || client.lastServiceTeam || '—'}
                    </div>
                  </td>

                  {/* Column 6: Consultations */}
                  <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                    {client.jobsCount || 0} visits
                  </td>

                  {/* Column 7: Last Consultation */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-medium text-slate-800">
                      {client.lastServiceDate || '—'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate max-w-[170px]">
                      {client.lastServiceType || client.diagnosis || '—'}
                    </div>
                  </td>

                  {/* Column 8: Actions */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {/* View Details - Eye icon with teal tint */}
                      <button
                        type="button"
                        onClick={() => setSelectedClientForDetails(client)}
                        className="p-1 rounded bg-teal-50 border border-teal-200/70 text-[#087E80] hover:bg-teal-100 transition-colors"
                        title="View patient medical profile"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {/* Edit Client — Dedicated Edit Page */}
                      <Link
                        href={`/clients/${encodeURIComponent(client.id)}/edit`}
                        className="p-1 rounded border border-slate-200 text-slate-500 hover:text-[#087E80] hover:border-teal-300 hover:bg-teal-50 transition-colors"
                        title="Edit patient details on dedicated page"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Link>

                      {/* Delete Client */}
                      <button
                        type="button"
                        onClick={() => setSelectedClientForDelete(client)}
                        className="p-1 rounded border border-slate-200 text-rose-400 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50 transition-colors"
                        title="Delete patient record"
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
