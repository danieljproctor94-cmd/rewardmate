import { useState } from 'react';
import { Globe, Plus, X } from 'lucide-react';

export interface CountryOption {
  code: string;
  flag: string;
  name: string;
}

export const POPULAR_TARGET_COUNTRIES: CountryOption[] = [
  { code: 'AU', flag: '🇦🇺', name: 'Australia' },
  { code: 'NZ', flag: '🇳🇿', name: 'New Zealand' },
  { code: 'US', flag: '🇺🇸', name: 'United States' },
  { code: 'GB', flag: '🇬🇧', name: 'United Kingdom' },
  { code: 'CA', flag: '🇨🇦', name: 'Canada' },
  { code: 'SG', flag: '🇸🇬', name: 'Singapore' },
  { code: 'IE', flag: '🇮🇪', name: 'Ireland' },
  { code: 'DE', flag: '🇩🇪', name: 'Germany' },
  { code: 'FR', flag: '🇫🇷', name: 'France' },
  { code: 'GLOBAL', flag: '🌍', name: 'Global' },
];

export const EXTRA_TARGET_COUNTRIES: CountryOption[] = [
  { code: 'NL', flag: '🇳🇱', name: 'Netherlands' },
  { code: 'JP', flag: '🇯🇵', name: 'Japan' },
  { code: 'HK', flag: '🇭🇰', name: 'Hong Kong' },
  { code: 'MY', flag: '🇲🇾', name: 'Malaysia' },
  { code: 'ID', flag: '🇮🇩', name: 'Indonesia' },
  { code: 'PH', flag: '🇵🇭', name: 'Philippines' },
  { code: 'IN', flag: '🇮🇳', name: 'India' },
  { code: 'AE', flag: '🇦🇪', name: 'UAE' },
  { code: 'ZA', flag: '🇿🇦', name: 'South Africa' },
  { code: 'ES', flag: '🇪🇸', name: 'Spain' },
  { code: 'IT', flag: '🇮🇹', name: 'Italy' },
  { code: 'SE', flag: '🇸🇪', name: 'Sweden' },
  { code: 'NO', flag: '🇳🇴', name: 'Norway' },
  { code: 'DK', flag: '🇩🇰', name: 'Denmark' },
  { code: 'CH', flag: '🇨🇭', name: 'Switzerland' },
  { code: 'BR', flag: '🇧🇷', name: 'Brazil' },
  { code: 'MX', flag: '🇲🇽', name: 'Mexico' },
  { code: 'KR', flag: '🇰🇷', name: 'South Korea' },
];

const ALL_COUNTRIES_MAP = new Map<string, CountryOption>(
  [...POPULAR_TARGET_COUNTRIES, ...EXTRA_TARGET_COUNTRIES].map((c) => [c.code.toUpperCase(), c])
);

export function normalizeCountryCode(raw: string): string {
  const clean = raw.trim().toUpperCase();
  if (clean === 'UK') return 'GB';
  if (clean === 'USA') return 'US';
  if (clean === 'AUS' || clean === 'AUSTRALIA') return 'AU';
  if (clean === 'NEW ZEALAND') return 'NZ';
  if (clean === 'WORLDWIDE' || clean === 'ALL') return 'GLOBAL';
  return clean;
}

export function parseTargetCountries(raw?: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(',')) {
    const code = normalizeCountryCode(part);
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

export function getCountryMeta(code: string): CountryOption {
  const norm = normalizeCountryCode(code);
  const found = ALL_COUNTRIES_MAP.get(norm);
  if (found) return found;
  return { code: norm, flag: '🌐', name: norm };
}

interface TargetAudienceSelectorProps {
  value: string[];
  onChange: (next: string[]) => void;
  label?: string;
  helperText?: string;
}

export function TargetAudienceSelector({
  value,
  onChange,
  label = 'Target Audience (Countries)',
  helperText = 'Select one or more target markets where this brand accepts affiliate traffic.',
}: TargetAudienceSelectorProps) {
  const [extraSelect, setExtraSelect] = useState('');
  const [customInput, setCustomInput] = useState('');

  const selected = Array.from(new Set(value.map(normalizeCountryCode).filter(Boolean)));

  const toggleCountry = (code: string) => {
    const norm = normalizeCountryCode(code);
    if (selected.includes(norm)) {
      onChange(selected.filter((c) => c !== norm));
    } else {
      onChange([...selected, norm]);
    }
  };

  const addCountry = (raw: string) => {
    const norm = normalizeCountryCode(raw);
    if (!norm) return;
    if (!selected.includes(norm)) {
      onChange([...selected, norm]);
    }
  };

  const availableExtra = EXTRA_TARGET_COUNTRIES.filter((c) => !selected.includes(c.code));

  return (
    <div className="space-y-2.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Globe className="h-3 w-3 text-[#0052FF]" />
          <span>{label}</span>
        </label>
        <span className="text-[10px] font-bold text-slate-400">
          {selected.length === 0 ? 'None selected' : `${selected.length} selected`}
        </span>
      </div>
      {helperText && <p className="text-[11px] text-slate-500 -mt-1">{helperText}</p>}

      {/* Selected pills */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2.5 rounded-xl bg-[#0052FF]/[0.04] border border-[#0052FF]/15">
          {selected.map((code) => {
            const meta = getCountryMeta(code);
            return (
              <span
                key={code}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#0052FF]/30 text-[11px] font-bold text-[#0052FF] shadow-2xs"
              >
                <span>{meta.flag}</span>
                <span>{meta.name}</span>
                <button
                  type="button"
                  onClick={() => toggleCountry(code)}
                  className="ml-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  title={`Remove ${meta.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Quick toggle grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {POPULAR_TARGET_COUNTRIES.map((c) => {
          const isChecked = selected.includes(c.code);
          return (
            <button
              key={c.code}
              type="button"
              onClick={() => toggleCountry(c.code)}
              className={`flex items-center justify-center gap-1 py-2 px-2 rounded-xl border text-[10px] font-bold transition-all cursor-pointer truncate ${
                isChecked
                  ? 'bg-[#0052FF] border-[#0052FF] text-white shadow-xs'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{c.flag}</span>
              <span className="truncate">{c.name}</span>
            </button>
          );
        })}
      </div>

      {/* Add more / custom country row */}
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={extraSelect}
          onChange={(e) => {
            if (e.target.value) {
              addCountry(e.target.value);
              setExtraSelect('');
            }
          }}
          className="flex-1 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#0052FF] cursor-pointer"
        >
          <option value="">+ Add another country...</option>
          {availableExtra.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.name} ({c.code})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={customInput}
            onChange={(e) => setCustomInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (customInput.trim()) {
                  addCountry(customInput);
                  setCustomInput('');
                }
              }
            }}
            placeholder="Or custom (e.g. EU, APAC)"
            className="w-40 h-9 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0052FF] focus:bg-white"
          />
          <button
            type="button"
            onClick={() => {
              if (customInput.trim()) {
                addCountry(customInput);
                setCustomInput('');
              }
            }}
            className="h-9 px-3 rounded-xl bg-slate-100 hover:bg-[#0052FF] text-slate-700 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Plus className="h-3.5 w-3.5" /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
