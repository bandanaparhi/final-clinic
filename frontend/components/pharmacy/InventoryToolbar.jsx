'use client';

import React from 'react';
import { Search, Download, X } from 'lucide-react';

export default function InventoryToolbar({
  searchTerm = '',
  setSearchTerm,
  searchQuery,
  onSearchChange,
  selectedCategory = 'All Categories',
  setSelectedCategory,
  categoryFilter,
  onCategoryChange,
  selectedStatus = 'All Status',
  setSelectedStatus,
  statusFilter,
  onStatusChange,
  selectedManufacturer = 'All Manufacturers',
  setSelectedManufacturer,
  manufacturerFilter,
  onManufacturerChange,
  onResetFilters,
  onClearFilters,
  onExport,
  resultCount,
  manufacturers = [],
}) {
  // Manufacturers present in the real inventory (passed in by the page).
  const manufacturersList = ['All Manufacturers', ...manufacturers];
  const currentSearch = searchQuery !== undefined ? searchQuery : searchTerm;
  const handleSearch = onSearchChange || setSearchTerm || (() => {});

  const currentCategory = categoryFilter !== undefined ? categoryFilter : selectedCategory;
  const handleCategory = onCategoryChange || setSelectedCategory || (() => {});

  const currentStatus = statusFilter !== undefined ? statusFilter : selectedStatus;
  const handleStatus = onStatusChange || setSelectedStatus || (() => {});

  const currentManufacturer = manufacturerFilter !== undefined ? manufacturerFilter : selectedManufacturer;
  const handleManufacturer = onManufacturerChange || setSelectedManufacturer || (() => {});

  const handleClear = onClearFilters || onResetFilters || (() => {});

  const categories = [
    'All Categories',
    'Analgesic',
    'Antibiotic',
    'Antihistamine',
    'Gastrointestinal',
    'Respiratory',
    'Cardiovascular',
    'Anti-diabetic',
  ];

  const statuses = [
    'All Status',
    'In Stock',
    'Low Stock',
    'Out of Stock',
    'Expiring Soon',
    'Expired',
  ];

  const hasActiveFilters =
    (currentSearch || '').trim() !== '' ||
    (currentCategory !== 'All Categories' && currentCategory !== 'ALL') ||
    (currentStatus !== 'All Status' && currentStatus !== 'ALL') ||
    (currentManufacturer !== 'All Manufacturers' && currentManufacturer !== 'ALL');

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
      {/* Left Filters Group */}
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        {/* Search input with icon */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={currentSearch}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search medicine name, brand, SKU or manufacturer..."
            className="w-full pl-8 pr-8 py-1.5 text-xs bg-slate-50 hover:bg-slate-50/80 focus:bg-white border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] transition-all font-medium"
          />
          {currentSearch && (
            <button
              type="button"
              onClick={() => handleSearch('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category Dropdown */}
        <div className="w-36">
          <select
            value={currentCategory === 'ALL' ? 'All Categories' : currentCategory}
            onChange={(e) => handleCategory(e.target.value === 'All Categories' ? 'ALL' : e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] cursor-pointer"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {/* Status Dropdown */}
        <div className="w-32">
          <select
            value={currentStatus === 'ALL' ? 'All Status' : currentStatus}
            onChange={(e) => handleStatus(e.target.value === 'All Status' ? 'ALL' : e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] cursor-pointer"
          >
            {statuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Manufacturer Dropdown */}
        <div className="w-40">
          <select
            value={currentManufacturer === 'ALL' ? 'All Manufacturers' : currentManufacturer}
            onChange={(e) => handleManufacturer(e.target.value === 'All Manufacturers' ? 'ALL' : e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-[#087E80]/20 focus:border-[#087E80] cursor-pointer"
          >
            {manufacturersList.map((mfg) => (
              <option key={mfg} value={mfg}>
                {mfg}
              </option>
            ))}
          </select>
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClear}
            className="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-950 border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* Right: Export Button and Count */}
      <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
        {resultCount !== undefined && (
          <span className="text-[11px] font-bold text-slate-500 hidden md:inline">
            {resultCount} item{resultCount === 1 ? '' : 's'}
          </span>
        )}
        <button
          type="button"
          onClick={onExport}
          className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-bold shadow-xs transition-colors w-full sm:w-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Export CSV</span>
        </button>
      </div>
    </div>
  );
}
