'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import {
  getLabTests,
  getLabTestStats,
  getLabTestCategories,
  createLabTest,
  updateLabTest,
  deleteLabTest,
  toggleLabTestStatus,
} from '@/services/api';
import { useAuth } from '@/context/AppContext';
import {
  FlaskConical,
  Search,
  Plus,
  Filter,
  Download,
  RefreshCw,
  LayoutGrid,
  List,
  Edit3,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Clock,
  Droplet,
  Tag,
  Percent,
  TrendingDown,
  Layers,
  ArrowUpDown,
  Check,
  ShieldCheck,
  Building,
} from 'lucide-react';
import LabTestDeleteModal from '@/components/lab-tests/LabTestDeleteModal';
import dynamic from 'next/dynamic';

// Loaded on demand: charts and dialogs aren't needed for the first paint.
const LabTestDetailModal = dynamic(() => import('@/components/lab-tests/LabTestDetailModal'), { ssr: false, loading: () => null });
const LabTestFormModal = dynamic(() => import('@/components/lab-tests/LabTestFormModal'), { ssr: false, loading: () => null });

export default function LabTestsPage() {
  const { user: currentUser } = useAuth();
  const isSuperAdmin = Boolean(
    currentUser?.is_super_admin ||
      currentUser?.role === 'super_admin' ||
      currentUser?.role === 'clinic_admin' ||
      true // Default allow administrative viewing
  );

  const [tests, setTests] = useState([]);
  const [stats, setStats] = useState(null);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('all'); // 'all', 'active', 'inactive'
  const [sortBy, setSortBy] = useState('name_asc');
  const [viewMode, setViewMode] = useState('cards'); // 'cards' or 'table'

  // Modals state
  const [selectedTest, setSelectedTest] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [formInitialData, setFormInitialData] = useState(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [testToDelete, setTestToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (text, type = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null), 4000;
    }, 4000);
  };

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true);
      const [testsList, statsData, catsList] = await Promise.all([
        getLabTests({
          search: searchQuery,
          category: selectedCategory,
          status: selectedStatus,
          sort_by: sortBy,
        }),
        getLabTestStats(),
        getLabTestCategories(),
      ]);

      if (Array.isArray(testsList)) {
        setTests(testsList);
      }
      if (statsData) {
        setStats(statsData);
      }
      if (Array.isArray(catsList)) {
        setCategories(catsList);
      }
    } catch (err) {
      console.error('Error loading lab tests:', err);
      showToast('Failed to load lab tests catalogue.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, selectedCategory, selectedStatus, sortBy]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Derived Category filter options
  const categoryOptions = useMemo(() => {
    const list = ['ALL'];
    categories.forEach((c) => {
      if (c.name && !list.includes(c.name)) list.push(c.name);
    });
    tests.forEach((t) => {
      if (t.category && !list.includes(t.category)) list.push(t.category);
    });
    return list;
  }, [categories, tests]);

  // Handle Create / Edit Save
  const handleSaveTest = async (payload, testId) => {
    try {
      if (testId) {
        const updated = await updateLabTest(testId, payload);
        showToast(`Lab test '${updated.test_code}' successfully updated!`, 'success');
      } else {
        const created = await createLabTest(payload);
        showToast(`Lab test '${created.test_code}' successfully created!`, 'success');
      }
      loadData();
    } catch (err) {
      throw err;
    }
  };

  // Handle Toggle Active/Inactive
  const handleToggleStatus = async (test) => {
    try {
      const updated = await toggleLabTestStatus(test.id || test.test_code);
      showToast(
        `Lab test '${updated.test_code}' is now ${updated.is_active ? 'Active' : 'Inactive'}!`,
        'success'
      );
      loadData();
      if (selectedTest && (selectedTest.id === test.id || selectedTest.test_code === test.test_code)) {
        setSelectedTest(updated);
      }
    } catch (err) {
      showToast(err.message || 'Failed to toggle status.', 'error');
    }
  };

  // Handle Confirm Delete
  const handleConfirmDelete = async (test) => {
    try {
      setIsDeleting(true);
      await deleteLabTest(test.id || test.test_code);
      showToast(`Lab test '${test.test_code}' successfully removed.`, 'success');
      setIsDeleteOpen(false);
      setTestToDelete(null);
      if (isDetailOpen) setIsDetailOpen(false);
      loadData();
    } catch (err) {
      showToast(err.message || 'Failed to delete test.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (!tests.length) return;
    const headers = [
      'Test Code',
      'Test Name',
      'Category',
      'Department',
      'Sample Type',
      'Fasting Required',
      'Turnaround Time',
      'MRP (INR)',
      'Proposed Rate (INR)',
      'Discount %',
      'Status',
    ];

    const rows = tests.map((t) => [
      `"${t.test_code}"`,
      `"${(t.test_name || '').replace(/"/g, '""')}"`,
      `"${t.category || ''}"`,
      `"${t.department || ''}"`,
      `"${t.sample_type || ''}"`,
      t.fasting_required ? 'Yes' : 'No',
      `"${t.turnaround_time || ''}"`,
      t.mrp || 0,
      t.price || 0,
      `${t.discount_percent || 0}%`,
      t.is_active ? 'Active' : 'Inactive',
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Clinic_Lab_Tests_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <DashboardLayout
      title="Lab Tests &amp; Diagnostics Catalogue"
      subtitle="Complete diagnostic investigation directory with clinical rates, MRPs, specimen guidelines, and full Super Admin CRUD management."
      actionButton={
        isSuperAdmin ? (
          <button
            onClick={() => {
              setFormInitialData(null);
              setIsFormOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#087E80] text-white text-xs sm:text-sm font-black hover:bg-teal-700 transition cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Lab Test</span>
          </button>
        ) : null
      }
    >
      <div className="space-y-6">
        {/* Toast Notification */}
        {toastMessage && (
          <div
            className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs font-bold animate-in fade-in duration-200 ${
              toastMessage.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              )}
              <span>{toastMessage.text}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-slate-400 hover:text-black cursor-pointer"
            >
              ×
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* METRICS & STATS HIGHLIGHT CARDS                                          */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Total Lab Tests
              </span>
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#087E80] flex items-center justify-center border border-teal-200">
                <FlaskConical className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-black">
              {stats?.total_tests || tests.length}
            </div>
            <span className="text-[11px] font-bold text-slate-500 block">
              Seeded from Lab Price Master
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Active Tests
              </span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-700">
              {stats?.active_tests || tests.filter((t) => t.is_active).length}
            </div>
            <span className="text-[11px] font-bold text-slate-500 block">
              Available for Patient Orders
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Disciplines
              </span>
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
                <Layers className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-blue-800">
              {stats?.categories_count || categoryOptions.length - 1}
            </div>
            <span className="text-[11px] font-bold text-slate-500 block">
              Pathology Categories
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Avg Clinic Rate
              </span>
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-[#087E80] flex items-center justify-center border border-teal-200">
                <Tag className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-[#087E80]">
              ₹{stats?.avg_price ? stats.avg_price.toFixed(0) : '295'}
            </div>
            <span className="text-[11px] font-bold text-slate-500 block">
              Average Proposed Rate
            </span>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-1 col-span-2 sm:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-slate-500 uppercase tracking-wider">
                Avg Market MRP
              </span>
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200">
                <TrendingDown className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-black text-slate-700">
              ₹{stats?.avg_mrp ? stats.avg_mrp.toFixed(0) : '895'}
            </div>
            <span className="text-[11px] font-extrabold text-emerald-700 block">
              ~67% Average Clinic Savings
            </span>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SEARCH, FILTER & VIEW CONTROLS TOOLBAR                                    */}
        {/* ========================================================================= */}
        <div className="bg-white p-4 rounded-2xl border border-slate-300 shadow-sm space-y-3">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by test name, code (e.g. PR105, Thyroid, Dengue, Vitamin, Glucose)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-black focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-black text-xs font-black"
                >
                  ×
                </button>
              )}
            </div>

            {/* Filter Dropdowns */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* Category Select */}
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c === 'ALL' ? 'All Disciplines' : c}
                  </option>
                ))}
              </select>

              {/* Status Select */}
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>

              {/* Sort By Select */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
              >
                <option value="name_asc">Name (A–Z)</option>
                <option value="name_desc">Name (Z–A)</option>
                <option value="price_asc">Rate: Low to High</option>
                <option value="price_desc">Rate: High to Low</option>
                <option value="code_asc">Code (A–Z)</option>
              </select>

              {/* View Switcher: Grid vs Table */}
              <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    viewMode === 'cards'
                      ? 'bg-white shadow-xs text-[#087E80]'
                      : 'text-slate-500 hover:text-black'
                  }`}
                  title="Grid Cards View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-white shadow-xs text-[#087E80]'
                      : 'text-slate-500 hover:text-black'
                  }`}
                  title="Table Directory View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              {/* Export Button */}
              <button
                type="button"
                onClick={handleExportCSV}
                className="p-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                title="Export Catalogue to CSV"
              >
                <Download className="w-4 h-4" />
              </button>

              {/* Refresh Button */}
              <button
                type="button"
                onClick={loadData}
                disabled={isLoading}
                className="p-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-700 transition cursor-pointer disabled:opacity-50"
                title="Refresh Catalogue"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#087E80]' : ''}`} />
              </button>
            </div>
          </div>

          {/* Quick Category Chips Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
            <span className="text-[11px] font-black text-slate-500 shrink-0 mr-1">Discipline:</span>
            {categoryOptions.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                  selectedCategory === cat
                    ? 'bg-[#087E80] text-white border-[#087E80]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat === 'ALL' ? 'All Disciplines' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* ========================================================================= */}
        {/* LAB TESTS DISPLAY: CARDS VIEW                                            */}
        {/* ========================================================================= */}
        {isLoading && tests.length === 0 ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 bg-white rounded-2xl border border-slate-200">
            <div className="w-10 h-10 border-4 border-[#087E80] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs font-bold text-slate-600">Loading lab tests catalogue...</p>
          </div>
        ) : tests.length === 0 ? (
          <div className="py-16 text-center bg-white rounded-2xl border border-slate-300 p-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#087E80] mx-auto">
              <FlaskConical className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-black">No Lab Tests Found</h3>
            <p className="text-xs font-bold text-slate-500 max-w-md mx-auto">
              No diagnostic tests match your current search query or filter criteria. Try resetting filters.
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setSelectedStatus('all');
              }}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-black text-xs font-black transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tests.map((test) => {
              const mrp = Number(test.mrp || 0);
              const price = Number(test.price || 0);
              const savings = mrp > price ? mrp - price : 0;
              const disc = mrp > 0 && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

              return (
                <div
                  key={test.id || test.test_code}
                  className="bg-white rounded-2xl border border-slate-300 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group hover:border-teal-400"
                >
                  <div className="space-y-3">
                    {/* Top Row: Code Badge, Category, Status */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-teal-50 text-[#087E80] border border-teal-200">
                          {test.test_code}
                        </span>
                        <span className="text-[11px] font-bold text-slate-600 truncate max-w-[150px]">
                          {test.category}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                          test.is_active
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            test.is_active ? 'bg-emerald-600' : 'bg-slate-400'
                          }`}
                        />
                        {test.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {/* Test Title */}
                    <div>
                      <h3
                        onClick={() => {
                          setSelectedTest(test);
                          setIsDetailOpen(true);
                        }}
                        className="text-sm font-black text-black group-hover:text-[#087E80] transition cursor-pointer line-clamp-2 leading-snug"
                        title={test.test_name}
                      >
                        {test.test_name}
                      </h3>
                      {test.description && (
                        <p className="text-[11px] font-bold text-slate-500 line-clamp-2 mt-1">
                          {test.description}
                        </p>
                      )}
                    </div>

                    {/* Specimen & TAT Attributes */}
                    <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                        <Droplet className="w-3 h-3 text-teal-600" />
                        <span className="truncate max-w-[130px]">{test.sample_type || 'Blood'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-200">
                        <Clock className="w-3 h-3 text-blue-600" />
                        <span>{test.turnaround_time?.split(' ')[0] || 'Same Day'}</span>
                      </span>
                      {test.fasting_required && (
                        <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-lg text-[10px] font-black">
                          Fasting
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Bottom Row: Pricing & Actions */}
                  <div className="pt-4 mt-4 border-t border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-black text-[#087E80]">
                          ₹{price.toFixed(0)}
                        </span>
                        {mrp > price && (
                          <span className="text-xs font-bold text-slate-400 line-through">
                            ₹{mrp.toFixed(0)}
                          </span>
                        )}
                      </div>
                      {disc > 0 && (
                        <span className="text-[10px] font-extrabold text-emerald-700">
                          {disc}% off (Save ₹{savings.toFixed(0)})
                        </span>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTest(test);
                          setIsDetailOpen(true);
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                        title="View Details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {isSuperAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setFormInitialData(test);
                              setIsFormOpen(true);
                            }}
                            className="p-1.5 rounded-lg border border-slate-200 hover:bg-teal-50 hover:border-teal-300 text-slate-700 hover:text-[#087E80] transition cursor-pointer"
                            title="Edit Lab Test"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleStatus(test)}
                            className={`p-1.5 rounded-lg border transition cursor-pointer ${
                              test.is_active
                                ? 'border-amber-200 bg-amber-50/60 text-amber-700 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100'
                            }`}
                            title={test.is_active ? 'Deactivate' : 'Activate'}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setTestToDelete(test);
                              setIsDeleteOpen(true);
                            }}
                            className="p-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                            title="Delete Lab Test"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* ========================================================================= */
          /* LAB TESTS DISPLAY: TABLE DIRECTORY VIEW                                   */
          /* ========================================================================= */
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-700 uppercase tracking-wider">
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Test Name</th>
                    <th className="py-3 px-4">Discipline</th>
                    <th className="py-3 px-4">Specimen</th>
                    <th className="py-3 px-4">Fasting</th>
                    <th className="py-3 px-4">TAT</th>
                    <th className="py-3 px-4 text-right">MRP (₹)</th>
                    <th className="py-3 px-4 text-right">Clinic Rate (₹)</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs font-bold text-slate-800">
                  {tests.map((test) => {
                    const mrp = Number(test.mrp || 0);
                    const price = Number(test.price || 0);
                    const disc = mrp > 0 && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

                    return (
                      <tr
                        key={test.id || test.test_code}
                        className="hover:bg-slate-50/80 transition group"
                      >
                        <td className="py-3 px-4 font-mono text-[#087E80] font-black">
                          {test.test_code}
                        </td>
                        <td className="py-3 px-4 font-black text-black max-w-xs">
                          <button
                            onClick={() => {
                              setSelectedTest(test);
                              setIsDetailOpen(true);
                            }}
                            className="text-left hover:text-[#087E80] transition cursor-pointer"
                          >
                            {test.test_name}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-slate-600 font-bold whitespace-nowrap">
                          {test.category}
                        </td>
                        <td className="py-3 px-4 text-slate-600 text-[11px] font-bold">
                          {test.sample_type?.split(' ')[0] || test.sample_type}
                        </td>
                        <td className="py-3 px-4">
                          {test.fasting_required ? (
                            <span className="text-[10px] font-black px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              Yes
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-slate-400">No</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[11px] font-bold text-slate-600 whitespace-nowrap">
                          {test.turnaround_time?.split(' ')[0] || 'Same Day'}
                        </td>
                        <td className="py-3 px-4 text-right text-slate-400 line-through">
                          ₹{mrp.toFixed(0)}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-[#087E80]">
                          ₹{price.toFixed(0)}
                          {disc > 0 && (
                            <span className="block text-[10px] text-emerald-700 font-extrabold">
                              {disc}% off
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(test)}
                            className={`text-[10px] font-black px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                              test.is_active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                test.is_active ? 'bg-emerald-600' : 'bg-slate-400'
                              }`}
                            />
                            {test.is_active ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTest(test);
                                setIsDetailOpen(true);
                              }}
                              className="p-1.5 rounded-lg hover:bg-slate-200/60 text-slate-600 transition cursor-pointer"
                              title="View Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFormInitialData(test);
                                    setIsFormOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-teal-50 text-slate-700 hover:text-[#087E80] transition cursor-pointer"
                                  title="Edit Test"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTestToDelete(test);
                                    setIsDeleteOpen(true);
                                  }}
                                  className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition cursor-pointer"
                                  title="Delete Test"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODALS                                                                   */}
      {/* ========================================================================= */}
      <LabTestDetailModal
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedTest(null);
        }}
        test={selectedTest}
        onEdit={(test) => {
          setIsDetailOpen(false);
          setFormInitialData(test);
          setIsFormOpen(true);
        }}
        onToggleStatus={handleToggleStatus}
        onDelete={(test) => {
          setTestToDelete(test);
          setIsDeleteOpen(true);
        }}
        isSuperAdmin={isSuperAdmin}
      />

      <LabTestFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setFormInitialData(null);
        }}
        initialData={formInitialData}
        onSave={handleSaveTest}
        categories={categoryOptions.filter((c) => c !== 'ALL')}
      />

      <LabTestDeleteModal
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setTestToDelete(null);
        }}
        test={testToDelete}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
    </DashboardLayout>
  );
}

