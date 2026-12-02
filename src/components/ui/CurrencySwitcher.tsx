"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Globe, RotateCcw } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { ALL_WORLD_COUNTRY_CURRENCIES, POPULAR_CURRENCIES } from "@/lib/currency/fxEngine";

interface CurrencySwitcherProps {
  compact?: boolean;
  align?: "left" | "right";
  variant?: "pill" | "rail";
  onOpenChange?: (open: boolean) => void;
}

export const CurrencySwitcher: React.FC<CurrencySwitcherProps> = ({
  compact = false,
  align = "right",
  variant = "pill",
  onOpenChange,
}) => {
  const {
    currency,
    countryCode,
    symbol,
    isManual,
    setManualCurrency,
    resetToAutoDetect,
  } = useCurrency();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [railPos, setRailPos] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;
  const panelId = useId();
  const isRail = variant === "rail";

  // Build searchable world country list lazily only when dropdown is opened
  const countryCurrencies = useMemo(() => {
    if (!open) return [];
    return ALL_WORLD_COUNTRY_CURRENCIES().map((c) => ({
      code: c.countryCode,
      name: c.countryName,
      flag: c.flag,
      currency: c.currency,
    }));
  }, [open]);

  useEffect(() => {
    onOpenChangeRef.current?.(open);
  }, [open]);

  // Clamp fixed rail popover inside viewport bounds on open and resize
  useEffect(() => {
    if (!open || !isRail) {
      setRailPos(null);
      return;
    }

    const updatePos = () => {
      const btn = triggerRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const panelHeight = panelRef.current?.offsetHeight ?? 360;
      const pad = 12;
      const left = Math.round(rect.right + 10);
      const maxTop = Math.max(pad, window.innerHeight - panelHeight - pad);
      const top = Math.round(Math.max(pad, Math.min(rect.top - 12, maxTop)));
      setRailPos({ top, left });
    };

    const rafId = requestAnimationFrame(updatePos);
    window.addEventListener("resize", updatePos);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updatePos);
    };
  }, [open, isRail]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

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
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={isRail ? `${currency} — Select Currency & Region (${countryCode})` : undefined}
        title={`Select Currency & Region (${currency} / ${countryCode})`}
        className={
          isRail
            ? `w-9 h-9 sm:w-10 sm:h-10 flex flex-col items-center justify-center gap-0.5 rounded-xl transition ${
                open
                  ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                  : "text-slate-800 hover:bg-slate-100"
              }`
            : `inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition ${
                compact ? "px-2 py-1.5 text-[11px]" : "px-2.5 py-2 text-xs"
              }`
        }
      >
        {isRail ? (
          <>
            <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="font-mono text-[9px] font-black leading-none text-slate-800">
              {currency}
            </span>
          </>
        ) : (
          <>
            <Globe className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span className="sr-only">Currency: </span>
            <span className="font-mono">{currency}</span>
            <span className="text-slate-600 font-normal hidden sm:inline">({symbol.trim()})</span>
            <span className="sr-only"> ({countryCode})</span>
          </>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div
            ref={panelRef}
            id={panelId}
            style={isRail && railPos ? { top: `${railPos.top}px`, left: `${railPos.left}px` } : undefined}
            className={`${
              isRail
                ? "fixed z-50 w-[min(18rem,calc(100vw-5.25rem))] max-h-[calc(100dvh-1.5rem)] overflow-y-auto"
                : `absolute ${align === "left" ? "left-0" : "right-0"} top-full mt-1.5 w-72 z-50`
            } bg-white border border-slate-300 rounded-2xl shadow-2xl p-3 space-y-2.5 text-xs text-slate-900`}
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
              id={`${panelId}-search`}
              name="currencySearch"
              type="search"
              aria-label="Search country or currency"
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
