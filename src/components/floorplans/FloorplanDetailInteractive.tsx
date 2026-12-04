"use client";

import React, { useState } from "react";
import { ChevronDown, CheckCircle2, ShieldCheck, Truck } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { IndicativeEmiCard } from "@/components/finance/IndicativeEmiCard";
import { QuickSiteCheckModal } from "@/components/feasibility/QuickSiteCheckModal";
import type { BuyerSegmentKey } from "@/lib/global/countryPlaybook";

export const FloorplanDetailInteractive: React.FC<{
  presetCode: string;
  presetTitle: string;
  baseTotalInr: number;
  footprintSqFt: number;
  sector: string;
  wallInsulation?: string;
  frameSteelSpec?: string;
  transportMode?: string;
  idealUses?: string[];
}> = ({
  presetCode,
  presetTitle,
  baseTotalInr,
  footprintSqFt,
  sector,
  wallInsulation,
  frameSteelSpec,
  transportMode,
  idealUses,
}) => {
  const { countryCode, playbook, formatFromInr, formatArea } = useCurrency();
  const [qty, setQty] = useState<number>(1);
  const [mode, setMode] = useState<"BUY" | "LEASE">("BUY");
  const [showTechSpecs, setShowTechSpecs] = useState(false);
  const [showSiteModal, setShowSiteModal] = useState(false);

  const fleetDiscount = qty >= 5 ? 0.08 : qty >= 3 ? 0.05 : 0;
  const effectiveTotalInr = Math.round(baseTotalInr * qty * (1 - fleetDiscount));
  const estAllInMin = Math.round(effectiveTotalInr * 0.96);
  const estAllInMax = Math.round(effectiveTotalInr * 1.12);
  const estMonthlyLeaseInr = Math.round(effectiveTotalInr * 0.032);

  const defaultSegment: BuyerSegmentKey =
    sector === "Hospitality" || sector === "Institutional"
      ? "HOSPITALITY_CLINIC"
      : sector === "Commercial" || sector === "Industrial"
      ? "COMMERCIAL"
      : "RESIDENTIAL";

  return (
    <div className="space-y-4">
      {/* Quick Buy vs Lease + Multi-Unit Quantity Selector */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {mode === "BUY" ? "Est. Site-Ready Range" : "Est. Monthly Lease (B2B)"}
            </div>
            <div className="text-2xl font-black font-mono text-emerald-800">
              {mode === "BUY" ? (
                <>
                  {formatFromInr(estAllInMin)} – {formatFromInr(estAllInMax)}
                </>
              ) : (
                <>~{formatFromInr(estMonthlyLeaseInr)}/mo</>
              )}
            </div>
            <div className="text-[11px] text-slate-600">
              Area: {formatArea(footprintSqFt * qty)} · {playbook.taxLabel} &amp; crane vary by {playbook.postalLabel}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode("BUY")}
                className={`px-3 py-1 rounded-lg transition ${
                  mode === "BUY" ? "bg-emerald-700 text-white" : "text-slate-700"
                }`}
              >
                Buy Outright
              </button>
              <button
                type="button"
                onClick={() => setMode("LEASE")}
                className={`px-3 py-1 rounded-lg transition ${
                  mode === "LEASE" ? "bg-emerald-700 text-white" : "text-slate-700"
                }`}
              >
                Rent / Lease
              </button>
            </div>
            <div className="flex items-center gap-1 text-[11px]">
              <span className="text-slate-600 font-semibold">Units:</span>
              {[1, 3, 5].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQty(q)}
                  className={`px-2.5 py-1 rounded-lg font-mono font-bold border ${
                    qty === q
                      ? "bg-cyan-700 border-cyan-700 text-white"
                      : "bg-white border-slate-300 text-slate-700"
                  }`}
                >
                  {q}x{q >= 3 ? " (-" + (q >= 5 ? "8" : "5") + "%)" : ""}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 1-Tap 20s Site Check CTA */}
        <button
          type="button"
          onClick={() => setShowSiteModal(true)}
          className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-cyan-700 hover:bg-cyan-800 text-white font-extrabold text-sm flex items-center justify-center gap-2 transition shadow-sm"
        >
          <Truck className="w-4 h-4" />
          <span>Run 20-Second Site &amp; Crane Check ({countryCode})</span>
        </button>

        {/* 3 Layman Readiness Ticks */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {playbook.buyerPermitTicks.map((tick) => (
            <div
              key={tick}
              className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span>{tick}</span>
            </div>
          ))}
        </div>

        {/* Expandable Technical Details */}
        <div className="pt-1 border-t border-slate-100">
          <button
            type="button"
            aria-expanded={showTechSpecs}
            onClick={() => setShowTechSpecs((v) => !v)}
            className="w-full flex items-center justify-between text-xs font-bold text-slate-700 hover:text-slate-900 py-1"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Engineering Specs &amp; Permit Notes ({countryCode})</span>
            </span>
            <ChevronDown className={`w-4 h-4 transition ${showTechSpecs ? "rotate-180" : ""}`} />
          </button>
          {showTechSpecs && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {wallInsulation && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600">Insulation Core</div>
                  <div className="font-bold text-slate-900">{wallInsulation}</div>
                </div>
              )}
              {frameSteelSpec && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600">Steel Structure</div>
                  <div className="font-bold text-slate-900">{frameSteelSpec}</div>
                </div>
              )}
              {transportMode && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600">Delivery Mode</div>
                  <div className="font-bold text-slate-900">{transportMode}</div>
                </div>
              )}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] font-semibold text-slate-600">Local Rules &amp; Classification</div>
                <div className="font-medium text-slate-800">{playbook.buyerPermitDetail}</div>
              </div>
              {idealUses && idealUses.length > 0 && (
                <div className="sm:col-span-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold text-slate-600">Best Use Cases</div>
                  <div className="font-medium text-slate-900">{idealUses.join(" · ")}</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Indicative EMI Helper Card */}
      <IndicativeEmiCard
        amountInr={effectiveTotalInr}
        defaultSegment={defaultSegment}
        onRequestLoan={() => setShowSiteModal(true)}
      />

      <QuickSiteCheckModal
        isOpen={showSiteModal}
        onClose={() => setShowSiteModal(false)}
        presetCode={presetCode}
        presetTitle={presetTitle}
        baseCostInr={effectiveTotalInr}
        cabinSize={footprintSqFt >= 300 ? "40FT" : "20FT"}
        defaultSegment={defaultSegment}
      />
    </div>
  );
};
