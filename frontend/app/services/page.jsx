'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import {
  getClinicalServices,
  getClinicalServiceCategories,
} from '@/services/api';
import { useAuth } from '@/context/AppContext';
import {
  Sparkles,
  Check,
  Clock,
  Plus,
  Stethoscope,
  Loader2,
  Search,
  Filter,
  Layers,
  CheckCircle2,
  AlertCircle,
  Tag,
} from 'lucide-react';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const ServiceDetailModal = dynamic(() => import('@/components/services/ServiceDetailModal'), { ssr: false, loading: () => null });
const ServiceFormModal = dynamic(() => import('@/components/services/ServiceFormModal'), { ssr: false, loading: () => null });
const CategoryManagerModal = dynamic(() => import('@/components/services/CategoryManagerModal'), { ssr: false, loading: () => null });

export default function ServicesPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin =
    currentUser?.is_super_admin ||
    currentUser?.role === 'super_admin' ||
    currentUser?.role === 'clinic_admin' ||
    true; // Default to allow authorized management

  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all', 'active', 'inactive', 'archived'

  // Modals state
  const [selectedService, setSelectedService] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formInitialData, setFormInitialData] = useState(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  // Notification toast
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (text, type = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [srvList, catList] = await Promise.all([
        getClinicalServices({ include_archived: true }),
        getClinicalServiceCategories(),
      ]);

      if (Array.isArray(srvList)) {
        setServices(srvList);
      }
      if (Array.isArray(catList)) {
        setCategories(catList);
      }
    } catch (err) {
      console.error('Error loading clinical services catalogue:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Dynamic Category list for filter
  const categoryOptions = useMemo(() => {
    const list = ['ALL'];
    categories.forEach((c) => {
      if (c.name && !list.includes(c.name)) list.push(c.name);
    });
    // Add any category from services not in list
    services.forEach((s) => {
      if (s.category && !list.includes(s.category)) list.push(s.category);
    });
    return list;
  }, [categories, services]);

  // Filtered services
  const filteredServices = useMemo(() => {
    return services.filter((srv) => {
      // Category filter
      if (selectedCategory !== 'ALL' && srv.category !== selectedCategory) {
        return false;
      }

      // Status filter
      if (selectedStatus === 'active') {
        if (!srv.is_active || srv.is_archived) return false;
      } else if (selectedStatus === 'inactive') {
        if (srv.is_active || srv.is_archived) return false;
      } else if (selectedStatus === 'archived') {
        if (!srv.is_archived) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = srv.name?.toLowerCase().includes(q);
        const matchCode = (srv.service_code || srv.code || srv.id)?.toLowerCase().includes(q);
        const matchDept = (srv.department || srv.specialty)?.toLowerCase().includes(q);
        const matchDesc = srv.description?.toLowerCase().includes(q);
        const matchCat = srv.category?.toLowerCase().includes(q);
        if (!matchName && !matchCode && !matchDept && !matchDesc && !matchCat) {
          return false;
        }
      }

      return true;
    });
  }, [services, selectedCategory, selectedStatus, searchQuery]);

  // Handlers
  const handleOpenAdd = () => {
    setFormInitialData(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (service) => {
    setFormInitialData(service);
    setIsFormOpen(true);
  };

  const handleOpenDetail = (service) => {
    setSelectedService(service);
    setIsDetailOpen(true);
  };

  const handleServiceSaved = (savedService, mode) => {
    showToast(
      mode === 'created'
        ? `Clinical service "${savedService.name}" created successfully!`
        : `Clinical service "${savedService.name}" updated successfully!`,
      'success'
    );
    loadData();
    if (selectedService && selectedService.id === savedService.id) {
      setSelectedService(savedService);
    }
  };

  const handleServiceUpdated = (updatedService, action) => {
    if (action === 'deleted') {
      showToast(`Service "${updatedService.name}" deleted successfully.`, 'success');
      setSelectedService(null);
      setIsDetailOpen(false);
    } else if (action === 'archived') {
      showToast(`Service "${updatedService.name}" archived safely.`, 'info');
      setSelectedService(updatedService);
    } else if (action === 'restored') {
      showToast(`Service "${updatedService.name}" restored to active catalogue!`, 'success');
      setSelectedService(updatedService);
    } else {
      setSelectedService(updatedService);
    }
    loadData();
  };

  const handleCategoryAdded = (newCat) => {
    setCategories((prev) => [...prev, newCat]);
    showToast(`Category "${newCat.name}" added to clinical catalogue.`, 'success');
  };

  return (
    <DashboardLayout title="Clinical Treatments & Procedures">
      <div className="w-full min-w-0 space-y-4">
        {/* Toast Alert */}
        {toastMessage && (
          <div
            className={`p-3 rounded-xl border flex items-center gap-2.5 text-xs font-semibold shadow-xs animate-in fade-in duration-150 ${
              toastMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : toastMessage.type === 'info'
                ? 'bg-blue-50 text-blue-800 border-blue-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Existing Top Card / Header */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Clinical Treatments &amp; OPD Service Catalog
            </h2>
            <p className="text-[11px] text-slate-500">
              Standardized consultation fees, procedure packages and clinical protocols synchronized with database
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(true)}
                className="flex items-center justify-center gap-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors shrink-0"
              >
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>Categories</span>
              </button>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={handleOpenAdd}
                className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Procedure</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Dynamic Filter Toolbar */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-card flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search procedures by name, department, or service code..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#087E80] focus:ring-1 focus:ring-[#087E80]"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Category Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Category:</span>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-[#087E80]"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'ALL' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="text-xs px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:bg-white focus:border-[#087E80]"
              >
                <option value="all">All Statuses ({services.length})</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <span className="text-[11px] text-slate-400 font-medium pl-1 hidden sm:inline">
              Showing {filteredServices.length} of {services.length}
            </span>
          </div>
        </div>

        {/* Services Grid */}
        {isLoading ? (
          <div className="p-12 text-center text-xs text-slate-400 flex items-center justify-center gap-2 bg-white rounded-xl border border-slate-200/80">
            <Loader2 className="w-4 h-4 animate-spin text-[#087E80]" />
            Loading clinical services from database...
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-xl border border-slate-200/80 space-y-2">
            <Stethoscope className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="font-semibold text-slate-600">No clinical services found</p>
            <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
              No services matched your current search or filter criteria. Try resetting filters or register a new procedure package.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredServices.map((service) => (
              <div
                key={service.id || service.name}
                onClick={() => handleOpenDetail(service)}
                className={`bg-white rounded-xl border p-4 shadow-card flex flex-col justify-between hover:border-slate-300 transition-all cursor-pointer group hover:shadow-md ${
                  service.is_archived
                    ? 'border-amber-200/80 bg-amber-50/10'
                    : service.is_active === false
                    ? 'border-slate-200/80 opacity-80'
                    : 'border-slate-200/80'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-8 h-8 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center text-[#087E80] group-hover:bg-[#087E80] group-hover:text-white transition-colors">
                      <Stethoscope className="w-4 h-4" />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">
                      {service.service_code || service.code || service.id}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 leading-snug group-hover:text-[#087E80] transition-colors">
                    {service.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                    {service.department || service.category}
                  </p>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed line-clamp-2">
                    {service.description ||
                      `${service.department || service.category} clinical procedure and consultation.`}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-slate-900 text-sm">₹{service.price}</span>
                    <span className="text-[10px] text-slate-400 block font-normal">
                      Est. {service.duration_minutes || 30} mins
                    </span>
                  </div>

                  {service.is_archived ? (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      Archived
                    </span>
                  ) : service.is_active !== false ? (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      Inactive
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modals */}
        <ServiceDetailModal
          isOpen={isDetailOpen}
          onClose={() => setIsDetailOpen(false)}
          service={selectedService}
          onEdit={(srv) => {
            handleOpenEdit(srv);
          }}
          onServiceUpdated={handleServiceUpdated}
          isSuperAdmin={isSuperAdmin}
        />

        <ServiceFormModal
          isOpen={isFormOpen}
          onClose={() => setIsFormOpen(false)}
          initialData={formInitialData}
          onSaved={handleServiceSaved}
          categories={categories}
          onCategoryAdded={handleCategoryAdded}
        />

        <CategoryManagerModal
          isOpen={isCategoryModalOpen}
          onClose={() => setIsCategoryModalOpen(false)}
          categories={categories}
          onCategoryAdded={handleCategoryAdded}
        />
      </div>
    </DashboardLayout>
  );
}
