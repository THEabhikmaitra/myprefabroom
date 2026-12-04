"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Box, Check, Layers, ShieldCheck, Sparkles, X } from "lucide-react";
import { PresetSchematicThumb } from "@/components/floorplans/PresetSchematicCard";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { calculateMonthlyEmi } from "@/components/finance/IndicativeEmiCard";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { QuickSiteCheckModal } from "@/components/feasibility/QuickSiteCheckModal";

export interface FloorplanCatalogItem {
  code: string;
  title: string;
  subtitle: string;
  sizeLabel: string;
  badge: string;
  sector: string;
  footprintSqFt: number;
  stories: 1 | 2;
  wallInsulation: string;
  frameSteelSpec: string;
  transportMode: string;
  cabinsCount: number;
  hasSolar: boolean;
  hasWashroom: boolean;
  totalInr: number;
  itemsCount: number;
}

type IntentChipId =
  | "ALL"
  | "BUDGET"
  | "HOT_ROOF"
  | "QUICK_SETUP"
  | "NARROW_LANE"
  | "RESORT_STAY"
  | "OFFICE_SHOP";

const INTENT_CHIPS: Array<{ id: IntentChipId; label: string }> = [
  { id: "ALL", label: "All Blueprints" },
  { id: "BUDGET", label: "Budget Friendly" },
  { id: "HOT_ROOF", label: "Cool for Hot Roofs" },
  { id: "QUICK_SETUP", label: "Quick 1-Day Setup" },
  { id: "NARROW_LANE", label: "Narrow Street OK" },
  { id: "OFFICE_SHOP", label: "Shop & Office" },
  { id: "RESORT_STAY", label: "Resort & Guest" },
];

export function mapComfortOutcome(fp: FloorplanCatalogItem): { heatBadge: string; accessBadge: string } {
  const ins = fp.wallInsulation.toLowerCase();
  const tr = fp.transportMode.toLowerCase();
  const heatBadge = ins.includes("75mm") || ins.includes("canopy")
    ? "Cool in 45°C Heat · Rainproof"
    : ins.includes("acoustic")
    ? "Quiet & Insulated · Rainproof"
    : "Cool Insulated · Leak-Sealed";
  const accessBadge = tr.includes("flat-pack") || tr.includes("knock-down") || tr.includes("bolt")
    ? "Fits Small Street (Flat-Pack)"
    : "Quick Truck Drop";
  return { heatBadge, accessBadge };
}

