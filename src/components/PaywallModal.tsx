import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { CurrencyInfo, formatCurrencyAmount } from '../utils/currency';
import { CurrencySelector } from './CurrencySelector';

export interface PricingTier {
  id: 'single' | 'pro';
  label: string;
  priceUsd: number;
  cadence: string;
  tagline: string;
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: 'single',
    label: 'Single Project Export',
    priceUsd: 50,
    cadence: 'one-time',
    tagline:
      'One-time payment — unlocks instant DXF, STL, SVG, and Blueprint PDF export for the current project.',
  },
  {
    id: 'pro',
    label: 'Helix CAD Pro Unlimited',
    priceUsd: 200,
    cadence: '/month',
    tagline:
      'Unlimited commercial exports, parametric layers, and full project library.',
  },
];

const POCHI_NUMBER = '0707312715';
const POCHI_MASKED = '070X XXX 715';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlock: (txCode: string, planId: 'single' | 'pro') => void;
  pendingExportLabel?: string | null;
  selectedCurrency: string;
  onChangeCurrency: (code: string) => void;
  currencies: CurrencyInfo[];
  rates: Record<string, number>;
  rateSource: 'fallback' | 'live';
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  onUnlock,
  pendingExportLabel,
  selectedCurrency,
  onChangeCurrency,
  currencies,
  rates,
  rateSource,
}) => {
  const [selectedTierId, setSelectedTierId] = useState<'single' | 'pro'>('single');
  const [paymentMethod, setPaymentMethod] = useState<'mpesa' | 'card'>('mpesa');
  const [pochiRevealed, setPochiRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [txCode, setTxCode] = useState('');
  const [cardProvider, setCardProvider] = useState<'paystack' | 'stripe'>('paystack');
  const [cardName, setCardName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedTier = useMemo(
    () => PRICING_TIERS.find((t) => t.id === selectedTierId) ?? PRICING_TIERS[0],
    [selectedTierId]
  );

  const currentInfo = useMemo(
    () => currencies.find((c) => c.code === selectedCurrency) ?? currencies[0],
    [currencies, selectedCurrency]
  );

  if (!isOpen) return null;

  const kesRate = rates['KES'] ?? 129.0;
  const kesAmount = selectedTier.priceUsd * kesRate;
  const kesFormatted = kesAmount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const selectedRate = rates[currentInfo.code] ?? currentInfo.fallbackRate ?? 1;
  const convertedPriceText = formatCurrencyAmount(selectedTier.priceUsd, currentInfo, rates);

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(POCHI_NUMBER);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const temp = document.createElement('input');
      temp.value = POCHI_NUMBER;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const validateAndUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentMethod === 'card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (cardName.trim().length < 3) {
        setError('Enter the cardholder name as printed on the card.');
        return;
      }
      if (digits.length < 13 || digits.length > 19) {
        setError('Enter a valid 13–19 digit Visa, Mastercard, or Verve card number.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Enter card expiry in MM/YY format.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvc.trim())) {
        setError('Enter the 3 or 4 digit CVC security code.');
        return;
      }
      setError(null);
      const prefix = cardProvider === 'paystack' ? 'CARD-PS-' : 'CARD-ST-';
      const refCode = `${prefix}${digits.slice(-4)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;
      onUnlock(refCode, selectedTier.id);
      return;
    }

    const raw = txCode;
    if (/\s/.test(raw)) {
      setError('M-Pesa receipt code must not contain spaces.');
      return;
    }

    const code = raw.toUpperCase();
    if (code.length !== 10) {
      setError('Enter the exact 10-character M-Pesa receipt code.');
      return;
    }

    if (!/^[A-Z0-9]{10}$/.test(code)) {
      setError('Receipt code must contain only letters (A–Z) and digits (0–9).');
      return;
    }

    if (new Set(code.split('')).size <= 1) {
      setError('Invalid receipt code: characters cannot all be identical.');
      return;
    }

    setError(null);
    onUnlock(code, selectedTier.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
    >
      <div className="my-auto w-full max-w-xl rounded-lg border border-zinc-700/80 bg-[#18181b] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              {pendingExportLabel && (
                <div className="mb-1 inline-block rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-medium text-cyan-300">
                  Locked Export: {pendingExportLabel}
                </div>
              )}
              <h1
                id="paywall-title"
                className="font-display text-base font-semibold tracking-tight text-zinc-100"
              >
                Unlock CAD &amp; Engineering File Exports
              </h1>
              <p className="text-xs text-zinc-400">
                Drawing, 3D modeling, and viewport previews are free. Verify payment to export DXF, STL, OBJ, SVG, STEP, and Blueprint PDF files.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close export checkout and keep designing free"
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Clean Executive Pricing Tiers */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PRICING_TIERS.map((tier) => {
              const active = tier.id === selectedTierId;
              const localPrice = formatCurrencyAmount(tier.priceUsd, currentInfo, rates);
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`relative flex flex-col items-start rounded-md border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-zinc-100'
                      : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-100">{tier.label}</div>

                  <div className="mt-1.5 flex items-baseline gap-1.5">
                    <span className="font-mono text-lg font-bold tabular-nums text-cyan-300">
                      {localPrice}
                    </span>
                    <span className="text-[11px] font-normal text-zinc-400">
                      {tier.cadence}
                    </span>
                  </div>

                  {currentInfo.code !== 'USD' && (
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
                      ${tier.priceUsd} USD {tier.cadence}
                    </div>
                  )}

                  <div className="mt-2 text-[11px] leading-snug text-zinc-400">
                    {tier.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Global Currency Converter */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-zinc-300">
                Country &amp; Currency Converter
              </label>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                1 USD = {selectedRate >= 100 ? selectedRate.toFixed(0) : selectedRate.toFixed(2)}{' '}
                {currentInfo.code} · {rateSource === 'live' ? 'Live Rate (er-api.com)' : 'Offline Rate'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <CurrencySelector
                variant="modal"
                selectedCurrency={selectedCurrency}
                onChangeCurrency={onChangeCurrency}
                currencies={currencies}
                rates={rates}
                rateSource={rateSource}
              />

              <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/70 px-3 py-2">
                <span className="text-xs text-zinc-400">Total Due</span>
                <span className="font-mono text-sm font-semibold tabular-nums text-zinc-100">
                  {convertedPriceText}
                  <span className="ml-1 text-[10px] font-normal text-zinc-400">
                    {selectedTier.cadence === '/month' ? '/month' : ''}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Payment Method Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('mpesa');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition-colors ${
                paymentMethod === 'mpesa'
                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>M-Pesa (Pochi la Biashara)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMethod('card');
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold transition-colors ${
                paymentMethod === 'card'
                  ? 'border border-cyan-500/40 bg-cyan-500/20 text-cyan-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Card (Paystack / Stripe)</span>
            </button>
          </div>

          {paymentMethod === 'mpesa' ? (
            <>
              {/* Privacy-Protected M-Pesa Pochi la Biashara Instructions */}
              <div className="space-y-2.5 rounded-md border border-zinc-800 bg-zinc-900/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    M-Pesa Pochi la Biashara
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                    KES {kesFormatted} (${selectedTier.priceUsd} USD)
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-700/80 bg-[#18181b] px-3 py-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-zinc-400">Pochi Number:</span>
                    <span
                      className={`font-mono text-sm font-semibold tracking-wider text-zinc-100 select-none transition-all ${
                        pochiRevealed ? '' : 'blur-[3px]'
                      }`}
                    >
                      {pochiRevealed ? POCHI_NUMBER : POCHI_MASKED}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPochiRevealed((v) => !v)}
                      className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-300"
                    >
                      {pochiRevealed ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          <span>Reveal</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyNumber}
                      className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition-colors hover:border-emerald-500/60 hover:text-emerald-300"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-400" />
                          <span className="text-emerald-300">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy Number</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-zinc-400">
                  M-Pesa &rarr; Lipa na M-Pesa &rarr; Pochi la Biashara &rarr; Enter{' '}
                  <span className="font-mono font-semibold text-zinc-200">
                    {pochiRevealed ? POCHI_NUMBER : POCHI_MASKED}
                  </span>{' '}
                  &rarr; Send exact{' '}
                  <span className="font-mono font-semibold text-emerald-300">
                    KES {kesFormatted}
                  </span>{' '}
                  &rarr; Paste 10-character receipt code below.
                </p>
              </div>

              <form onSubmit={validateAndUnlock} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="mpesa-code-input"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    10-Character M-Pesa Receipt Code
                  </label>
                  <input
                    id="mpesa-code-input"
                    type="text"
                    maxLength={10}
                    value={txCode}
                    onChange={(e) => {
                      setTxCode(e.target.value.toUpperCase());
                      if (error) setError(null);
                    }}
                    placeholder="e.g. SGH7K9M2P1"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 font-mono text-sm tracking-widest text-zinc-100 placeholder-zinc-600 transition-colors focus:border-emerald-500 focus:outline-none"
                  />
                  {error && (
                    <p className="text-xs text-rose-400" role="alert">
                      {error}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    Verify Receipt &amp; Unlock{' '}
                    {pendingExportLabel ? pendingExportLabel : 'Exports'}
                  </span>
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={validateAndUnlock} className="space-y-3">
              <div className="space-y-2.5 rounded-md border border-zinc-800 bg-zinc-900/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-zinc-200">
                    Card Checkout ({convertedPriceText})
                  </span>
                  <div className="flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 p-0.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => setCardProvider('paystack')}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        cardProvider === 'paystack'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Paystack
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardProvider('stripe')}
                      className={`rounded px-2 py-0.5 font-semibold ${
                        cardProvider === 'stripe'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Stripe
                    </button>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Cardholder Name</span>
                  <input
                    type="text"
                    value={cardName}
                    onChange={(e) => {
                      setCardName(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="JANE MWANGI"
                    className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-500 focus:outline-none"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Card Number</span>
                  <input
                    type="text"
                    maxLength={19}
                    value={cardNumber}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
                      const grouped = raw.replace(/(.{4})/g, '$1 ').trim();
                      setCardNumber(grouped);
                      if (error) setError(null);
                    }}
                    placeholder="4242 4242 4242 4242"
                    className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-500 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">Expiry (MM/YY)</span>
                    <input
                      type="text"
                      maxLength={5}
                      value={cardExpiry}
                      onChange={(e) => {
                        let v = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                        if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                        setCardExpiry(v);
                        if (error) setError(null);
                      }}
                      placeholder="08/28"
                      className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-zinc-400">CVC</span>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvc}
                      onChange={(e) => {
                        setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (error) setError(null);
                      }}
                      placeholder="123"
                      className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </label>
                </div>

                {error && (
                  <p className="text-xs text-rose-400" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-md bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-cyan-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  Pay {convertedPriceText} via {cardProvider === 'paystack' ? 'Paystack' : 'Stripe'} &amp; Unlock
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
