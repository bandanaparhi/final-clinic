'use client';

import React, { useState, useEffect } from 'react';
import { ChevronDown, Phone } from 'lucide-react';

export const COUNTRY_CODES = [
  { code: '+91', country: 'India', flag: '🇮🇳' },
  { code: '+1', country: 'USA / Canada', flag: '🇺🇸' },
  { code: '+44', country: 'United Kingdom', flag: '🇬🇧' },
  { code: '+971', country: 'UAE', flag: '🇦🇪' },
  { code: '+966', country: 'Saudi Arabia', flag: '🇸🇦' },
  { code: '+65', country: 'Singapore', flag: '🇸🇬' },
  { code: '+61', country: 'Australia', flag: '🇦🇺' },
  { code: '+974', country: 'Qatar', flag: '🇶🇦' },
  { code: '+968', country: 'Oman', flag: '🇴🇲' },
  { code: '+965', country: 'Kuwait', flag: '🇰🇼' },
  { code: '+973', country: 'Bahrain', flag: '🇧🇭' },
  { code: '+60', country: 'Malaysia', flag: '🇲🇾' },
  { code: '+49', country: 'Germany', flag: '🇩🇪' },
  { code: '+33', country: 'France', flag: '🇫🇷' },
  { code: '+81', country: 'Japan', flag: '🇯🇵' },
  { code: '+86', country: 'China', flag: '🇨🇳' },
  { code: '+7', country: 'Russia / Kazakhstan', flag: '🇷🇺' },
  { code: '+27', country: 'South Africa', flag: '🇿🇦' },
  { code: '+234', country: 'Nigeria', flag: '🇳🇬' },
  { code: '+55', country: 'Brazil', flag: '🇧🇷' },
  { code: '+977', country: 'Nepal', flag: '🇳🇵' },
  { code: '+880', country: 'Bangladesh', flag: '🇧🇩' },
  { code: '+94', country: 'Sri Lanka', flag: '🇱🇰' },
];

/**
 * Parses any incoming phone string into countryCode and local number.
 * e.g. "+91 9876543210" -> { code: "+91", number: "9876543210" }
 * e.g. "9876543210" -> { code: "+91", number: "9876543210" }
 */
export function parsePhone(rawPhone) {
  if (!rawPhone) return { countryCode: '+91', number: '' };
  const str = String(rawPhone).trim();

  // Check if starts with a known country code
  for (const item of COUNTRY_CODES) {
    if (str.startsWith(item.code)) {
      const rest = str.slice(item.code.length).replace(/[^0-9]/g, '');
      return { countryCode: item.code, number: rest };
    }
  }

  // Check generic +XXX
  if (str.startsWith('+')) {
    const parts = str.split(' ');
    if (parts.length > 1) {
      const code = parts[0];
      const rest = parts.slice(1).join('').replace(/[^0-9]/g, '');
      return { countryCode: code, number: rest };
    }
  }

  // Default to +91 and strip non-digits
  const digits = str.replace(/[^0-9]/g, '');
  // If user stored 91XXXXXXXXXX (12 digits), strip leading 91
  if (digits.length === 12 && digits.startsWith('91')) {
    return { countryCode: '+91', number: digits.slice(2) };
  }

  return { countryCode: '+91', number: digits.slice(0, 10) };
}

