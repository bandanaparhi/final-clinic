'use client';

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { servicesList } from '@/data/mockData';
import { Sparkles, Check, Clock, Plus, Stethoscope } from 'lucide-react';

export default function ServicesPage() {
  const serviceDetails = [
    { name: "Dermatology Consultation", fee: "₹800", time: "20 mins", desc: "Comprehensive skin, hair & scalp clinical evaluation with prescription" },
    { name: "Laser Skin Resurfacing", fee: "₹3,500", time: "45 mins", desc: "Fractional CO2 laser for acne scars, pigmentation and texture refinement" },
    { name: "PRP Hair Restoration Therapy", fee: "₹4,200", time: "60 mins", desc: "Autologous platelet-rich plasma injection for follicular revitalization" },
    { name: "Chemical Peels & Skin Rejuvenation", fee: "₹2,200", time: "30 mins", desc: "Medical grade Glycolic, Salicylic & TCA peel protocols" },
    { name: "Wart & Skin Tag Removal", fee: "₹1,500", time: "25 mins", desc: "Radiofrequency electrocautery & cryo-ablation treatment" },
    { name: "Minor Dermato-Surgery & Biopsy", fee: "₹2,800", time: "40 mins", desc: "Punch biopsy, cyst excision, and diagnostic histopathology" },
    { name: "Acne Scar Subcision", fee: "₹3,200", time: "45 mins", desc: "Nokor needle subcision for tethered rolling & boxcar acne scars" },
    { name: "Allergy Patch Testing", fee: "₹2,400", time: "30 mins", desc: "Standard Indian battery patch testing for contact dermatitis allergens" },
  ];

  return (
    <DashboardLayout title="Clinical Treatments & Procedures">
      <div className="space-y-4 max-w-[1536px] mx-auto">
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Clinical Treatments &amp; OPD Service Catalog</h2>
            <p className="text-[11px] text-slate-500">Standardized consultation fees, procedure packages and clinical protocols</p>
          </div>
          <button className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0">
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Procedure</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {serviceDetails.map((service) => (
            <div key={service.name} className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all">
              <div>
                <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] mb-3">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 leading-snug">{service.name}</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{service.desc}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-slate-900 text-sm">{service.fee}</span>
                  <span className="text-[10px] text-slate-400 block font-normal">Est. {service.time}</span>
                </div>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Available
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}
