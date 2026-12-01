import { currencySymbolFor, findCountry, getAllCountries } from "@/lib/geo/worldGeo";

/**
 * Built-in FX units per 1 INR (canonical DB base currency).
 * Automatically refreshed daily from open.er-api.com on the server & overridable by Admin.
 */
export const STATIC_FX_PER_INR: Record<string, number> = {
  INR: 1,
  USD: 0.0118,
  GBP: 0.0093,
  EUR: 0.0112,
  AUD: 0.0182,
  CAD: 0.0166,
  SGD: 0.0159,
  AED: 0.0434,
  SAR: 0.0443,
  NZD: 0.0201,
  JPY: 1.78,
  CHF: 0.0104,
  ZAR: 0.214,
  MYR: 0.0525,
  THB: 0.405,
  PHP: 0.692,
  MXN: 0.241,
  BRL: 0.071,
  NOK: 0.131,
  SEK: 0.129,
  DKK: 0.0835,
  PLN: 0.048,
  TRY: 0.412,
  KRW: 16.5,
  CNY: 0.0858,
  HKD: 0.0919,
  QAR: 0.043,
  KWD: 0.00363,
  OMR: 0.00454,
  BHD: 0.00445,
  IDR: 187.5,
  VND: 299.5,
  KES: 1.53,
  NGN: 19.6,
};

export interface CurrencyOption {
  code: string;
  symbol: string;
  label: string;
  flag: string;
  exampleCountryCode: string;
}

export const POPULAR_CURRENCIES: CurrencyOption[] = [
  { code: "USD", symbol: "$", label: "US Dollar", flag: "🇺🇸", exampleCountryCode: "US" },
  { code: "INR", symbol: "₹", label: "Indian Rupee", flag: "🇮🇳", exampleCountryCode: "IN" },
  { code: "GBP", symbol: "£", label: "British Pound", flag: "🇬🇧", exampleCountryCode: "GB" },
  { code: "EUR", symbol: "€", label: "Euro", flag: "🇪🇺", exampleCountryCode: "DE" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar", flag: "🇦🇺", exampleCountryCode: "AU" },
  { code: "CAD", symbol: "C$", label: "Canadian Dollar", flag: "🇨🇦", exampleCountryCode: "CA" },
  { code: "AED", symbol: "AED ", label: "UAE Dirham", flag: "🇦🇪", exampleCountryCode: "AE" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar", flag: "🇸🇬", exampleCountryCode: "SG" },
  { code: "NZD", symbol: "NZ$", label: "New Zealand Dollar", flag: "🇳🇿", exampleCountryCode: "NZ" },
  { code: "SAR", symbol: "SAR ", label: "Saudi Riyal", flag: "🇸🇦", exampleCountryCode: "SA" },
  { code: "JPY", symbol: "¥", label: "Japanese Yen", flag: "🇯🇵", exampleCountryCode: "JP" },
  { code: "CHF", symbol: "CHF ", label: "Swiss Franc", flag: "🇨🇭", exampleCountryCode: "CH" },
  { code: "ZAR", symbol: "R ", label: "South African Rand", flag: "🇿🇦", exampleCountryCode: "ZA" },
];

export const ALL_WORLD_COUNTRY_CURRENCIES = () =>
  getAllCountries().map((c) => ({
    countryCode: c.code,
    countryName: c.name,
    flag: c.flag,
    currency: (c.currency || "USD").toUpperCase(),
    symbol: currencySymbolFor(c.currency),
  }));

export function normalizeCurrencyCode(raw?: string | null, fallback = "USD"): string {
  const code = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
  return code.length === 3 ? code : fallback;
}

export function resolveCurrencyForCountry(countryCode?: string | null, fallbackCurrency = "USD"): string {
  const code = String(countryCode || "").trim().toUpperCase();
  if (!code || code === "XX" || code === "T1") return fallbackCurrency;
  const hit = findCountry(code);
  return normalizeCurrencyCode(hit?.currency, fallbackCurrency);
}

export function getRatePerInr(currencyCode: string, rates?: Record<string, number> | null): number {
  const cur = normalizeCurrencyCode(currencyCode, "INR");
  if (cur === "INR") return 1;
  const v = rates?.[cur] ?? STATIC_FX_PER_INR[cur];
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : STATIC_FX_PER_INR.USD;
}

export function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesPerInr?: Record<string, number> | null
): number {
  if (!Number.isFinite(amount)) return 0;
  const from = normalizeCurrencyCode(fromCurrency, "INR");
  const to = normalizeCurrencyCode(toCurrency, "INR");
  if (from === to) return amount;
  const fromRate = getRatePerInr(from, ratesPerInr);
  const toRate = getRatePerInr(to, ratesPerInr);
  return (amount / fromRate) * toRate;
}

const CURRENCY_LOCALE_HINTS: Record<string, string> = {
  INR: "en-IN",
  USD: "en-US",
  GBP: "en-GB",
  AUD: "en-AU",
  CAD: "en-CA",
  NZD: "en-NZ",
  EUR: "en-IE",
  SGD: "en-SG",
  JPY: "ja-JP",
};

export function formatMoney(
  amount: number,
  currencyCode: string,
  opts?: { compact?: boolean; decimals?: number }
): string {
  const cur = normalizeCurrencyCode(currencyCode, "USD");
  const val = Number.isFinite(amount) ? amount : 0;

  if (opts?.compact) {
    const sym = currencySymbolFor(cur);
    if (cur === "INR") {
      if (Math.abs(val) >= 10000000) return `${sym}${(val / 10000000).toFixed(2)}Cr`;
      if (Math.abs(val) >= 100000) return `${sym}${(val / 100000).toFixed(1)}L`;
      if (Math.abs(val) >= 1000) return `${sym}${Math.round(val / 1000)}k`;
      return `${sym}${Math.round(val)}`;
    }
    if (Math.abs(val) >= 1000000) return `${sym}${(val / 1000000).toFixed(2)}M`;
    if (Math.abs(val) >= 1000) return `${sym}${(val / 1000).toFixed(1)}k`;
    return `${sym}${Math.round(val)}`;
  }

  const locale = CURRENCY_LOCALE_HINTS[cur] || "en-US";
  const decimals = opts?.decimals ?? (cur === "JPY" || cur === "KRW" || Math.abs(val) >= 100 ? 0 : 2);
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: cur,
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    }).format(val);
  } catch {
    return `${currencySymbolFor(cur)}${Math.round(val).toLocaleString("en-US")}`;
  }
}