export default function CountryCodePhoneInput({
  value = '',
  onChange,
  error,
  placeholder = '98765 43210',
  id,
  className = '',
  disabled = false,
}) {
  const [countryCode, setCountryCode] = useState('+91');
  const [number, setNumber] = useState('');
  const [isCustomCode, setIsCustomCode] = useState(false);
  const [customCode, setCustomCode] = useState('+');

  // Synchronize incoming value
  useEffect(() => {
    const parsed = parsePhone(value);
    setCountryCode(parsed.countryCode);
    setNumber(parsed.number);

    const isKnown = COUNTRY_CODES.some((c) => c.code === parsed.countryCode);
    if (!isKnown && parsed.countryCode.startsWith('+')) {
      setIsCustomCode(true);
      setCustomCode(parsed.countryCode);
    } else {
      setIsCustomCode(false);
    }
  }, [value]);

  const triggerChange = (newCode, newNumber) => {
    const cleanNumber = newNumber.replace(/[^0-9]/g, '');
    const full = `${newCode} ${cleanNumber}`.trim();
    if (typeof onChange === 'function') {
      onChange(cleanNumber, {
        countryCode: newCode,
        number: cleanNumber,
        fullNumber: full,
      });
    }
  };

  const handleCountrySelect = (e) => {
    const val = e.target.value;
    if (val === 'custom') {
      setIsCustomCode(true);
      triggerChange(customCode, number);
    } else {
      setIsCustomCode(false);
      setCountryCode(val);
      triggerChange(val, number);
    }
  };

  const handleCustomCodeChange = (e) => {
    let val = e.target.value;
    if (!val.startsWith('+')) {
      val = '+' + val.replace(/[^0-9]/g, '');
    }
    setCustomCode(val);
    triggerChange(val, number);
  };

  const handleNumberChange = (e) => {
    const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
    setNumber(val);
    const activeCode = isCustomCode ? customCode : countryCode;
    triggerChange(activeCode, val);
  };

  const selectedCountry = COUNTRY_CODES.find((c) => c.code === countryCode);

  return (
    <div
      className={`flex items-center rounded-lg border bg-white transition-all overflow-hidden ${
        error
          ? 'border-rose-400 focus-within:ring-1 focus-within:ring-rose-400 focus-within:border-rose-400'
          : 'border-slate-200 focus-within:ring-1 focus-within:ring-[#087E80] focus-within:border-[#087E80]'
      } ${disabled ? 'bg-slate-50 cursor-not-allowed opacity-75' : ''} ${className}`}
    >
      {/* Country Code Selector */}
      <div className="relative border-r border-slate-200 bg-slate-50/80 hover:bg-slate-100 transition-colors shrink-0 flex items-center">
        {!isCustomCode ? (
          <div className="flex items-center px-2 py-1.5 gap-1 cursor-pointer">
            <span className="text-sm select-none" aria-hidden="true">
              {selectedCountry?.flag || '🌐'}
            </span>
            <select
              value={countryCode}
              onChange={handleCountrySelect}
              disabled={disabled}
              className="text-xs font-semibold text-slate-800 bg-transparent pr-4 focus:outline-none cursor-pointer appearance-none"
              title="Change country code (Default +91 India)"
            >
              {COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} ({c.country})
                </option>
              ))}
              <option value="custom">✏️ Other (+...)</option>
            </select>
            <ChevronDown className="w-3 h-3 text-slate-400 absolute right-1.5 pointer-events-none" />
          </div>
        ) : (
          <div className="flex items-center px-1.5 py-1 gap-1">
            <input
              type="text"
              value={customCode}
              onChange={handleCustomCodeChange}
              placeholder="+00"
              maxLength={6}
              className="w-14 text-xs font-semibold text-slate-800 bg-white px-1.5 py-0.5 rounded border border-slate-300 focus:outline-none"
              title="Custom country code"
            />
            <button
              type="button"
              onClick={() => {
                setIsCustomCode(false);
                setCountryCode('+91');
                triggerChange('+91', number);
              }}
              className="text-[10px] text-teal-700 font-bold hover:underline px-1"
              title="Reset to default +91"
            >
              +91
            </button>
          </div>
        )}
      </div>

      {/* National Mobile Number Input */}
      <div className="relative flex-1 min-w-0">
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          maxLength={10}
          value={number}
          onChange={handleNumberChange}
          placeholder={placeholder}
          disabled={disabled}
          className="w-full px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none font-mono tracking-wide"
        />
      </div>
    </div>
  );
}
