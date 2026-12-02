import {
  STATIC_FX_PER_INR,
  convertCurrency,
  formatMoney,
  getTaxLabelForCountry,
} from "@/lib/currency/fxEngine";
import { SeoGeoTarget } from "./types";

export interface GeoMarketProfile {
  geoKey: string;
  countryCode: string;
  currency: string;
  symbol: string;
  countryLabel: string;
  permitBody: string;
  taxLabel: string;
  marketParityMultiplier: number;
  distanceUnit: "mi" | "km";
  isIndia: boolean;
}

const GEO_TO_COUNTRY: Record<string, string> = {
  US: "US",
  USA: "US",
  UK: "GB",
  GB: "GB",
  AU: "AU",
  AUS: "AU",
  CA: "CA",
  CAN: "CA",
  AE: "AE",
  UAE: "AE",
  SG: "SG",
  EU: "DE",
  DE: "DE",
  FR: "FR",
  NZ: "NZ",
  IN: "IN",
  IND: "IN",
  GLOBAL: "US",
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  US: "USD",
  GB: "GBP",
  AU: "AUD",
  CA: "CAD",
  AE: "AED",
  SG: "SGD",
  DE: "EUR",
  FR: "EUR",
  NZ: "NZD",
  IN: "INR",
};

// Purchasing-power / local construction-code multipliers relative to base India factory fabrication cost.
// Keeps US/UK/AU/CA/EU prices aligned with UL/IRC/Class-E/NCC building-code turnkey realities.
const COUNTRY_CODE_PARITY: Record<string, number> = {
  IN: 1,
  US: 6.4,
  GB: 6.4,
  AU: 6.3,
  CA: 6.2,
  DE: 6.2,
  FR: 6.2,
  NZ: 6.1,
  SG: 5.2,
  AE: 4.8,
};

export function resolveCountryCodeForGeo(geo?: string | null): string {
  const clean = String(geo || "GLOBAL").trim().toUpperCase();
  if (GEO_TO_COUNTRY[clean]) return GEO_TO_COUNTRY[clean];
  if (/^[A-Z]{2}$/.test(clean) && COUNTRY_TO_CURRENCY[clean]) return clean;
  return "US";
}

export function getGeoMarketProfile(geo?: SeoGeoTarget | string | null): GeoMarketProfile {
  const raw = String(geo || "GLOBAL").trim().toUpperCase() || "GLOBAL";
  const isIndia = raw === "IN" || raw === "IND";
  const countryCode = resolveCountryCodeForGeo(raw);
  const currency = COUNTRY_TO_CURRENCY[countryCode] || "USD";
  const marketParityMultiplier = COUNTRY_CODE_PARITY[countryCode] ?? 6.2;

  const profiles: Record<string, { label: string; permit: string; sym: string }> = {
    US: {
      label: raw === "GLOBAL" ? "International (USD Benchmark)" : "United States & Canada",
      permit: "IRC Appendix AQ, local municipal setbacks, HOA covenants, and IECC / Title 24 R-values",
      sym: "$",
    },
    GB: {
      label: "United Kingdom & Ireland",
      permit: "UK Planning Portal Class E Permitted Development (2.5m boundary rule, Part P electrical, Part L thermal)",
      sym: "£",
    },
    AU: {
      label: "Australia & New Zealand",
      permit: "ABCB National Construction Code (NCC), Complying Development Certificate (CDC), BAL bushfire & wind codes",
      sym: "A$",
    },
    CA: {
      label: "Canada",
      permit: "CSA A277 factory certification, NBC frost-depth piers, and municipal laneway/ADU zoning",
      sym: "C$",
    },
    DE: {
      label: "European Union",
      permit: "EN 1993 Eurocode steel structural norms, GEG energy envelope rules, and local Bauantrag permits",
      sym: "€",
    },
    AE: {
      label: "UAE & Gulf Region",
      permit: "Municipality temporary/modular structure permit, ESTIDAMA/Al Sa'fat cooling envelope & wind anchoring",
      sym: "AED ",
    },
    SG: {
      label: "Singapore",
      permit: "BCA structural modular inspection, SCDF fire-rating clearances, and land-use agency approvals",
      sym: "S$",
    },
    IN: {
      label: "India",
      permit: "Municipal rooftop load / RWA NOC clearance, IS 800 steel framing, BIS seismic Zone II-V anchoring",
      sym: "₹",
    },
  };

  const info = profiles[countryCode] || profiles.US;
  return {
    geoKey: raw,
    countryCode,
    currency,
    symbol: info.sym,
    countryLabel: raw === "GLOBAL" ? "Global Markets (US, UK, Europe, Australia & Canada)" : info.label,
    permitBody: info.permit,
    taxLabel: raw === "GLOBAL" ? "Local VAT / Sales Tax" : getTaxLabelForCountry(countryCode, currency),
    marketParityMultiplier,
    distanceUnit: countryCode === "US" || countryCode === "GB" ? "mi" : "km",
    isIndia,
  };
}

