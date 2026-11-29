import { useCallback, useEffect, useMemo, useState } from 'react';

export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  fallbackRate: number;
  decimals: number;
}

const STORAGE_CURRENCY_KEY = 'helixcad_selected_currency_v1';
const STORAGE_FX_CACHE_KEY = 'helixcad_fx_rates_v1';

export const CORE_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', name: 'United States — US Dollar', symbol: '$', fallbackRate: 1.0, decimals: 2 },
  { code: 'KES', name: 'Kenya — Kenyan Shilling', symbol: 'KSh', fallbackRate: 129.0, decimals: 2 },
  { code: 'EUR', name: 'Eurozone — Euro', symbol: '€', fallbackRate: 0.92, decimals: 2 },
  { code: 'GBP', name: 'United Kingdom — British Pound', symbol: '£', fallbackRate: 0.79, decimals: 2 },
  { code: 'NGN', name: 'Nigeria — Nigerian Naira', symbol: '₦', fallbackRate: 1620.0, decimals: 2 },
  { code: 'ZAR', name: 'South Africa — South African Rand', symbol: 'R', fallbackRate: 18.15, decimals: 2 },
  { code: 'UGX', name: 'Uganda — Ugandan Shilling', symbol: 'USh', fallbackRate: 3710.0, decimals: 0 },
  { code: 'TZS', name: 'Tanzania — Tanzanian Shilling', symbol: 'TSh', fallbackRate: 2650.0, decimals: 0 },
  { code: 'INR', name: 'India — Indian Rupee', symbol: '₹', fallbackRate: 84.5, decimals: 2 },
  { code: 'CAD', name: 'Canada — Canadian Dollar', symbol: 'C$', fallbackRate: 1.4, decimals: 2 },
  { code: 'AUD', name: 'Australia — Australian Dollar', symbol: 'A$', fallbackRate: 1.54, decimals: 2 },
  { code: 'AED', name: 'UAE — Emirati Dirham', symbol: 'AED', fallbackRate: 3.67, decimals: 2 },
  { code: 'RWF', name: 'Rwanda — Rwandan Franc', symbol: 'FRw', fallbackRate: 1365.0, decimals: 0 },
  { code: 'GHS', name: 'Ghana — Ghanaian Cedi', symbol: '₵', fallbackRate: 15.8, decimals: 2 },
  { code: 'ETB', name: 'Ethiopia — Ethiopian Birr', symbol: 'Br', fallbackRate: 125.0, decimals: 2 },
  { code: 'EGP', name: 'Egypt — Egyptian Pound', symbol: 'E£', fallbackRate: 49.5, decimals: 2 },
  { code: 'MAD', name: 'Morocco — Moroccan Dirham', symbol: 'DH', fallbackRate: 9.9, decimals: 2 },
  { code: 'SAR', name: 'Saudi Arabia — Saudi Riyal', symbol: 'SAR', fallbackRate: 3.75, decimals: 2 },
  { code: 'QAR', name: 'Qatar — Qatari Riyal', symbol: 'QR', fallbackRate: 3.64, decimals: 2 },
  { code: 'CNY', name: 'China — Chinese Yuan', symbol: '¥', fallbackRate: 7.24, decimals: 2 },
  { code: 'JPY', name: 'Japan — Japanese Yen', symbol: '¥', fallbackRate: 154.0, decimals: 0 },
  { code: 'KRW', name: 'South Korea — South Korean Won', symbol: '₩', fallbackRate: 1395.0, decimals: 0 },
  { code: 'SGD', name: 'Singapore — Singapore Dollar', symbol: 'S$', fallbackRate: 1.34, decimals: 2 },
  { code: 'CHF', name: 'Switzerland — Swiss Franc', symbol: 'CHF', fallbackRate: 0.88, decimals: 2 },
  { code: 'SEK', name: 'Sweden — Swedish Krona', symbol: 'kr', fallbackRate: 10.9, decimals: 2 },
  { code: 'NOK', name: 'Norway — Norwegian Krone', symbol: 'kr', fallbackRate: 11.0, decimals: 2 },
  { code: 'DKK', name: 'Denmark — Danish Krone', symbol: 'kr', fallbackRate: 6.87, decimals: 2 },
  { code: 'PLN', name: 'Poland — Polish Zloty', symbol: 'zł', fallbackRate: 4.1, decimals: 2 },
  { code: 'TRY', name: 'Turkey — Turkish Lira', symbol: '₺', fallbackRate: 34.5, decimals: 2 },
  { code: 'BRL', name: 'Brazil — Brazilian Real', symbol: 'R$', fallbackRate: 5.8, decimals: 2 },
  { code: 'MXN', name: 'Mexico — Mexican Peso', symbol: 'MX$', fallbackRate: 20.3, decimals: 2 },
  { code: 'ARS', name: 'Argentina — Argentine Peso', symbol: 'AR$', fallbackRate: 1005.0, decimals: 2 },
  { code: 'CLP', name: 'Chile — Chilean Peso', symbol: 'CL$', fallbackRate: 975.0, decimals: 0 },
  { code: 'COP', name: 'Colombia — Colombian Peso', symbol: 'CO$', fallbackRate: 4380.0, decimals: 0 },
  { code: 'MYR', name: 'Malaysia — Malaysian Ringgit', symbol: 'RM', fallbackRate: 4.45, decimals: 2 },
  { code: 'IDR', name: 'Indonesia — Indonesian Rupiah', symbol: 'Rp', fallbackRate: 15850.0, decimals: 0 },
  { code: 'PHP', name: 'Philippines — Philippine Peso', symbol: '₱', fallbackRate: 58.6, decimals: 2 },
  { code: 'THB', name: 'Thailand — Thai Baht', symbol: '฿', fallbackRate: 34.6, decimals: 2 },
  { code: 'VND', name: 'Vietnam — Vietnamese Dong', symbol: '₫', fallbackRate: 25400.0, decimals: 0 },
  { code: 'PKR', name: 'Pakistan — Pakistani Rupee', symbol: '₨', fallbackRate: 278.0, decimals: 2 },
  { code: 'BDT', name: 'Bangladesh — Bangladeshi Taka', symbol: '৳', fallbackRate: 119.5, decimals: 2 },
  { code: 'NZD', name: 'New Zealand — New Zealand Dollar', symbol: 'NZ$', fallbackRate: 1.69, decimals: 2 },
  { code: 'ILS', name: 'Israel — Israeli New Shekel', symbol: '₪', fallbackRate: 3.73, decimals: 2 },
];

