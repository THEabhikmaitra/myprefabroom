"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ALL_WORLD_COUNTRY_CURRENCIES,
  convertCurrency,
  formatConvertedMoney,
  formatDistanceValue,
  formatMoney,
  getDistanceUnitForCountry,
  getTaxLabelForCountry,
  normalizeCurrencyCode,
  POPULAR_CURRENCIES,
  resolveCurrencyForCountry,
  STATIC_FX_PER_INR,
} from "@/lib/currency/fxEngine";
import { currencySymbolFor } from "@/lib/geo/worldGeo";

const LS_KEY_CUR = "myprefab_pref_currency";
const LS_KEY_CC = "myprefab_pref_country";
const LS_KEY_MANUAL = "myprefab_pref_manual";

interface CurrencyContextValue {
  currency: string;
  countryCode: string;
  symbol: string;
  ratesPerInr: Record<string, number>;
  fxSource: string;
  isManual: boolean;
  taxLabel: string;
  distanceUnit: "mi" | "km";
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
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrency] = useState<string>("USD");
  const [countryCode, setCountryCode] = useState<string>("US");
  const [ipCountry, setIpCountry] = useState<string>("US");
  const [ipCurrency, setIpCurrency] = useState<string>("USD");
  const [ratesPerInr, setRatesPerInr] = useState<Record<string, number>>(STATIC_FX_PER_INR);
  const [fxSource, setFxSource] = useState<string>("static-fallback");
  const [isManual, setIsManual] = useState<boolean>(false);
  const [countryCurrencies, setCountryCurrencies] = useState<
    Array<{ code: string; name: string; flag: string; currency: string }>
  >([]);

  useEffect(() => {
    let savedManual = false;
    try {
      savedManual = window.localStorage.getItem(LS_KEY_MANUAL) === "1";
      const savedCur = window.localStorage.getItem(LS_KEY_CUR);
      const savedCc = window.localStorage.getItem(LS_KEY_CC);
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
    fetch("/api/geo/fx", { cache: "default" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled || !data) return;
        if (data.ratesPerInr) setRatesPerInr(data.ratesPerInr);
        if (data.source) setFxSource(String(data.source));
        if (Array.isArray(data.countryCurrencies)) setCountryCurrencies(data.countryCurrencies);

        const detCc = String(data.detectedCountry || "US").toUpperCase();
        const detCur = normalizeCurrencyCode(data.detectedCurrency, "USD");
        setIpCountry(detCc);
        setIpCurrency(detCur);

        // Priority: Manual localStorage > GPS location > Cloudflare IP > USD fallback
        if (!savedManual) {
          let hasGpsCc = false;
          try {
            hasGpsCc = Boolean(window.localStorage.getItem(LS_KEY_CC));
          } catch {}
          if (!hasGpsCc) {
            setCountryCode(detCc);
            setCurrency(detCur);
          }
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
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

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      countryCode,
      symbol: currencySymbolFor(currency),
      ratesPerInr,
      fxSource,
      isManual,
      taxLabel: getTaxLabelForCountry(countryCode, currency),
      distanceUnit: getDistanceUnitForCountry(countryCode, currency),
      countryCurrencies,
      setManualCurrency,
      syncLocationCountry,
      resetToAutoDetect,
      convertAmount,
      formatFromInr,
      formatFromCurrency,
      formatDistance,
    }),
    [
      currency,
      countryCode,
      ratesPerInr,
      fxSource,
      isManual,
      countryCurrencies,
      setManualCurrency,
      syncLocationCountry,
      resetToAutoDetect,
      convertAmount,
      formatFromInr,
      formatFromCurrency,
      formatDistance,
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
  distanceUnit: "mi",
  countryCurrencies: [],
  setManualCurrency: () => {},
  syncLocationCountry: () => {},
  resetToAutoDetect: () => {},
  convertAmount: (a, f, t = "USD") => convertCurrency(a, f, t, STATIC_FX_PER_INR),
  formatFromInr: (a, opts) => formatMoney(convertCurrency(a, "INR", "USD", STATIC_FX_PER_INR), "USD", opts),
  formatFromCurrency: (a, f = "INR", opts) =>
    formatMoney(convertCurrency(a, f || "INR", "USD", STATIC_FX_PER_INR), "USD", opts),
  formatDistance: (km) => formatDistanceValue(km, "US", "USD"),
};

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  return ctx || FALLBACK_CTX;
}
