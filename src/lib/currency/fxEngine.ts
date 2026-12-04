import { currencySymbolFor, findCountry, getAllCountries } from "@/lib/geo/worldGeo";

/**
 * Built-in FX units per 1 INR (canonical DB base currency) covering all 156 unique
 * ISO currencies present in country-state-city.
 * Automatically refreshed daily from open.er-api.com on the server & overridable by Admin.
 */
export const STATIC_FX_PER_INR: Record<string, number> = {
  INR: 1,
  USD: 0.010743,
  GBP: 0.00829,
  EUR: 0.00994,
  AUD: 0.016222,
  CAD: 0.015341,
  SGD: 0.013923,
  AED: 0.039452,
  SAR: 0.040284,
  NZD: 0.01991,
  JPY: 1.728129,
  CHF: 0.009149,
  ZAR: 0.186903,
  MYR: 0.044847,
  THB: 0.36414,
  PHP: 0.688533,
  MXN: 0.211815,
  BRL: 0.06044,
  NOK: 0.106058,
  SEK: 0.111499,
  DKK: 0.074257,
  PLN: 0.04412,
  TRY: 0.548119,
  KRW: 14.172299,
  CNY: 0.071648,
  HKD: 0.084271,
  QAR: 0.039102,
  KWD: 0.003366,
  OMR: 0.00413,
  BHD: 0.004039,
  IDR: 197.606634,
  VND: 281.459,
  KES: 1.398996,
  NGN: 14.622816,
  AAD: 0.010743,
  AFN: 0.710552,
  ALL: 0.89072,
  AMD: 3.870456,
  ANG: 0.019229,
  AOA: 10.145772,
  ARS: 17.376782,
  AWG: 0.019229,
  AZN: 0.018288,
  BAM: 0.01944,
  BBD: 0.021485,
  BDT: 1.340567,
  BGN: 0.01944,
  BIF: 32.281553,
  BMD: 0.010742,
  BND: 0.013923,
  BOB: 0.128415,
  BSD: 0.010742,
  BTN: 1,
  BWP: 0.157032,
  BYN: 0.032629,
  BZD: 0.021485,
  CDF: 24.813433,
  CLP: 10.985744,
  COP: 37.40239,
  CRC: 4.766646,
  CUP: 0.257818,
  CVE: 1.095979,
  CZK: 0.241841,
  DJF: 1.909154,
  DOP: 0.660409,
  DZD: 1.489434,
  EGP: 0.57949,
  ERN: 0.161136,
  ETB: 1.739927,
  FJD: 0.024768,
  FKP: 0.008294,
  GEL: 0.027841,
  GHS: 0.128186,
  GIP: 0.008294,
  GMD: 0.804322,
  GNF: 95.244419,
  GTQ: 0.082328,
  GYD: 2.248141,
  HNL: 0.289775,
  HRK: 0.074889,
  HTG: 1.408898,
  HUF: 3.67039,
  ILS: 0.035,
  IQD: 16.29902,
  IRR: 21268.70229,
  ISK: 1.361104,
  JMD: 1.702926,
  JOD: 0.007616,
  KGS: 0.940333,
  KHR: 43.75,
  KMF: 4.889915,
  KPW: 9.67,
  KYD: 0.008952,
  KZT: 4.918465,
  LAK: 241.714829,
  LBP: 961.446566,
  LKR: 3.582799,
  LRD: 1.762022,
  LSL: 0.186895,
  LYD: 0.069788,
  MAD: 0.109183,
  MDL: 0.198985,
  MGA: 49.626866,
  MKD: 0.608478,
  MMK: 22.606973,
  MNT: 39.253078,
  MOP: 0.086797,
  MRO: 4.27,
  MUR: 0.507643,
  MVR: 0.16618,
  MWK: 18.769861,
  MZN: 0.685821,
  NAD: 0.186895,
  NIO: 0.396165,
  NPR: 1.6,
  PAB: 0.010742,
  PEN: 0.037427,
  PGK: 0.048934,
  PKR: 2.973319,
  PYG: 68.662032,
  RON: 0.05308,
  RSD: 1.16903,
  RUB: 0.889699,
  RWF: 15.96763,
  SBD: 0.086789,
  SCR: 0.150145,
  SDG: 4.804913,
  SHP: 0.008294,
  SLL: 246.919174,
  SOS: 6.134686,
  SRD: 0.400024,
  SSP: 65.683317,
  STD: 244,
  SYP: 1.309163,
  SZL: 0.186895,
  TJS: 0.10027,
  TMT: 0.037647,
  TND: 0.033279,
  TOP: 0.026032,
  TTD: 0.073048,
  TWD: 0.353455,
  TZS: 28.898286,
  UAH: 0.487431,
  UGX: 46.29996,
  UYU: 0.439682,
  UZS: 128.954074,
  VEF: 0.010743,
  VUV: 1.315528,
  WST: 0.03021,
  XAF: 6.519887,
  XCD: 0.029005,
  XOF: 6.519887,
  XPF: 1.186101,
  YER: 2.545073,
  ZMW: 0.227813,
  ZWL: 0.021485,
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
  "GB", "DE", "FR", "ES", "IT", "NL", "BE", "PT", "AT", "IE", "PL", "SE", "DK", "FI", "NO", "CH",
  "GR", "CZ", "HU", "RO", "BG", "HR", "SK", "SI", "LT", "LV", "EE", "LU", "MT", "CY", "IS", "AL",
  "RS", "BA", "ME", "MK", "UA", "MD", "GE", "AM", "AZ", "BY", "RU", "KZ", "UZ", "KG", "TJ", "TR",
  "AE", "SA", "BH", "OM", "EG", "MA", "TN", "DZ", "JO", "LB", "ZA", "NG", "KE", "GH", "TZ", "UG",
  "RW", "ET", "ZM", "ZW", "MW", "BW", "NA", "MU", "AO", "CM", "CI", "SN", "MG", "MX", "BR", "AR",
  "CL", "CO", "PE", "EC", "UY", "PY", "BO", "CR", "DO", "GT", "SV", "HN", "NI", "PA", "JM", "TT",
  "BB", "BS", "VN", "TH", "ID", "PH", "CN", "KR", "TW", "BD", "LK", "PK", "NP", "MN", "KH", "LA",
]);
const GST_COUNTRIES = new Set(["IN", "AU", "NZ", "SG", "MY", "CA", "MV", "BT", "PG", "FJ", "WS"]);
const IMPERIAL_DISTANCE_COUNTRIES = new Set(["US", "GB", "LR", "MM"]);
const METRIC_DIMENSION_EXCLUSIONS = new Set(["US", "LR", "MM"]);

