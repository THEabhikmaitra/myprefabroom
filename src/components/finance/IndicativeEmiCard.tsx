"use client";

import React, { useMemo, useState } from "react";
import { Building2, ChevronDown, Home, Landmark, ShieldAlert, Store } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import type { BuyerSegmentKey } from "@/lib/global/countryPlaybook";

export function calculateMonthlyEmi(principal: number, aprPct: number, months: number): number {
  const safeP = Math.max(0, Number(principal) || 0);
  const safeM = Math.max(1, Math.round(Number(months) || 36));
  const r = Math.max(0, Number(aprPct) || 0) / 100 / 12;
  if (r === 0) return Math.round(safeP / safeM);
  const factor = Math.pow(1 + r, safeM);
  return Math.round((safeP * r * factor) / (factor - 1));
}

export const IndicativeEmiCard: React.FC<{
  amountInr: number;
  defaultSegment?: BuyerSegmentKey;
  onRequestLoan?: (info: { segment: BuyerSegmentKey; tenureMonths: number; aprPct: number; estMonthlyInr: number }) => void;
  compact?: boolean;
}> = ({ amountInr, defaultSegment = "RESIDENTIAL", onRequestLoan, compact = false }) => {
  const { playbook, formatFromInr } = useCurrency();
  const [segment, setSegment] = useState<BuyerSegmentKey>(defaultSegment);
  const [tenureMonths, setTenureMonths] = useState<number>(36);
  const [aprPct, setAprPct] = useState<number>(11);
  const [showDetails, setShowDetails] = useState(false);

  const monthlyInr = useMemo(
    () => calculateMonthlyEmi(amountInr, aprPct, tenureMonths),
    [amountInr, aprPct, tenureMonths]
  );

  const loanFit = playbook.loanBySegment[segment];

  const segments: Array<{ id: BuyerSegmentKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "RESIDENTIAL", label: "Home / Yard", icon: Home },
    { id: "COMMERCIAL", label: "Shop / Office", icon: Store },
    { id: "HOSPITALITY_CLINIC", label: "Resort / Clinic", icon: Building2 },
  ];

  return (
    <section
      aria-label="Indicative monthly EMI helper"
      className={`rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3.5 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <Landmark className="w-4 h-4 text-emerald-700" />
            <span>Est. Monthly Plan ({playbook.countryCode})</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">
            Indicative only · Pick how you will use this room
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xl font-black font-mono text-emerald-800">
            ~{formatFromInr(monthlyInr)}
            <span className="text-xs font-semibold text-slate-600">/mo</span>
          </div>
          <div className="text-[10px] text-slate-600 font-mono">
            {tenureMonths}m @ {aprPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Buyer Purpose Radios (3 options -> visible radio pills) */}
      <fieldset className="space-y-1.5">
        <legend className="text-[11px] font-bold text-slate-700">Purpose (Matches Loan Fit)</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {segments.map((seg) => {
            const Icon = seg.icon;
            const checked = segment === seg.id;
            return (
              <label
                key={seg.id}
                className={`min-h-[44px] px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer transition text-center ${
                  checked
                    ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="emiBuyerSegment"
                  checked={checked}
                  onChange={() => setSegment(seg.id)}
                  className="sr-only"
                />
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{seg.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Plain Matching Credit Fit (Low-Text) */}
      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-1">
        <div className="font-bold text-slate-900">Best Fit: {loanFit.shortTitle}</div>
        <div className="text-[11px] text-slate-700">{loanFit.fitLine}</div>
      </div>

      {/* Tenure & APR Controls */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-[11px] font-semibold text-slate-700">Months:</span>
          <div className="flex gap-1">
            {[12, 24, 36, 48, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTenureMonths(m)}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-mono font-bold border transition ${
                  tenureMonths === m
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "bg-white border-slate-300 text-slate-700"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-600">
            <label htmlFor="indicative-apr-range" className="font-semibold">
              Est. Interest Rate
            </label>
            <span className="font-mono font-bold text-slate-900">{aprPct.toFixed(1)}% / yr</span>
          </div>
          <input
            id="indicative-apr-range"
            type="range"
            min={7}
            max={20}
            step={0.5}
            value={aprPct}
            onChange={(e) => setAprPct(Number(e.target.value))}
            className="w-full accent-emerald-700"
          />
        </div>
      </div>

      {onRequestLoan && (
        <button
          type="button"
          onClick={() =>
            onRequestLoan({
              segment,
              tenureMonths,
              aprPct,
              estMonthlyInr: monthlyInr,
            })
          }
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition"
        >
          Check Partner Loan Options →
        </button>
      )}

      {/* Expandable Regulatory & Collateral Reality */}
      <div className="pt-1 border-t border-slate-100">
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((v) => !v)}
          className="w-full flex items-center justify-between text-[11px] font-semibold text-slate-600 hover:text-slate-900 py-1"
        >
          <span className="inline-flex items-center gap-1">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
            <span>Loan Rules &amp; Disclaimer</span>
          </span>
          <ChevronDown className={`w-3.5 h-3.5 transition ${showDetails ? "rotate-180" : ""}`} />
        </button>
        {showDetails && (
          <div className="mt-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] text-slate-700 space-y-1.5 leading-relaxed">
            <p>{loanFit.caveatLine}</p>
            <p>
              <strong>Lender Underwriting:</strong> {playbook.financialRegulator}. Regulated partners review income/cash flow + credit score — not guaranteed approval.
            </p>
            <p>
              <strong>No Direct Lending:</strong> MyPrefabRoom prepares standardized BOM specs &amp; routes inquiries only; it never issues or collects loans.
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