const ZERO_DECIMAL_CODES = new Set([
  'JPY',
  'KRW',
  'UGX',
  'TZS',
  'RWF',
  'VND',
  'IDR',
  'CLP',
  'COP',
  'PYG',
  'GNF',
  'KMF',
  'XAF',
  'XOF',
  'XPF',
  'BIF',
  'DJF',
  'MGA',
  'VUV',
]);

const COUNTRY_NAME_HINTS: Record<string, string> = {
  ALL: 'Albania',
  AMD: 'Armenia',
  AOA: 'Angola',
  AZN: 'Azerbaijan',
  BAM: 'Bosnia',
  BBD: 'Barbados',
  BGN: 'Bulgaria',
  BHD: 'Bahrain',
  BND: 'Brunei',
  BOB: 'Bolivia',
  BSD: 'Bahamas',
  BWP: 'Botswana',
  BYN: 'Belarus',
  BZD: 'Belize',
  CDF: 'DR Congo',
  CRC: 'Costa Rica',
  CZK: 'Czechia',
  DOP: 'Dominican Republic',
  DZD: 'Algeria',
  FJD: 'Fiji',
  GEL: 'Georgia',
  GTQ: 'Guatemala',
  GYD: 'Guyana',
  HKD: 'Hong Kong',
  HNL: 'Honduras',
  HRK: 'Croatia',
  HUF: 'Hungary',
  IQD: 'Iraq',
  ISK: 'Iceland',
  JMD: 'Jamaica',
  JOD: 'Jordan',
  KHR: 'Cambodia',
  KWD: 'Kuwait',
  KZT: 'Kazakhstan',
  LAK: 'Laos',
  LBP: 'Lebanon',
  LKR: 'Sri Lanka',
  LSL: 'Lesotho',
  LYD: 'Libya',
  MDL: 'Moldova',
  MKD: 'North Macedonia',
  MMK: 'Myanmar',
  MNT: 'Mongolia',
  MUR: 'Mauritius',
  MVR: 'Maldives',
  MWK: 'Malawi',
  MZN: 'Mozambique',
  NAD: 'Namibia',
  NIO: 'Nicaragua',
  NPR: 'Nepal',
  OMR: 'Oman',
  PAB: 'Panama',
  PEN: 'Peru',
  PGK: 'Papua New Guinea',
  PYG: 'Paraguay',
  RON: 'Romania',
  RSD: 'Serbia',
  RUB: 'Russia',
  SCR: 'Seychelles',
  SDG: 'Sudan',
  SOS: 'Somalia',
  SRD: 'Suriname',
  SZL: 'Eswatini',
  TND: 'Tunisia',
  TTD: 'Trinidad & Tobago',
  TWD: 'Taiwan',
  UAH: 'Ukraine',
  UYU: 'Uruguay',
  UZS: 'Uzbekistan',
  XAF: 'Central Africa',
  XCD: 'East Caribbean',
  XOF: 'West Africa',
  ZMW: 'Zambia',
};

