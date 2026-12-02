"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { formatLocalizedCatalogInr, getGeoMarketProfile } from "@/lib/seoEngine/geoPricing";

type GoalType = "OFFICE" | "TERRACE" | "ADU" | "CAFE";
type ConstraintType = "GROUND_WIDE" | "ROOFTOP" | "NARROW_WIRES" | "BUDGET_USED";

export const InteractiveDecisionWizard: React.FC<{ targetGeo?: string }> = ({ targetGeo = "GLOBAL" }) => {
  const [goal, setGoal] = useState<GoalType>("OFFICE");
  const [constraint, setConstraint] = useState<ConstraintType>("GROUND_WIDE");

  const recommendation = useMemo(() => {
    const market = getGeoMarketProfile(targetGeo);
    const size = goal === "ADU" ? "40ft Dual-Zone Studio (320 sq ft)" : "20ft Modular Unit (160 sq ft)";
    const condition = constraint === "BUDGET_USED" ? "Factory Refurbished (-38% cost)" : "Brand New Insulated Steel";
    const delivery =
      constraint === "NARROW_WIRES" || constraint === "ROOFTOP"
        ? "Knock-Down Flat-Pack Assembly"
        : market.isIndia
        ? "Ready-Built Trailer + Hydra Crane"
        : "Ready-Built Flatbed + Crane Set";
    const insulation =
      constraint === "ROOFTOP" || goal === "ADU"
        ? "75mm PUF + Sloped Fly-Roof Canopy (-6 to 9°C)"
        : "50mm High-Density PUF + Acoustic DGU Glass";
    const presetSlug =
      goal === "TERRACE" || constraint === "ROOFTOP"
        ? "terrace-room"
        : goal === "ADU"
        ? "guest-suite"
        : goal === "CAFE"
        ? "cafe-shop"
        : "garden-studio";

    const alert =
      constraint === "ROOFTOP"
        ? "Verify structural load engineering & steel I-beam spreaders across primary bearing beams."
        : constraint === "NARROW_WIRES"
        ? "Measure minimum gate/alley width before dispatch; bolted flat-pack avoids overhead cable crane hazards."
        : constraint === "BUDGET_USED"
        ? "Audit bottom corner steel channels, floor sub-deck integrity, and roof weld seams before pickup."
        : market.countryCode === "GB"
        ? "Check UK Class E Permitted Development bounds (2.5m max height within 2m of boundaries)."
        : market.countryCode === "AU"
        ? "Confirm council CDC/exempt shed square-meter limits and BAL bushfire/wind ratings."
        : market.isIndia
        ? "Verify plot setback, housing society NOC if terraced, and municipal crane access."
        : "Check local city/county setback lines (typically 4–5 ft backyard clearance) and utility permits.";

    const [lowInr, highInr] =
      goal === "ADU"
        ? [580000, 920000]
        : constraint === "BUDGET_USED"
        ? [210000, 340000]
        : constraint === "ROOFTOP"
        ? [380000, 560000]
        : [310000, 480000];

    const localizedRange = `${formatLocalizedCatalogInr(lowInr, targetGeo, { compact: true })} – ${formatLocalizedCatalogInr(
      highInr,
      targetGeo,
      { compact: true }
    )} (${market.currency})`;

    return { size, condition, delivery, insulation, presetSlug, alert, localizedRange };
  }, [goal, constraint, targetGeo]);

  return (
    <section
      id="decision-wizard"
      className="my-8 p-5 sm:p-6 rounded-3xl bg-white border border-cyan-500/35 space-y-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold text-slate-900">
          Interactive Prefab Room Selector (Get Instant Spec Match)
        </h2>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold">
          Zero Sign-Up Tool
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2">
          <p className="font-bold text-slate-700">1. What are you building?</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["OFFICE", "Backyard WFH Office"],
                ["TERRACE", "Rooftop Extra Room"],
                ["ADU", "Guest / Granny ADU"],
                ["CAFE", "Shop / Garden Cafe"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setGoal(id)}
                className={`p-2.5 rounded-xl border text-left font-semibold transition ${
                  goal === id
                    ? "bg-emerald-50 border-emerald-500 text-slate-900"
                    : "bg-slate-50 border-slate-300 text-slate-800 hover:border-emerald-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-bold text-slate-700">2. What is your site constraint?</p>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["GROUND_WIDE", "Wide Road & Open Lawn"],
                ["ROOFTOP", "Existing Roof Terrace"],
                ["NARROW_WIRES", "Narrow <12ft Lane / Wires"],
                ["BUDGET_USED", "Lowest Budget (Refurb)"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setConstraint(id)}
                className={`p-2.5 rounded-xl border text-left font-semibold transition ${
                  constraint === id
                    ? "bg-cyan-50 border-cyan-500 text-slate-900"
                    : "bg-slate-50 border-slate-300 text-slate-800 hover:border-cyan-500 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <dt className="text-[10px] text-slate-600 uppercase">Recommended Size</dt>
            <dd className="font-bold text-slate-900 mt-0.5">{recommendation.size}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-slate-600 uppercase">Delivery Mode</dt>
            <dd className="font-bold text-cyan-800 mt-0.5">{recommendation.delivery}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-slate-600 uppercase">Insulation &amp; Build</dt>
            <dd className="font-bold text-slate-800 mt-0.5">{recommendation.insulation}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-slate-600 uppercase">Indicative Turnkey Budget</dt>
            <dd className="font-bold font-mono text-emerald-800 mt-0.5">
              {recommendation.localizedRange}
            </dd>
          </div>
        </dl>

        <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-amber-900">
            ⚠ {recommendation.alert}
          </p>
          <Link
            title="Open Recommended Prefab Match in 3D Configurator"
            href={`/?preset=${recommendation.presetSlug}`}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs shrink-0 transition"
          >
            ✓ Open Match in 3D Configurator →
          </Link>
        </div>
      </div>
    </section>
  );
};
