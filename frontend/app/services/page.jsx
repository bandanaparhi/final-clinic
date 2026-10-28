'use client';

import React, { useState, useEffect } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { getClinicalServices } from '@/services/api';
import { Sparkles, Check, Clock, Plus, Stethoscope, Loader2 } from 'lucide-react';

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    getClinicalServices()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setServices(data);
        }
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <DashboardLayout title="Clinical Treatments & Procedures">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinical Treatments &amp; OPD Service Catalog</h2>
            <p className="text-[11px] text-slate-500">Standardized consultation fees, procedure packages and clinical protocols synchronized with database</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0">
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Procedure</span>
          </button>
        </div>

        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#087E80]" />
            Loading clinical services from database...
          </div>
        ) : services.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200/80">
            No services registered in the database yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {services.map((service) => (
              <div key={service.id || service.name} className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
                <div>
                  <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] mb-3">
                    <Stethoscope className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">{service.name}</h3>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">{service.department || service.category}</p>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    {service.description || `${service.department || service.category} clinical procedure and consultation.`}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 text-sm">₹{service.price}</span>
                    <span className="text-[10px] text-slate-400 block font-normal">Est. {service.duration_minutes || 30} mins</span>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
