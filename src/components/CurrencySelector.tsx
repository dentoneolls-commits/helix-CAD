import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, Search } from 'lucide-react';
import { CurrencyInfo } from '../utils/currency';

interface CurrencySelectorProps {
  selectedCurrency: string;
  onChangeCurrency: (code: string) => void;
  currencies: CurrencyInfo[];
  rates: Record<string, number>;
  rateSource?: 'fallback' | 'live';
  variant?: 'header' | 'modal';
}

export const CurrencySelector: React.FC<CurrencySelectorProps> = ({
  selectedCurrency,
  onChangeCurrency,
  currencies,
  rates,
  rateSource = 'fallback',
  variant = 'header',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const currentInfo = useMemo(
    () => currencies.find((c) => c.code === selectedCurrency) ?? currencies[0],
    [currencies, selectedCurrency]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [currencies, query]);

  const isCompact = variant === 'header';

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Global Currency Converter (${currentInfo.code} · ${rateSource === 'live' ? 'Live er-api.com' : 'Offline fallback'})`}
        className={
          isCompact
            ? 'flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300 whitespace-nowrap shrink-0'
            : 'flex w-full items-center justify-between rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-left text-xs text-zinc-100 transition-colors hover:border-zinc-600 focus:border-cyan-500 focus:outline-none'
        }
      >
        {isCompact ? (
          <>
            <Globe className="h-3 w-3 text-cyan-400 shrink-0" />
            <span className="font-mono font-semibold text-cyan-300">{currentInfo.code}</span>
            <ChevronDown className="h-3 w-3 text-zinc-400 shrink-0" />
          </>
        ) : (
          <>
            <span className="truncate">
              <span className="font-mono font-semibold text-cyan-400">
                {currentInfo.code}
              </span>{' '}
              <span className="text-zinc-400">— {currentInfo.name}</span>
            </span>
            <ChevronDown className="ml-2 h-3.5 w-3.5 shrink-0 text-zinc-400" />
          </>
        )}
      </button>

      {open && (
        <div
          className={`absolute ${
            isCompact ? 'right-0 w-72' : 'left-0 w-full'
          } top-full z-50 mt-1 rounded-md border border-zinc-700 bg-[#1f1f24] shadow-2xl`}
        >
          <div className="flex items-center border-b border-zinc-800 px-2.5 py-2">
            <Search className="mr-2 h-3.5 w-3.5 text-zinc-500 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country or currency (KES, USD, EUR...)"
              autoFocus
              className="w-full bg-transparent text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-b border-zinc-800/70 bg-zinc-900/50 px-3 py-1 text-[10px] text-zinc-400">
            <span>{currencies.length} World Currencies</span>
            <span className={rateSource === 'live' ? 'text-emerald-400' : 'text-zinc-400'}>
              {rateSource === 'live' ? 'Live FX · er-api.com' : 'Offline Reference FX'}
            </span>
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <div className="px-3 py-2 text-xs text-zinc-500">
                No matching country or currency
              </div>
            ) : (
              filtered.map((c) => {
                const active = c.code === selectedCurrency;
                const rate = rates[c.code] ?? c.fallbackRate;
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      onChangeCurrency(c.code);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                      active
                        ? 'bg-cyan-500/15 text-cyan-300'
                        : 'text-zinc-300 hover:bg-zinc-800'
                    }`}
                  >
                    <span className="truncate">
                      <span className="font-mono font-semibold">{c.code}</span>{' '}
                      <span className="text-zinc-400">— {c.name}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[10px] text-zinc-500">
                        {rate >= 100 ? rate.toFixed(0) : rate.toFixed(2)}
                      </span>
                      {active && <Check className="h-3.5 w-3.5 text-cyan-400" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