export function formatConvertedMoney(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  ratesPerInr?: Record<string, number> | null,
  opts?: { compact?: boolean; decimals?: number }
): string {
  const converted = convertCurrency(amount, fromCurrency, toCurrency, ratesPerInr);
  return formatMoney(converted, toCurrency, opts);
}

const VAT_COUNTRIES = new Set([
  "GB", "DE", "FR", "ES", "IT", "NL", "BE", "PT", "AT", "IE", "PL", "SE", "DK", "FI", "NO", "CH", "AE", "SA", "ZA",
]);
const GST_COUNTRIES = new Set(["IN", "AU", "NZ", "SG", "MY"]);
const IMPERIAL_DISTANCE_COUNTRIES = new Set(["US", "GB"]);

export function getTaxLabelForCountry(countryCode?: string | null, fallbackCurrency?: string | null): string {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (cc === "IN" || (!cc && fallbackCurrency === "INR")) return "GST";
  if (GST_COUNTRIES.has(cc)) return "GST";
  if (VAT_COUNTRIES.has(cc) || fallbackCurrency === "GBP" || fallbackCurrency === "EUR") return "VAT";
  return "Est. Tax";
}

export function getDistanceUnitForCountry(countryCode?: string | null, fallbackCurrency?: string | null): "mi" | "km" {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (IMPERIAL_DISTANCE_COUNTRIES.has(cc)) return "mi";
  if (!cc && (fallbackCurrency === "USD" || fallbackCurrency === "GBP")) return "mi";
  return "km";
}

export function formatDistanceValue(km: number, countryCode?: string | null, fallbackCurrency?: string | null): string {
  const unit = getDistanceUnitForCountry(countryCode, fallbackCurrency);
  const v = Number.isFinite(km) ? km : 0;
  if (unit === "mi") {
    return `${Math.round(v * 0.621371)} mi`;
  }
  return `${Math.round(v)} km`;
}

// 24h in-memory live FX rate cache (open.er-api.com free endpoint, zero API key required)
interface FxCacheEntry {
  rates: Record<string, number>;
  fetchedAtMs: number;
  source: "open.er-api.com" | "static-fallback";
}

const globalFx = globalThis as unknown as { __fxCache?: FxCacheEntry };
const FX_TTL_MS = 24 * 60 * 60 * 1000;

export async function getLiveFxRates(adminOverridesJson?: string | null): Promise<{
  ratesPerInr: Record<string, number>;
  source: string;
  updatedAt: string;
}> {
  let baseRates: Record<string, number> = { ...STATIC_FX_PER_INR };
  let source: string = "static-fallback";
  let fetchedAtMs = Date.now();

  const cached = globalFx.__fxCache;
  if (cached && Date.now() - cached.fetchedAtMs < FX_TTL_MS) {
    baseRates = { ...STATIC_FX_PER_INR, ...cached.rates };
    source = cached.source;
    fetchedAtMs = cached.fetchedAtMs;
  } else {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch("https://open.er-api.com/v6/latest/INR", {
        signal: ctrl.signal,
        next: { revalidate: 86400 },
      });
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        if (json?.result === "success" && json?.rates && typeof json.rates === "object") {
          const clean: Record<string, number> = { INR: 1 };
          for (const [k, v] of Object.entries(json.rates)) {
            const num = Number(v);
            if (Number.isFinite(num) && num > 0) clean[k.toUpperCase()] = num;
          }
          globalFx.__fxCache = {
            rates: clean,
            fetchedAtMs: Date.now(),
            source: "open.er-api.com",
          };
          baseRates = { ...STATIC_FX_PER_INR, ...clean };
          source = "open.er-api.com";
          fetchedAtMs = globalFx.__fxCache.fetchedAtMs;
        }
      }
    } catch {
      // Offline / firewall safe fallback to STATIC_FX_PER_INR
    }
  }

  if (adminOverridesJson) {
    try {
      const parsed = JSON.parse(adminOverridesJson);
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed)) {
          const n = Number(v);
          if (Number.isFinite(n) && n > 0) {
            baseRates[normalizeCurrencyCode(k, "USD")] = n;
          }
        }
        source = `${source}+admin`;
      }
    } catch {
      // Ignore malformed admin override JSON
    }
  }

  return {
    ratesPerInr: baseRates,
    source,
    updatedAt: new Date(fetchedAtMs).toISOString(),
  };
}
