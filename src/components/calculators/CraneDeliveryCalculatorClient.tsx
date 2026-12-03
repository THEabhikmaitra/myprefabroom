"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ShieldCheck, Truck } from "lucide-react";
import { calculateCraneAndDeliveryAccess } from "@/lib/prefabBomCalculator";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import type { DeliveryMode, PlacementLevelType } from "@/types";

export const CraneDeliveryCalculatorClient: React.FC = () => {
  const { formatFromInr } = useCurrency();

  const [cabinSize, setCabinSize] = useState<"20FT" | "40FT">("20FT");
  const [moduleCount, setModuleCount] = useState<number>(1);
  const [stories, setStories] = useState<1 | 2>(1);
  const [placementLevel, setPlacementLevel] = useState<PlacementLevelType>("GROUND");
  const [roadWidthFt, setRoadWidthFt] = useState<number>(16);
  const [gateClearWidthFt, setGateClearWidthFt] = useState<number>(14);
  const [overheadWireHeightFt, setOverheadWireHeightFt] = useState<number>(22);
  const [distanceKm, setDistanceKm] = useState<number>(60);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("READY_BUILT");

  const result = useMemo(
    () =>
      calculateCraneAndDeliveryAccess({
        cabinSize,
        moduleCount,
        stories,
        placementLevel,
        roadWidthFt,
        gateClearWidthFt,
        overheadWireHeightFt,
        distanceKm,
        deliveryMode,
      }),
    [
      cabinSize,
      moduleCount,
      stories,
      placementLevel,
      roadWidthFt,
      gateClearWidthFt,
      overheadWireHeightFt,
      distanceKm,
      deliveryMode,
    ]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        aria-label="Prefab crane tonnage and flat-pack site clearance calculator"
        onSubmit={(e) => e.preventDefault()}
        className="lg:col-span-7 p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <Truck className="w-5 h-5 text-cyan-800" />
          <h2 className="text-lg font-bold text-slate-900">Site Route &amp; Crane Constraints</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold text-slate-800">Module Length</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["20FT", "40FT"] as const).map((sz) => (
                <label
                  key={sz}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center cursor-pointer ${
                    cabinSize === sz
                      ? "bg-cyan-50 border-cyan-500 text-cyan-950"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="craneCabinSize"
                    checked={cabinSize === sz}
                    onChange={() => setCabinSize(sz)}
                    className="sr-only"
                  />
                  <span>{sz}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label htmlFor="crane-units" className="block text-xs font-bold text-slate-800">
              Cabin Units
            </label>
            <input
              id="crane-units"
              type="text"
              inputMode="numeric"
              value={moduleCount}
              onChange={(e) =>
                setModuleCount(Math.max(1, Math.min(20, parseInt(e.target.value.replace(/\D/g, "") || "1", 10))))
              }
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="crane-level" className="block text-xs font-bold text-slate-800">
              Placement Height
            </label>
            <select
              id="crane-level"
              value={placementLevel}
              onChange={(e) => {
                const lvl = e.target.value as PlacementLevelType;
                setPlacementLevel(lvl);
                if (lvl === "TERRACE") setStories(2);
              }}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
            >
              <option value="GROUND">Ground Grade Slab</option>
              <option value="MID_FLOOR">Podium / 1st Floor Deck</option>
              <option value="TERRACE">Rooftop Terrace (3rd+ Floor)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <label htmlFor="road-width" className="block text-xs font-bold text-slate-800">
              Road Width: <span className="font-mono text-emerald-800">{roadWidthFt} ft</span>
            </label>
            <input
              id="road-width"
              type="range"
              min={8}
              max={36}
              value={roadWidthFt}
              onChange={(e) => setRoadWidthFt(Number(e.target.value))}
              className="w-full min-h-[48px] accent-cyan-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="gate-width" className="block text-xs font-bold text-slate-800">
              Gate Clear Opening: <span className="font-mono text-emerald-800">{gateClearWidthFt} ft</span>
            </label>
            <input
              id="gate-width"
              type="range"
              min={7}
              max={24}
              value={gateClearWidthFt}
              onChange={(e) => setGateClearWidthFt(Number(e.target.value))}
              className="w-full min-h-[48px] accent-cyan-700"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wire-height" className="block text-xs font-bold text-slate-800">
              Power Wire Clearance: <span className="font-mono text-emerald-800">{overheadWireHeightFt} ft</span>
            </label>
            <input
              id="wire-height"
              type="range"
              min={10}
              max={40}
              value={overheadWireHeightFt}
              onChange={(e) => setOverheadWireHeightFt(Number(e.target.value))}
              className="w-full min-h-[48px] accent-cyan-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <label htmlFor="crane-mode" className="block text-xs font-bold text-slate-800">
              Target Dispatch Format
            </label>
            <select
              id="crane-mode"
              value={deliveryMode}
              onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
            >
              <option value="READY_BUILT">Factory-Welded Plug &amp; Play Box</option>
              <option value="KNOCK_DOWN">Knock-Down Flat-Pack Panel Kit</option>
              <option value="SELF_PICKUP">Self-Pickup Ex-Factory</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="crane-km" className="block text-xs font-bold text-slate-800">
              Haulage Distance: <span className="font-mono text-emerald-800">{distanceKm} km</span>
            </label>
            <input
              id="crane-km"
              type="range"
              min={15}
              max={1000}
              step={15}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="w-full min-h-[48px] accent-cyan-700"
            />
          </div>
        </div>
      </form>

      <aside className="lg:col-span-5 space-y-4">
        <div
          className={`p-6 rounded-3xl border-2 space-y-4 shadow-sm ${
            result.shouldSwitchToKnockDown
              ? "bg-amber-50 border-amber-400 text-slate-900"
              : "bg-white border-emerald-400 text-slate-900"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-800">
              Logistics &amp; Lifting Output
            </span>
            {result.shouldSwitchToKnockDown ? (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Switch to Knock-Down
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                Route Clear
              </span>
            )}
          </div>

          <dl className="space-y-3 text-xs pt-2 border-t border-slate-200">
            <div>
              <dt className="text-slate-600">Recommended Haulage Truck</dt>
              <dd className="font-bold text-sm mt-0.5 text-slate-900">{result.recommendedTransportVehicle}</dd>
            </div>
            <div>
              <dt className="text-slate-600">Recommended Crane / Rigging Capacity</dt>
              <dd className="font-bold text-sm mt-0.5 text-emerald-800">{result.recommendedCraneTonnage}</dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <dt className="text-slate-600">Estimated Total Rigging Weight</dt>
              <dd className="font-mono font-bold text-slate-900">{result.estimatedWeightKg.toLocaleString()} kg</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Freight Estimate</dt>
              <dd className="font-mono font-bold text-slate-900">{formatFromInr(result.transportCost)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Crane / Bolt-Assembly Estimate</dt>
              <dd className="font-mono font-bold text-slate-900">{formatFromInr(result.craneOrAssemblyCost)}</dd>
            </div>
          </dl>

          {result.shouldSwitchToKnockDown && (
            <button
              type="button"
              onClick={() => setDeliveryMode("KNOCK_DOWN")}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition"
            >
              Simulate Knock-Down Flat-Pack Savings Now
            </button>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
          <div className="text-xs font-bold text-slate-900">Automated Site Inspection Checks</div>
          {result.alerts.map((al, i) => (
            <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>{al.title}</span>
              </div>
              <p className="text-slate-600">{al.detail}</p>
            </div>
          ))}
          <Link
            href="/floorplans/double-stack-site-hq"
            prefetch={false}
            className="block pt-2 text-xs font-bold text-cyan-800 hover:underline"
          >
            Inspect G+1 Stacked Rigging Blueprint →
          </Link>
        </div>
      </aside>
    </div>
  );
};
