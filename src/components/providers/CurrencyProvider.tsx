"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ALL_WORLD_COUNTRY_CURRENCIES,
  convertCurrency,
  formatConvertedMoney,
  formatDistanceValue,
  formatLengthSpan,
  formatAreaValue,
  formatMoney,
  getDefaultTaxPctForCountry,
  getDistanceUnitForCountry,
  getTaxLabelForCountry,
  normalizeCurrencyCode,
  POPULAR_CURRENCIES,
  resolveCurrencyForCountry,
  STATIC_FX_PER_INR,
} from "@/lib/currency/fxEngine";
import { getCountryPlaybook, type CountryPlaybook } from "@/lib/global/countryPlaybook";
import { currencySymbolFor } from "@/lib/geo/worldGeo";
import { resolveHreflangCodeForLocation } from "@/lib/seoEngine/hreflang";

const LS_KEY_CUR = "myprefab_pref_currency";
const LS_KEY_CC = "myprefab_pref_country";
const LS_KEY_MANUAL = "myprefab_pref_manual";
const SS_KEY_FX_CACHE = "myprefab_fx_cache_v1";
const FX_CACHE_TTL_MS = 5 * 60 * 1000;

interface CurrencyContextValue {
  currency: string;
  countryCode: string;
  symbol: string;
  ratesPerInr: Record<string, number>;
  fxSource: string;
  isManual: boolean;
  taxLabel: string;
  taxPct: number;
  distanceUnit: "mi" | "km";
  playbook: CountryPlaybook;
  countryCurrencies: Array<{ code: string; name: string; flag: string; currency: string }>;
  setManualCurrency: (currencyCode: string, countryCode?: string) => void;
  syncLocationCountry: (countryCode: string) => void;
  resetToAutoDetect: () => void;
  convertAmount: (amount: number, fromCurrency: string, toCurrency?: string) => number;
  formatFromInr: (amountInr: number, opts?: { compact?: boolean; decimals?: number }) => string;
  formatFromCurrency: (
    amount: number,
    fromCurrency?: string | null,
    opts?: { compact?: boolean; decimals?: number }
  ) => string;
  formatDistance: (km: number) => string;
  formatArea: (sqFt: number) => string;
  formatSpan: (feet: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

const EMPTY_COUNTRIES: Array<{ code: string; name: string; flag: string; currency: string }> = [];

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrency] = useState<string>("USD");
  const [countryCode, setCountryCode] = useState<string>("US");
  const [ipCountry, setIpCountry] = useState<string>("US");
  const [ipCurrency, setIpCurrency] = useState<string>("USD");
  const [ratesPerInr, setRatesPerInr] = useState<Record<string, number>>(STATIC_FX_PER_INR);
  const [fxSource, setFxSource] = useState<string>("static-fallback");
  const [isManual, setIsManual] = useState<boolean>(false);

  useEffect(() => {
    let savedManual = false;
    let hasGpsCc = false;
    try {
      savedManual = window.localStorage.getItem(LS_KEY_MANUAL) === "1";
      const savedCur = window.localStorage.getItem(LS_KEY_CUR);
      const savedCc = window.localStorage.getItem(LS_KEY_CC);
      hasGpsCc = Boolean(savedCc);
      if (savedManual && savedCur) {
        setCurrency(normalizeCurrencyCode(savedCur, "USD"));
        if (savedCc) setCountryCode(savedCc.toUpperCase());
        setIsManual(true);
      } else if (savedCc && savedCur) {
        setCurrency(normalizeCurrencyCode(savedCur, "USD"));
        setCountryCode(savedCc.toUpperCase());
      }
    } catch {
      // ignore SSR/storage blocked
    }

    let cancelled = false;
    const applyFxPayload = (data: any) => {
      if (cancelled || !data) return;
      if (data.ratesPerInr) setRatesPerInr(data.ratesPerInr);
      if (data.source && data.source !== "static-fallback") setFxSource(String(data.source));

      const detCc = String(data.detectedCountry || "US").toUpperCase();
      const detCur = normalizeCurrencyCode(data.detectedCurrency, "USD");
      if (detCc !== "US") setIpCountry(detCc);
      if (detCur !== "USD") setIpCurrency(detCur);

      // Priority: Manual localStorage > GPS location > Cloudflare IP > USD fallback
      if (!savedManual && !hasGpsCc) {
        if (detCc !== "US") setCountryCode(detCc);
        if (detCur !== "USD") setCurrency(detCur);
      }
    };

    try {
      const cachedRaw = window.sessionStorage.getItem(SS_KEY_FX_CACHE);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && typeof cached.ts === "number" && Date.now() - cached.ts < FX_CACHE_TTL_MS) {
          applyFxPayload(cached.data);
          return () => {
            cancelled = true;
          };
        }
      }
    } catch {}

