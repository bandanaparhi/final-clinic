'use client';

import React from 'react';
import Link from 'next/link';
import { Eye, Edit2, Trash2, Phone, MessageCircle, CalendarPlus, UserPlus, Users } from 'lucide-react';
import { useUI } from '@/context/AppContext';
import { formatAge } from '@/services/age';

export default function ClientsTable({ clients = [], onOpenNewClient, isDoctor }) {
  const { setSelectedClientForDetails, setSelectedClientForEdit, setSelectedClientForDelete } = useUI();

  return (
    <div className="bg-white rounded-xl border border-slate-300 shadow-sm overflow-hidden">
      <div className="overflow-x-auto min-h-[380px]">
        {clients.length === 0 ? (
          <div className="py-16 text-center flex flex-col items-center justify-center gap-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-1">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm text-black font-bold">
              {isDoctor ? 'No consulted patients found.' : 'No patients match your search criteria.'}
            </p>
            <p className="text-xs text-slate-500 max-w-sm">
              {isDoctor
                ? 'You do not have any patient consultation history or appointments yet. Patients who consult with you will automatically appear here.'
                : 'Try adjusting your search query, register a new patient, or book an appointment.'}
            </p>
            <div className="flex items-center gap-2 mt-3">
              <Link
                href="/clients/create"
                className="inline-flex items-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ New Patient</span>
              </Link>
              <Link
                href="/appointments/new"
                className="inline-flex items-center gap-1.5 bg-teal-50 hover:bg-teal-100 border border-teal-300 text-[#087E80] px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Book Appointment</span>
              </Link>
            </div>
          </div>
        ) : (
          <table className="w-full min-w-[850px] text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80">
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Patient / UHID
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Age / Gender
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Weight
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Mobile
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Department / Specialty
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Consulting Doctor
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Consultations
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider whitespace-nowrap">
                  Last Consultation
                </th>
                <th className="py-3 px-4 text-xs font-black text-black uppercase tracking-wider text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs font-bold text-black">
              {clients.map((client) => (
                <tr
                  key={client.id}
                  className="hover:bg-slate-50 transition-colors group"
                >
                  {/* Column 1: Patient avatar & UHID */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-full ${
                          client.avatarBg || 'bg-teal-600'
                        } text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs`}
                      >
                        {client.avatar}
                      </div>
                      <div>
                        <Link
                          href={`/clients/${encodeURIComponent(client.id)}`}
                          className="block font-black text-black text-xs sm:text-sm leading-tight hover:text-[#087E80] hover:underline transition-colors"
                          title="Open full patient record"
                        >
                          {client.name}
                        </Link>
                        <div className="text-xs text-slate-800 font-bold font-mono mt-0.5 flex items-center gap-1">
                          <span>{client.id}</span>
                          {client.bloodGroup && (
                            <>
                              <span className="text-slate-400">·</span>
                              <span className="font-extrabold text-rose-700">{client.bloodGroup}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Column 2: Age / Gender / DOB */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-black bg-teal-100 text-teal-950 border border-teal-300 w-fit">
                        {client.age || client.ageMonths != null ? `${formatAge(client.age, client.ageMonths, 'Yrs')} · ${client.gender || 'OPD'}` : client.type || 'OPD Patient'}
                      </span>
                      {client.dob && (
                        <span className="text-xs text-slate-800 font-bold font-mono pl-0.5">
                          DOB: {client.dob}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Column 3: Weight */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    {client.weight ? (
                      <span className="font-bold text-black font-mono text-xs bg-slate-100 border border-slate-300 px-2 py-0.5 rounded">
                        {client.weight.includes('kg') ? client.weight : `${client.weight} kg`}
                      </span>
                    ) : (
                      <span className="text-slate-600 font-mono text-xs">—</span>
                    )}
                  </td>

                  {/* Column 4: Mobile with Quick Actions */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-black font-bold">
                        {client.formattedMobile || client.mobile}
                      </span>
                      <a
                        href={`tel:${client.mobile?.replace(/[^0-9]/g, '')}`}
                        className="p-1 rounded text-emerald-700 hover:bg-emerald-100 transition-colors inline-flex items-center"
                        title={`Call ${client.name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone className="w-3.5 h-3.5 stroke-[2.5]" />
                      </a>
                      <a
                        href={`https://wa.me/${client.mobile?.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1 rounded text-emerald-700 hover:bg-emerald-100 transition-colors inline-flex items-center"
                        title={`WhatsApp ${client.name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MessageCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                      </a>
                    </div>
                  </td>

                  {/* Column 4: Department / Specialty */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-black bg-teal-100 text-teal-950 border border-teal-300">
                      {client.department || client.type || 'Dermatology OPD'}
                    </span>
                  </td>

                  {/* Column 5: Consulting Doctor */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-black text-black">
                      {client.doctor || client.lastServiceTeam || '—'}
                    </div>
                  </td>

                  {/* Column 6: Consultations */}
                  <td className="py-3 px-4 font-black text-black whitespace-nowrap">
                    {client.jobsCount || 0} visits
                  </td>

                  {/* Column 7: Last Consultation */}
                  <td className="py-3 px-4 whitespace-nowrap">
                    {client.lastServiceDate && client.lastServiceDate !== '—' ? (
                      <div className="font-bold text-black">
                        {client.lastServiceDate}
                      </div>
                    ) : null}
                    {client.lastServiceType && client.lastServiceType !== '—' ? (
                      <div className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                        {client.lastServiceType}
                      </div>
                    ) : client.diagnosis && client.diagnosis !== '—' ? (
                      <div className="text-xs font-bold text-slate-800 truncate max-w-[170px]">
                        {client.diagnosis}
                      </div>
                    ) : null}
                  </td>

                  {/* Column 8: Actions */}
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {/* Book Appointment for this patient */}
                      <Link
                        href={`/appointments/new?patientId=${encodeURIComponent(client.id || '')}&patientName=${encodeURIComponent(client.name || '')}&patientPhone=${encodeURIComponent(client.mobile || '')}&age=${encodeURIComponent(client.age ?? '')}&ageMonths=${encodeURIComponent(client.ageMonths ?? '')}&gender=${encodeURIComponent(client.gender || '')}&bloodGroup=${encodeURIComponent(client.bloodGroup || client.blood_group || '')}&address=${encodeURIComponent(client.address || '')}`}
                        className="p-1 rounded bg-teal-50 border border-teal-300 text-[#087E80] hover:bg-teal-100 hover:border-teal-400 transition-colors inline-flex items-center justify-center cursor-pointer"
                        title={`Book appointment for ${client.name}`}
                      >
                        <CalendarPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                      </Link>

                      {/* View Details - Eye icon with teal tint */}
                      <button
                        type="button"
                        onClick={() => setSelectedClientForDetails(client)}
                        className="p-1 rounded bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer inline-flex items-center justify-center"
                        title="View patient medical profile"
                      >
                        <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>

                      {/* Edit Client — Dedicated Edit Page */}
                      <Link
                        href={`/clients/${encodeURIComponent(client.id)}/edit`}
                        className="p-1 rounded border border-slate-300 bg-white text-black hover:text-[#087E80] hover:border-teal-400 hover:bg-teal-50 transition-colors inline-flex items-center justify-center"
                        title="Edit patient details on dedicated page"
                      >
                        <Edit2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      </Link>

                      {/* Delete Client */}
                      <button
                        type="button"
                        onClick={() => setSelectedClientForDelete(client)}
                        className="p-1 rounded border border-rose-300 bg-rose-50 text-rose-700 hover:text-rose-900 hover:border-rose-400 hover:bg-rose-100 transition-colors cursor-pointer inline-flex items-center justify-center"
                        title="Delete patient record"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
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
