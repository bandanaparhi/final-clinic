'use client';

import React from 'react';
import { Search, Download, X } from 'lucide-react';
import { manufacturersList } from '@/data/mockMedicines';

export default function InventoryToolbar({
  searchTerm = '',
  setSearchTerm,
  selectedCategory = 'All Categories',
  setSelectedCategory,
  selectedStatus = 'All Status',
  setSelectedStatus,
  selectedManufacturer = 'All Manufacturers',
  setSelectedManufacturer,
  onResetFilters,
  onExport,
}) {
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
    searchTerm.trim() !== '' ||
    selectedCategory !== 'All Categories' ||
    selectedStatus !== 'All Status' ||
    selectedManufacturer !== 'All Manufacturers';

  return (
    <div className="bg-white p-3 rounded-xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-2.5">
      {/* Left Filters Group */}
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        {/* Search input with icon */}
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search medicine name, brand, SKU or manufacturer..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 hover:bg-slate-50/80 focus:bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Category Dropdown */}
        <div className="w-36">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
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
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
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
            value={selectedManufacturer}
            onChange={(e) => setSelectedManufacturer(e.target.value)}
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80]"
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
            onClick={onResetFilters}
            className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Right: Export Button matching screenshot */}
      <button
        onClick={onExport}
        className="flex items-center justify-center gap-1.5 bg-[#087E80] hover:bg-[#06696B] active:bg-[#055657] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-xs transition-colors w-full sm:w-auto shrink-0"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Export</span>
      </button>
    </div>
  );
}