const DEFAULT_COUNTRY_TAX_PCT: Record<string, number> = {
  IN: 18,
  US: 7.5,
  GB: 20,
  DE: 19,
  FR: 20,
  ES: 21,
  IT: 22,
  NL: 21,
  BE: 21,
  PL: 23,
  SE: 25,
  NO: 25,
  DK: 25,
  CH: 8.1,
  AU: 10,
  NZ: 15,
  CA: 13,
  SG: 9,
  MY: 8,
  AE: 5,
  SA: 15,
  BH: 10,
  OM: 5,
  QA: 0,
  KW: 0,
  HK: 0,
  JP: 10,
  KR: 10,
  TH: 7,
  VN: 10,
  ID: 11,
  PH: 12,
  ZA: 15,
  NG: 7.5,
  KE: 16,
  BR: 17,
  MX: 16,
  TR: 20,
  EG: 14,
};

export function getTaxLabelForCountry(countryCode?: string | null, fallbackCurrency?: string | null): string {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (cc === "IN" || (!cc && fallbackCurrency === "INR")) return "GST";
  if (GST_COUNTRIES.has(cc)) return "GST";
  if (VAT_COUNTRIES.has(cc) || fallbackCurrency === "GBP" || fallbackCurrency === "EUR") return "VAT";
  return "Est. Tax";
}

export function getDefaultTaxPctForCountry(countryCode?: string | null, fallbackCurrency?: string | null): number {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (cc && cc in DEFAULT_COUNTRY_TAX_PCT) return DEFAULT_COUNTRY_TAX_PCT[cc];
  const label = getTaxLabelForCountry(cc, fallbackCurrency);
  if (label === "VAT") return 17;
  if (label === "GST") return 10;
  return 8;
}

export function getDistanceUnitForCountry(countryCode?: string | null, fallbackCurrency?: string | null): "mi" | "km" {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (IMPERIAL_DISTANCE_COUNTRIES.has(cc)) return "mi";
  if (!cc && (fallbackCurrency === "USD" || fallbackCurrency === "GBP")) return "mi";
  return "km";
}

export function usesMetricDimensions(countryCode?: string | null): boolean {
  const cc = String(countryCode || "").trim().toUpperCase();
  return !METRIC_DIMENSION_EXCLUSIONS.has(cc);
}

export function formatAreaValue(sqFt: number, countryCode?: string | null): string {
  const safe = Number.isFinite(sqFt) ? Math.max(0, sqFt) : 0;
  if (usesMetricDimensions(countryCode) && countryCode?.toUpperCase() !== "IN") {
    const sqm = Math.round(safe * 0.092903 * 10) / 10;
    return `${sqm} m²`;
  }
  return `${Math.round(safe)} sq.ft`;
}

export function formatLengthSpan(feet: number, countryCode?: string | null): string {
  const safe = Number.isFinite(feet) ? Math.max(0, feet) : 0;
  if (usesMetricDimensions(countryCode) && countryCode?.toUpperCase() !== "IN") {
    const meters = Math.round(safe * 0.3048 * 10) / 10;
    return `${meters} m`;
  }
  return `${Math.round(safe)} ft`;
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
