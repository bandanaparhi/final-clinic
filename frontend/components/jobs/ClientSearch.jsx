'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, User, Phone, MapPin, X, Check } from 'lucide-react';
import { mockClients } from '@/data/mockClients';
import { getPatients } from '@/services/api';

export default function ClientSearch({ onSelectClient, selectedClientName = '' }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [clientsList, setClientsList] = useState(mockClients);
  const dropdownRef = useRef(null);

  useEffect(() => {
    getPatients().then((pts) => {
      if (Array.isArray(pts) && pts.length > 0) {
        setClientsList(pts);
      }
    }).catch(console.error);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredClients = clientsList.filter((c) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.mobile && c.mobile.includes(q)) ||
      (c.phone && c.phone.includes(q)) ||
      (c.address && c.address.toLowerCase().includes(q))
    );
  });

  const handleSelect = (client) => {
    setSearchTerm(client.name);
    setIsOpen(false);
    onSelectClient(client);
  };

  const handleClear = () => {
    setSearchTerm('');
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-xs font-medium text-slate-700 mb-1">
        Find existing client
      </label>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5 pointer-events-none" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Search by name or mobile number..."
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200/90 rounded-md text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#087E80] focus:border-[#087E80] focus:bg-white transition-all"
        />

        {searchTerm && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <p className="text-[10px] text-slate-400 mt-1 leading-tight">
        Pick a client to auto-fill, or type a new mobile &amp; name below.
      </p>

      {/* Auto-suggest dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white rounded-lg border border-slate-200 shadow-xl z-50 divide-y divide-slate-100 animate-in fade-in duration-100">
          <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50/70">
            Registered Clients ({filteredClients.length})
          </div>

          {filteredClients.length > 0 ? (
            filteredClients.map((client) => (
              <div
                key={client.id}
                onClick={() => handleSelect(client)}
                className="px-3 py-2 hover:bg-teal-50/50 cursor-pointer transition-colors group flex items-start justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs text-slate-900 group-hover:text-[#087E80]">
                      {client.name}
                    </span>
                    <span className="text-[10px] bg-slate-100 text-slate-600 px-1 py-0.2 rounded font-mono">
                      +91 {client.mobile}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate mt-0.5">
                    {client.address}
                  </p>
                </div>
                {selectedClientName === client.name && (
                  <Check className="w-3.5 h-3.5 text-[#087E80] shrink-0 mt-0.5" />
                )}
              </div>
            ))
          ) : (
            <div className="px-3 py-3 text-center text-[11px] text-slate-400">
              No matching client found. Type new client details below.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