export const FloorplansCatalogClient: React.FC<{ items: FloorplanCatalogItem[] }> = ({ items }) => {
  const { formatFromInr, formatArea, playbook } = useCurrency();

  const [selectedSector, setSelectedSector] = useState<string>("All");
  const [selectedIntent, setSelectedIntent] = useState<IntentChipId>("ALL");
  const [compareCodes, setCompareCodes] = useState<string[]>([]);
  const [siteCheckItem, setSiteCheckItem] = useState<FloorplanCatalogItem | null>(null);

  const sectors = ["All", "Residential", "Commercial", "Hospitality", "Institutional", "Industrial"];

  const filtered = useMemo(() => {
    return items.filter((fp) => {
      if (selectedSector !== "All" && fp.sector.toLowerCase() !== selectedSector.toLowerCase()) {
        return false;
      }
      if (selectedIntent === "BUDGET" && fp.totalInr > 460000) return false;
      if (
        selectedIntent === "HOT_ROOF" &&
        !fp.wallInsulation.toLowerCase().includes("75mm") &&
        !fp.code.includes("terrace") &&
        !fp.code.includes("rooftop") &&
        !fp.code.includes("glamping")
      ) {
        return false;
      }
      if (selectedIntent === "QUICK_SETUP" && (fp.stories > 1 || fp.cabinsCount > 1)) return false;
      if (
        selectedIntent === "NARROW_LANE" &&
        !fp.transportMode.toLowerCase().includes("flat-pack") &&
        !fp.transportMode.toLowerCase().includes("knock-down") &&
        !fp.transportMode.toLowerCase().includes("bolt")
      ) {
        return false;
      }
      if (
        selectedIntent === "OFFICE_SHOP" &&
        fp.sector !== "Commercial" &&
        fp.sector !== "Industrial"
      ) {
        return false;
      }
      if (
        selectedIntent === "RESORT_STAY" &&
        fp.sector !== "Hospitality" &&
        !fp.code.includes("guest") &&
        !fp.code.includes("terrace")
      ) {
        return false;
      }
      return true;
    });
  }, [items, selectedSector, selectedIntent]);

  const toggleCompare = (code: string) => {
    setCompareCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev.slice(-2), code]
    );
  };

  const comparedItems = useMemo(
    () => items.filter((i) => compareCodes.includes(i.code)),
    [items, compareCodes]
  );

  return (
    <div className="space-y-6">
      {/* Picked For You — Plain Layman Filter Bar */}
      <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-extrabold text-slate-900 inline-flex items-center gap-1 mr-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
            <span>Picked For You:</span>
          </span>
          {INTENT_CHIPS.map((chip) => {
            const active = selectedIntent === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedIntent(chip.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-full font-bold border transition ${
                  active
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:border-emerald-400"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-2 border-t border-slate-100">
          <span className="font-semibold text-slate-600 mr-1">Sector:</span>
          {sectors.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSelectedSector(sec)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition ${
                selectedSector === sec
                  ? "bg-cyan-700 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {sec}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3 text-xs">
          <Layers className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="font-bold text-slate-900 text-sm">No floorplans match that filter</div>
          <button
            type="button"
            onClick={() => {
              setSelectedIntent("ALL");
              setSelectedSector("All");
            }}
            className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold"
          >
            Show All {items.length} Floorplans
          </button>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((fp) => {
            const { heatBadge, accessBadge } = mapComfortOutcome(fp);
            const allInMin = Math.round(fp.totalInr * 0.96);
            const allInMax = Math.round(fp.totalInr * 1.12);
            const estEmiInr = calculateMonthlyEmi(fp.totalInr, 11, 36);
            const isCompared = compareCodes.includes(fp.code);

            return (
              <article
                key={fp.code}
                className="lazy-card-item rounded-3xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between shadow-sm hover:border-emerald-400 transition"
              >
                <div>
                  <Link href={`/floorplans/${encodeURIComponent(fp.code)}`} prefetch={false} className="block">
                    <PresetSchematicThumb
                      title={fp.title}
                      sizeLabel={formatArea(fp.footprintSqFt)}
                      sector={fp.sector}
                      cabinsCount={fp.cabinsCount}
                      stories={fp.stories}
                      hasSolar={fp.hasSolar}
                      hasWashroom={fp.hasWashroom}
                    />
                  </Link>

                  <div className="p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-bold">
                        {fp.sector} · {fp.badge}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleCompare(fp.code)}
                        aria-pressed={isCompared}
                        className={`px-2 py-0.5 rounded-full border font-bold text-[10px] inline-flex items-center gap-1 ${
                          isCompared
                            ? "bg-emerald-700 border-emerald-700 text-white"
                            : "bg-slate-50 border-slate-300 text-slate-700 hover:border-emerald-500"
                        }`}
                      >
                        {isCompared && <Check className="w-3 h-3" />}
                        <span>{isCompared ? "Comparing" : "+ Compare"}</span>
                      </button>
                    </div>

                    <div>
                      <h2 className="font-extrabold text-slate-900 text-base leading-snug">
                        <Link
                          href={`/floorplans/${encodeURIComponent(fp.code)}`}
                          prefetch={false}
                          className="hover:text-emerald-700"
                        >
                          {fp.title}
                        </Link>
                      </h2>
                      <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">{fp.subtitle}</p>
                    </div>

                    {/* Plain Landed Range + EMI */}
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>Est. Site-Ready Total</span>
                        <span className="font-mono text-emerald-800 font-bold">~{formatFromInr(estEmiInr)}/mo</span>
                      </div>
                      <div className="font-mono font-extrabold text-sm text-slate-900">
                        <ConvertedPrice amount={allInMin} compact /> – <ConvertedPrice amount={allInMax} compact />
                      </div>
                    </div>

                    {/* 2 Layman Outcome Badges */}
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-900 font-semibold inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 shrink-0" />
                        <span>{heatBadge}</span>
                      </span>
                      <span className="px-2.5 py-1 rounded-xl bg-slate-100 text-slate-800 font-semibold">
                        {accessBadge}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSiteCheckItem(fp)}
                    className="font-bold text-cyan-800 hover:underline inline-flex items-center gap-1"
                  >
                    <span>20s Site Check</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <Link
                    href={`/?preset=${encodeURIComponent(fp.code)}`}
                    prefetch={false}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>Open in 3D</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Compact Sticky Compare Bar */}
      {comparedItems.length >= 2 && (
        <aside
          aria-label="Compare selected blueprints"
          className="sticky bottom-3 z-20 p-4 rounded-3xl bg-white/95 backdrop-blur-md border-2 border-emerald-500 shadow-2xl space-y-3"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-slate-900">
              Comparing {comparedItems.length} Floorplans ({playbook.countryCode})
            </span>
            <button
              type="button"
              onClick={() => setCompareCodes([])}
              className="text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 font-semibold"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600">
                  <th className="py-1.5 pr-3">Blueprint</th>
                  <th className="py-1.5 px-2">Area</th>
                  <th className="py-1.5 px-2">Site-Ready Est.</th>
                  <th className="py-1.5 px-2">Est. Monthly</th>
                  <th className="py-1.5 pl-2">Street Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {comparedItems.map((c) => {
                  const { accessBadge } = mapComfortOutcome(c);
                  return (
                    <tr key={c.code}>
                      <td className="py-2 pr-3 font-bold text-slate-900">
                        <Link href={`/floorplans/${encodeURIComponent(c.code)}`} className="hover:underline">
                          {c.title}
                        </Link>
                      </td>
                      <td className="py-2 px-2 font-mono">{formatArea(c.footprintSqFt)}</td>
                      <td className="py-2 px-2 font-mono font-bold text-emerald-800">
                        {formatFromInr(Math.round(c.totalInr * 0.96), { compact: true })}–
                        {formatFromInr(Math.round(c.totalInr * 1.12), { compact: true })}
                      </td>
                      <td className="py-2 px-2 font-mono text-cyan-800">
                        ~{formatFromInr(calculateMonthlyEmi(c.totalInr, 11, 36))}/mo
                      </td>
                      <td className="py-2 pl-2 text-slate-700">{accessBadge}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </aside>
      )}

      {siteCheckItem && (
        <QuickSiteCheckModal
          isOpen={Boolean(siteCheckItem)}
          onClose={() => setSiteCheckItem(null)}
          presetCode={siteCheckItem.code}
          presetTitle={siteCheckItem.title}
          baseCostInr={siteCheckItem.totalInr}
          cabinSize={siteCheckItem.footprintSqFt >= 300 ? "40FT" : "20FT"}
          defaultSegment={
            siteCheckItem.sector === "Hospitality" || siteCheckItem.sector === "Institutional"
              ? "HOSPITALITY_CLINIC"
              : siteCheckItem.sector === "Commercial" || siteCheckItem.sector === "Industrial"
              ? "COMMERCIAL"
              : "RESIDENTIAL"
          }
        />
      )}
    </div>
  );
};