    const runFetch = () => {
      if (cancelled) return;
      fetch("/api/geo/fx?compact=1", { cache: "default" })
        .then((r) => r.json())
        .then((data) => {
          try {
            window.sessionStorage.setItem(SS_KEY_FX_CACHE, JSON.stringify({ ts: Date.now(), data }));
          } catch {}
          applyFxPayload(data);
        })
        .catch(() => {});
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (typeof win.requestIdleCallback === "function") {
        idleId = win.requestIdleCallback(runFetch, { timeout: 3000 });
      } else {
        runFetch();
      }
    }, 1800);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (idleId !== undefined) win.cancelIdleCallback?.(idleId);
    };
  }, []);

  const setManualCurrency = useCallback((currencyCode: string, explicitCc?: string) => {
    const cleanCur = normalizeCurrencyCode(currencyCode, "USD");
    const popularMatch = POPULAR_CURRENCIES.find((p) => p.code === cleanCur);
    const nextCc = (
      explicitCc ||
      popularMatch?.exampleCountryCode ||
      ALL_WORLD_COUNTRY_CURRENCIES().find((c) => c.currency === cleanCur)?.countryCode ||
      "US"
    ).toUpperCase();

    setCurrency(cleanCur);
    setCountryCode(nextCc);
    setIsManual(true);
    try {
      window.localStorage.setItem(LS_KEY_CUR, cleanCur);
      window.localStorage.setItem(LS_KEY_CC, nextCc);
      window.localStorage.setItem(LS_KEY_MANUAL, "1");
    } catch {}
  }, []);

  // Priority #2: GPS / ExactLocationPicker country updates currency ONLY if user hasn't manually pinned another currency
  const syncLocationCountry = useCallback(
    (rawCc: string) => {
      const cleanCc = String(rawCc || "").trim().toUpperCase();
      if (!cleanCc || cleanCc.length !== 2) return;
      const nextCur = resolveCurrencyForCountry(cleanCc, "USD");
      setCountryCode(cleanCc);
      if (!isManual) {
        setCurrency(nextCur);
        try {
          window.localStorage.setItem(LS_KEY_CC, cleanCc);
          window.localStorage.setItem(LS_KEY_CUR, nextCur);
        } catch {}
      }
    },
    [isManual]
  );

  const resetToAutoDetect = useCallback(() => {
    setIsManual(false);
    setCountryCode(ipCountry);
    setCurrency(ipCurrency);
    try {
      window.localStorage.removeItem(LS_KEY_MANUAL);
      window.localStorage.removeItem(LS_KEY_CC);
      window.localStorage.removeItem(LS_KEY_CUR);
    } catch {}
  }, [ipCountry, ipCurrency]);

  const convertAmount = useCallback(
    (amount: number, fromCurrency: string, toCurrency?: string) =>
      convertCurrency(amount, fromCurrency, toCurrency || currency, ratesPerInr),
    [currency, ratesPerInr]
  );

  const formatFromInr = useCallback(
    (amountInr: number, opts?: { compact?: boolean; decimals?: number }) =>
      formatConvertedMoney(amountInr, "INR", currency, ratesPerInr, opts),
    [currency, ratesPerInr]
  );

  const formatFromCurrency = useCallback(
    (
      amount: number,
      fromCurrency?: string | null,
      opts?: { compact?: boolean; decimals?: number }
    ) => formatConvertedMoney(amount, fromCurrency || "INR", currency, ratesPerInr, opts),
    [currency, ratesPerInr]
  );

  const formatDistance = useCallback(
    (km: number) => formatDistanceValue(km, countryCode, currency),
    [countryCode, currency]
  );

  // Keep DOM <link rel="alternate" hreflang="..."> dynamically synced with detected/selected user location
  useEffect(() => {
    if (typeof document === "undefined") return;
    const dynamicLocale = resolveHreflangCodeForLocation(countryCode, navigator?.language);
    const canonicalHref =
      document.querySelector('link[rel="canonical"]')?.getAttribute("href") ||
      `${window.location.origin}${window.location.pathname === "/" ? "" : window.location.pathname}`;

    document.querySelectorAll('link[data-dynamic-hreflang="1"]').forEach((el) => el.remove());
    if (!document.querySelector(`link[rel="alternate"][hreflang="${dynamicLocale}"]`)) {
      const link = document.createElement("link");
      link.rel = "alternate";
      link.hreflang = dynamicLocale;
      link.href = canonicalHref;
      link.setAttribute("data-dynamic-hreflang", "1");
      document.head.appendChild(link);
    }
  }, [countryCode]);

  const playbook = useMemo(() => getCountryPlaybook(countryCode), [countryCode]);
  const formatArea = useCallback((sqFt: number) => formatAreaValue(sqFt, countryCode), [countryCode]);
  const formatSpan = useCallback((feet: number) => formatLengthSpan(feet, countryCode), [countryCode]);

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      countryCode,
      symbol: currencySymbolFor(currency),
      ratesPerInr,
      fxSource,
      isManual,
      taxLabel: getTaxLabelForCountry(countryCode, currency),
      taxPct: getDefaultTaxPctForCountry(countryCode, currency),
      distanceUnit: getDistanceUnitForCountry(countryCode, currency),
      playbook,
      countryCurrencies: EMPTY_COUNTRIES,
      setManualCurrency,
      syncLocationCountry,
      resetToAutoDetect,
      convertAmount,
      formatFromInr,
      formatFromCurrency,
      formatDistance,
      formatArea,
      formatSpan,
    }),
    [
      currency,
      countryCode,
      ratesPerInr,
      fxSource,
      isManual,
      playbook,
      setManualCurrency,
      syncLocationCountry,
      resetToAutoDetect,
      convertAmount,
      formatFromInr,
      formatFromCurrency,
      formatDistance,
      formatArea,
      formatSpan,
    ]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
};

const FALLBACK_CTX: CurrencyContextValue = {
  currency: "USD",
  countryCode: "US",
  symbol: "$",
  ratesPerInr: STATIC_FX_PER_INR,
  fxSource: "static-fallback",
  isManual: false,
  taxLabel: "Est. Tax",
  taxPct: 7.5,
  distanceUnit: "mi",
  playbook: getCountryPlaybook("US"),
  countryCurrencies: [],
  setManualCurrency: () => {},
  syncLocationCountry: () => {},
  resetToAutoDetect: () => {},
  convertAmount: (a, f, t = "USD") => convertCurrency(a, f, t, STATIC_FX_PER_INR),
  formatFromInr: (a, opts) => formatMoney(convertCurrency(a, "INR", "USD", STATIC_FX_PER_INR), "USD", opts),
  formatFromCurrency: (a, f = "INR", opts) =>
    formatMoney(convertCurrency(a, f || "INR", "USD", STATIC_FX_PER_INR), "USD", opts),
  formatDistance: (km) => formatDistanceValue(km, "US", "USD"),
  formatArea: (sqFt) => formatAreaValue(sqFt, "US"),
  formatSpan: (feet) => formatLengthSpan(feet, "US"),
};

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  return ctx || FALLBACK_CTX;
}