function resolveCurrencyLabel(code: string): string {
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'currency' });
    const label = dn.of(code);
    const country = COUNTRY_NAME_HINTS[code];
    if (label && country) return `${country} — ${label}`;
    return label || code;
  } catch {
    return code;
  }
}

function resolveCurrencySymbol(code: string): string {
  try {
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'narrowSymbol',
    }).formatToParts(0);
    const sym = parts.find((p) => p.type === 'currency')?.value;
    return sym || code;
  } catch {
    return code;
  }
}

export function formatCurrencyAmount(
  usdAmount: number,
  currency: CurrencyInfo,
  rates: Record<string, number>
): string {
  const rate = rates[currency.code] ?? currency.fallbackRate ?? 1;
  const converted = usdAmount * rate;
  const decimals = ZERO_DECIMAL_CODES.has(currency.code) || converted >= 1000 && currency.decimals === 0 ? 0 : currency.decimals;
  const formattedNumber = converted.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  if (currency.code === 'USD') return `$${formattedNumber}`;
  if (currency.symbol && currency.symbol !== currency.code && currency.symbol.length <= 3) {
    return `${currency.symbol} ${formattedNumber}`;
  }
  return `${currency.code} ${formattedNumber}`;
}

export function useGlobalCurrency() {
  const [selectedCurrency, setSelectedCurrencyState] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_CURRENCY_KEY);
      if (saved && /^[A-Z]{3}$/.test(saved)) return saved;
    } catch {
      // ignore
    }
    return 'USD';
  });

  const [rates, setRates] = useState<Record<string, number>>(() => {
    const base: Record<string, number> = {};
    for (const c of CORE_CURRENCIES) {
      base[c.code] = c.fallbackRate;
    }
    try {
      const cached = localStorage.getItem(STORAGE_FX_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as { rates?: Record<string, number> };
        if (parsed?.rates) {
          for (const [k, v] of Object.entries(parsed.rates)) {
            if (typeof v === 'number' && v > 0) base[k] = v;
          }
        }
      }
    } catch {
      // ignore
    }
    return base;
  });

  const [rateSource, setRateSource] = useState<'fallback' | 'live'>('fallback');

  useEffect(() => {
    let active = true;
    fetch('https://open.er-api.com/v6/latest/USD')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !data.rates) return;
        const next: Record<string, number> = {};
        for (const c of CORE_CURRENCIES) {
          next[c.code] = c.fallbackRate;
        }
        for (const [code, val] of Object.entries(data.rates as Record<string, unknown>)) {
          if (/^[A-Z]{3}$/.test(code) && typeof val === 'number' && val > 0) {
            next[code] = val;
          }
        }
        setRates(next);
        setRateSource('live');
        try {
          localStorage.setItem(
            STORAGE_FX_CACHE_KEY,
            JSON.stringify({ updatedAt: Date.now(), rates: next })
          );
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // Offline or network blocked: keep fallback/cached rates silently
      });
    return () => {
      active = false;
    };
  }, []);

  const setSelectedCurrency = useCallback((code: string) => {
    const clean = code.toUpperCase();
    setSelectedCurrencyState(clean);
    try {
      localStorage.setItem(STORAGE_CURRENCY_KEY, clean);
    } catch {
      // ignore
    }
  }, []);

  const currencies = useMemo<CurrencyInfo[]>(() => {
    const coreMap = new Map(CORE_CURRENCIES.map((c) => [c.code, c]));
    const extras: CurrencyInfo[] = [];

    for (const [code, rate] of Object.entries(rates)) {
      if (coreMap.has(code)) continue;
      if (!/^[A-Z]{3}$/.test(code)) continue;
      extras.push({
        code,
        name: resolveCurrencyLabel(code),
        symbol: resolveCurrencySymbol(code),
        fallbackRate: rate,
        decimals: ZERO_DECIMAL_CODES.has(code) ? 0 : 2,
      });
    }

    extras.sort((a, b) => a.code.localeCompare(b.code));
    return [...CORE_CURRENCIES, ...extras];
  }, [rates]);

  const currentInfo = useMemo(
    () => currencies.find((c) => c.code === selectedCurrency) ?? currencies[0],
    [currencies, selectedCurrency]
  );

  return {
    selectedCurrency,
    setSelectedCurrency,
    currencies,
    currentInfo,
    rates,
    rateSource,
  };
}
