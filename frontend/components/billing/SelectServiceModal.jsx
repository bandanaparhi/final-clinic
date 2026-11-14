'use client';

import React, { useState, useMemo, useEffect } from 'react';
import {
  X,
  Search,
  Stethoscope,
  Plus,
  Check,
  Clock,
  MapPin,
  Sparkles,
  Filter,
  CheckCircle2,
  Activity,
  Layers,
} from 'lucide-react';
import { getClinicalServices } from '@/services/api';

export default function SelectServiceModal({
  isOpen,
  onClose,
  onAddService,
}) {
  const [services, setServices] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedService, setSelectedService] = useState(null);
  const [quantity, setQuantity] = useState(1);

  // Load active services from PostgreSQL database
  useEffect(() => {
    if (isOpen) {
      getClinicalServices({ status: 'active' })
        .then((data) => {
          if (Array.isArray(data)) {
            // Filter strictly active and non-archived
            setServices(data.filter((s) => s.is_active !== false && !s.is_archived));
          }
        })
        .catch((err) => {
          console.error('Error fetching clinical services for modal:', err);
        });
    }
  }, [isOpen]);

  // Categories
  const categories = useMemo(() => {
    const cats = services.map((s) => s.category).filter(Boolean);
    return ['ALL', ...Array.from(new Set(cats))];
  }, [services]);

  // Filtered services
  const filteredServices = useMemo(() => {
    return services.filter((s) => {
      if (selectedCategory !== 'ALL' && s.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = s.name?.toLowerCase().includes(q);
        const matchCode = s.code?.toLowerCase().includes(q);
        const matchSpec = s.specialty?.toLowerCase().includes(q);
        const matchDesc = s.description?.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchSpec && !matchDesc) return false;
      }
      return true;
    });
  }, [services, searchQuery, selectedCategory]);

  if (!isOpen) return null;

  const handleInstantAdd = (service, qty = 1) => {
    const lineItem = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      description: service.name,
      category: service.category,
      quantity: Number(qty) > 0 ? Number(qty) : 1,
      unitPrice: service.price,
      discount: 0,
      total: (Number(qty) > 0 ? Number(qty) : 1) * service.price,
      serviceCode: service.code,
      specialty: service.specialty,
      duration: service.duration,
    };

    onAddService(lineItem);
    setSelectedService(null);
    setQuantity(1);
    onClose();
  };

  const getCategoryBadge = (cat) => {
    switch (cat) {
      case 'Consultation':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'Procedure':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Laboratory Tests':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-teal-50/50 via-white to-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-200/80 flex items-center justify-center text-[#087E80]">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Add Clinical Services &amp; Procedures
              </h3>
              <p className="text-[11px] text-slate-500">
                Select clinical treatments, specialist evaluations, or diagnostic assays
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="p-4 border-b border-slate-100 bg-slate-50/60 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search services by procedure name (Laser, Consultation, PRP, CBC, Biopsy)..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
              autoFocus
            />
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? 'bg-[#087E80] text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? 'All Clinical Services' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Services Grid */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[260px] max-h-[380px]">
          {filteredServices.length === 0 ? (
            <div className="py-14 text-center text-slate-400 text-xs">
              <Stethoscope className="w-8 h-8 mx-auto mb-2 text-slate-300" />
              No clinical services found matching &quot;{searchQuery}&quot;
            </div>
          ) : (
            filteredServices.map((service) => {
              const isSelected = selectedService?.id === service.id;

              return (
                <div
                  key={service.id}
                  onClick={() => setSelectedService(service)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-teal-50/40 border-[#087E80] shadow-xs ring-1 ring-[#087E80]'
                      : 'bg-white border-slate-200/80 hover:border-teal-300 hover:bg-slate-50/50'
                  }`}
                >
                  {/* Service Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold text-xs text-slate-900">
                        {service.name}
                      </span>
                      <span
                        className={`px-2 py-0.2 rounded-full text-[10px] font-bold border ${getCategoryBadge(
                          service.category
                        )}`}
                      >
                        {service.category}
                      </span>
                      {service.popular && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 font-bold text-[9px] border border-amber-200 flex items-center gap-0.5">
                          <Sparkles className="w-2.5 h-2.5" /> Popular
                        </span>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {service.description}
                    </p>

                    <div className="flex items-center gap-3 text-[10px] text-slate-400 mt-1 font-mono">
                      <span>Code: {service.code}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5 text-slate-400" />
                        {service.duration}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-2.5 h-2.5 text-slate-400" />
                        {service.room}
                      </span>
                    </div>
                  </div>

                  {/* Price & Action */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <div className="text-right">
                      <div className="text-sm font-bold text-slate-900 font-mono">
                        ₹{service.price.toLocaleString('en-IN')}
                      </div>
                      <span className="text-[10px] text-slate-400">Standard Fee</span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInstantAdd(service, 1);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#087E80] hover:bg-[#06696B] text-white shadow-2xs transition-colors flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>+ Add to Bill</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Service Bar with Stepper */}
        {selectedService && (
          <div className="p-3.5 bg-slate-50 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-semibold text-slate-600">Selected:</span>
              <strong className="text-slate-900 truncate">{selectedService.name}</strong>
              <span className="font-mono text-[#087E80] font-bold">
                (₹{selectedService.price} / unit)
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 text-[11px]">Qty:</span>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                  className="w-14 px-2 py-1 text-xs border border-slate-200 rounded-md bg-white text-center font-bold font-mono focus:outline-none focus:ring-1 focus:ring-[#087E80]"
                />
              </div>

              <div className="text-xs font-mono font-bold text-slate-900">
                Total: ₹{(selectedService.price * quantity).toLocaleString('en-IN')}
              </div>

              <button
                type="button"
                onClick={() => handleInstantAdd(selectedService, quantity)}
                className="px-3.5 py-1.5 rounded-lg bg-[#087E80] hover:bg-[#06696B] text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Confirm &amp; Add</span>
              </button>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between bg-white text-xs text-slate-500">
          <span>
            {filteredServices.length} clinical procedures &amp; consultations available
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
