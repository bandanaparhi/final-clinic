'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Wrench, ShieldCheck, CheckCircle, Activity, Plus } from 'lucide-react';

export default function EquipmentPage() {
  const machinery = [
    { name: 'Q-Switched Nd:YAG Laser System (Medlite C6)', id: 'MED-401', status: 'Operational', room: 'Laser Suite 1', lastCalibrated: '15 Oct 2026' },
    { name: 'Dermatoscope Polarized Pro (DermLite DL4)', id: 'MED-402', status: 'In Use', room: 'OPD Cabin 101', lastCalibrated: '20 Oct 2026' },
    { name: 'High-Frequency Electrocautery Unit (Ellman)', id: 'MED-403', status: 'Operational', room: 'Minor OT Room', lastCalibrated: '10 Oct 2026' },
    { name: 'Class B Autoclave Sterilizer 24L (Euronda)', id: 'MED-404', status: 'Operational', room: 'Sterilization CSSD', lastCalibrated: '24 Oct 2026' },
    { name: 'Narrowband UVB Phototherapy Canopy', id: 'MED-405', status: 'Maintenance Due', room: 'Phototherapy Room', lastCalibrated: '01 Sep 2026' },
    { name: 'Digital Dermascope Video Imaging System', id: 'MED-406', status: 'Operational', room: 'Trichology Lab', lastCalibrated: '18 Oct 2026' },
  ];

  return (
    <DashboardLayout title="Medical Equipment & Assets">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinical Devices &amp; Biomedical Equipment</h2>
            <p className="text-[11px] text-slate-500">Biomedical asset calibration, maintenance schedules and sterilization logs</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0">
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Equipment</span>
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/80 p-4 sm:p-5 shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] uppercase font-bold text-slate-400">
                  <th className="pb-3">Asset Tag</th>
                  <th className="pb-3">Equipment Model &amp; Type</th>
                  <th className="pb-3">Location / Cabin</th>
                  <th className="pb-3">Last Calibration</th>
                  <th className="pb-3">Operational Status</th>
                  <th className="pb-3 text-right">Biomedical Log</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {machinery.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 font-mono font-bold text-slate-700">{m.id}</td>
                    <td className="py-3 font-semibold text-slate-900">{m.name}</td>
                    <td className="py-3 text-slate-600 font-medium">{m.room}</td>
                    <td className="py-3 text-slate-500 font-mono text-[11px]">{m.lastCalibrated}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                        m.status === 'Operational'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : m.status === 'In Use'
                          ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}>
                        {m.status}
                      </span>
                    </td>
                    <td className="py-3 text-right text-[#087E80] font-semibold cursor-pointer hover:underline">
                      View Cert
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
