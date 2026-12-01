"use client";

import React, { useMemo, useState } from "react";
import { Globe, RotateCcw } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { POPULAR_CURRENCIES } from "@/lib/currency/fxEngine";

export const CurrencySwitcher: React.FC<{ compact?: boolean; align?: "left" | "right" }> = ({
  compact = false,
  align = "right",
}) => {
  const {
    currency,
    countryCode,
    symbol,
    isManual,
    countryCurrencies,
    setManualCurrency,
    resetToAutoDetect,
  } = useCurrency();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = countryCurrencies;
    if (!q) return list.slice(0, 45);
    return list
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.currency.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [countryCurrencies, search]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Select Currency & Region (${currency} / ${countryCode})`}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition ${
          compact ? "px-2 py-1.5 text-[11px]" : "px-2.5 py-2 text-xs"
        }`}
      >
        <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <span className="sr-only">Currency: </span>
        <span className="font-mono">{currency}</span>
        <span className="text-slate-600 font-normal hidden sm:inline">({symbol.trim()})</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className={`absolute ${
              align === "left" ? "left-0" : "right-0"
            } top-full mt-1.5 w-72 bg-white border border-slate-300 rounded-2xl shadow-2xl p-3 z-50 space-y-2.5 text-xs text-slate-900`}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <span className="font-bold text-slate-900">Currency &amp; Region</span>
              {isManual ? (
                <button
                  type="button"
                  onClick={() => {
                    resetToAutoDetect();
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Auto-Detect (IP/GPS)</span>
                </button>
              ) : (
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  Auto ({countryCode})
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1">
              {POPULAR_CURRENCIES.slice(0, 9).map((p) => (
                <button
                  key={p.code}
                  type="button"
                  onClick={() => {
                    setManualCurrency(p.code, p.exampleCountryCode);
                    setOpen(false);
                  }}
                  className={`px-2 py-1.5 rounded-lg border text-left font-mono text-[10px] font-bold flex items-center justify-between transition ${
                    currency === p.code
                      ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                      : "bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800"
                  }`}
                >
                  <span>{p.flag} {p.code}</span>
                </button>
              ))}
            </div>

            <input
              type="search"
              placeholder="Search country or currency (e.g. Germany, AED)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-300 text-[11px] text-slate-900 placeholder:text-slate-400"
            />

            <div className="max-h-40 overflow-y-auto space-y-1">
              {filteredCountries.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setManualCurrency(c.currency, c.code);
                    setOpen(false);
                  }}
                  className={`w-full px-2 py-1.5 rounded-lg text-left text-[11px] flex items-center justify-between hover:bg-slate-100 transition ${
                    countryCode === c.code ? "bg-cyan-50 text-cyan-900 font-bold" : "text-slate-700"
                  }`}
                >
                  <span className="truncate">
                    {c.flag} {c.name}
                  </span>
                  <span className="font-mono font-bold text-slate-600 shrink-0 ml-2">
                    {c.currency}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