/**
 * Converts a canonical India DB catalog figure (in INR) into a realistic code-compliant
 * market amount in the target country's local currency.
 */
export function localizeCatalogAmount(
  amountInr: number,
  geo?: SeoGeoTarget | string | null,
  ratesPerInr?: Record<string, number> | null
): number {
  if (!Number.isFinite(amountInr) || amountInr <= 0) return 0;
  const prof = getGeoMarketProfile(geo);
  if (prof.isIndia) return Math.round(amountInr);

  const fxConverted = convertCurrency(amountInr, "INR", prof.currency, ratesPerInr ?? STATIC_FX_PER_INR);
  const scaled = fxConverted * prof.marketParityMultiplier;
  if (scaled >= 10000) return Math.round(scaled / 100) * 100;
  if (scaled >= 1000) return Math.round(scaled / 50) * 50;
  return Math.max(10, Math.round(scaled / 5) * 5);
}

/** Formats an already-localized amount cleanly with unambiguous regional currency symbol. */
export function formatGeoAmount(
  localAmount: number,
  geo?: SeoGeoTarget | string | null,
  opts?: { compact?: boolean }
): string {
  const prof = getGeoMarketProfile(geo);
  if (opts?.compact) {
    return formatMoney(localAmount, prof.currency, opts);
  }
  const rounded = Math.round(Number.isFinite(localAmount) ? localAmount : 0);
  if (prof.currency === "AUD" || prof.currency === "CAD" || prof.currency === "SGD" || prof.currency === "NZD") {
    return `${prof.symbol}${rounded.toLocaleString("en-US")}`;
  }
  return formatMoney(rounded, prof.currency, opts);
}

/** Converts an INR catalog base figure AND formats it in the target country's currency. */
export function formatLocalizedCatalogInr(
  amountInr: number,
  geo?: SeoGeoTarget | string | null,
  opts?: { compact?: boolean }
): string {
  const val = localizeCatalogAmount(amountInr, geo);
  return formatGeoAmount(val, geo, opts);
}

/** Formats per-unit transport rate for the target geo without any hardcoded rupee leak. */
export function formatPerDistanceRate(
  ratePerKmInr: number,
  geo?: SeoGeoTarget | string | null
): string {
  const prof = getGeoMarketProfile(geo);
  if (prof.isIndia) {
    return `${formatMoney(ratePerKmInr, "INR")}/km`;
  }
  const perKmLocal = localizeCatalogAmount(ratePerKmInr, geo);
  if (prof.distanceUnit === "mi") {
    const perMile = Math.max(3, Math.round((perKmLocal * 1.60934) / 1) * 1);
    return `${formatMoney(perMile, prof.currency)}/mi`;
  }
  return `${formatMoney(Math.max(2, perKmLocal), prof.currency)}/km`;
}

/**
 * Checks whether content generated for non-India markets leaks INR symbols/units.
 */
export function countForeignInrLeaks(text: string): number {
  const matches = String(text || "").match(/₹|\bINR\b|\blakhs?\b|\bcrores?\b|\bGSTIN\b/gi);
  return matches ? matches.length : 0;
}
