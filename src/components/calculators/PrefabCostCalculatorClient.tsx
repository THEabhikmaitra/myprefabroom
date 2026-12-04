"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Box, Calculator, CheckCircle2, Info, Truck } from "lucide-react";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import type {
  CabinConfig,
  ConditionMode,
  DeliveryMode,
  EquipmentConfig,
  InsulationTier,
  PlacementLevelType,
  RoadWidthType,
} from "@/types";

export const PrefabCostCalculatorClient: React.FC<{ initialPresetCode?: string }> = ({
  initialPresetCode,
}) => {
  const { formatFromInr, taxLabel } = useCurrency();

  const [presetCode, setPresetCode] = useState<string>(
    initialPresetCode && ROOM_PRESETS.some((p) => p.id === initialPresetCode)
      ? initialPresetCode
      : "site-office-20x8"
  );
  const [cabinSize, setCabinSize] = useState<"20FT" | "40FT">("20FT");
  const [stories, setStories] = useState<1 | 2>(1);
  const [units, setUnits] = useState<number>(1);
  const [condition, setCondition] = useState<ConditionMode>("NEW");
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("READY_BUILT");
  const [placementLevel, setPlacementLevel] = useState<PlacementLevelType>("GROUND");
  const [roadWidth, setRoadWidth] = useState<RoadWidthType>("WIDE");
  const [insulationTier, setInsulationTier] = useState<InsulationTier>("PUF_50MM");
  const [distanceKm, setDistanceKm] = useState<number>(45);
  const [addBath, setAddBath] = useState<boolean>(false);
  const [addAc, setAddAc] = useState<boolean>(true);
  const [addSolar, setAddSolar] = useState<boolean>(false);
  const [usePresetOverride, setUsePresetOverride] = useState<boolean>(Boolean(initialPresetCode));

  const selectedPreset = useMemo(
    () => ROOM_PRESETS.find((p) => p.id === presetCode),
    [presetCode]
  );

  const bom = useMemo(() => {
    let cabins: CabinConfig[];
    let equipment: EquipmentConfig[];

    if (usePresetOverride && selectedPreset) {
      cabins = selectedPreset.cabins;
      equipment = selectedPreset.equipment;
    } else {
      const safeUnits = Math.max(1, Math.min(10, units));
      cabins = Array.from({ length: safeUnits }, (_, idx) => ({
        id: `c-${idx}`,
        type: cabinSize === "40FT" ? "CABIN_40FT" : "CABIN_20FT",
        tier: stories === 2 && idx % 2 === 1 ? 1 : 0,
        position: [0, stories === 2 && idx % 2 === 1 ? 2.6 : 0, idx * 2.5],
        rotation: [0, 0, 0],
        wallFinish: "FINISH_DESERT_BEIGE",
        doors: [
          {
            id: `d-${idx}`,
            type: "DOOR_SLIDING_GLASS",
            glassType: "GLASS_TINTED_BLACK",
            frameMaterial: "FRAME_ALUM_CHARCOAL",
            brand: "Saint-Gobain",
            position: [0, 1.05, 1.23],
            rotation: [0, 0, 0],
          },
        ],
        windows: [
          {
            id: `w-${idx}`,
            type: "WINDOW_PANORAMIC",
            glassType: "GLASS_BRONZE_AIS",
            frameMaterial: "FRAME_ALUM_CHARCOAL",
            brand: "AIS Glass",
            position: [1.5, 1.3, 1.23],
            rotation: [0, 0, 0],
          },
        ],
      }));

      equipment = [];
      if (addAc) {
        equipment.push({
          id: "eq-ac",
          type: "AC_SPLIT_INVERTER",
          brand: "Daikin Inverter",
          capacity: cabinSize === "40FT" ? "2.0 Ton (260 sq.ft)" : "1.5 Ton (180 sq.ft)",
          finish: "Arctic Gloss White",
          mountZone: "WALL_INTERIOR",
          position: [0, 2.05, -1.12],
          rotation: [0, 0, 0],
          parentCabinId: "c-0",
        });
      }
      if (addBath) {
        equipment.push({
          id: "eq-bath",
          type: "WASHROOM_POD",
          brand: "Cera Modular Suite",
          capacity: "Full Bathroom with Shower (1.4 x 1.8m)",
          mountZone: "FLOOR_INTERIOR",
          position: [2, 0.08, 0],
          rotation: [0, 0, 0],
          parentCabinId: "c-0",
        });
      }
      if (addSolar) {
        equipment.push({
          id: "eq-sol",
          type: "SOLAR_ARRAY_ROOF",
          brand: "Tata Power Solar",
          capacity: cabinSize === "40FT" ? "5.4 kW (10 Panels)" : "3.2 kW (6 Panels)",
          mountZone: "ROOF_TOP",
          position: [0, 2.65, 0],
          rotation: [0, 0, 0],
          parentCabinId: "c-0",
        });
      }
    }

    return computePrefabBom({
      cabins,
      equipment,
      logistics: {
        condition,
        deliveryMode,
        distanceKm,
        roadWidth,
        placementLevel,
        overheadClearance: "CLEAR",
        insulationTier,
      },
    });
  }, [
    usePresetOverride,
    selectedPreset,
    units,
    cabinSize,
    stories,
    addAc,
    addBath,
    addSolar,
    condition,
    deliveryMode,
    distanceKm,
    roadWidth,
    placementLevel,
    insulationTier,
  ]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        aria-label="Prefab room and portacabin cost configurator"
        onSubmit={(e) => e.preventDefault()}
        className="lg:col-span-7 p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-emerald-700" />
            <h2 className="text-lg font-bold text-slate-900">Configure Cabin Spec &amp; Site Access</h2>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={usePresetOverride}
              onChange={(e) => setUsePresetOverride(e.target.checked)}
              className="w-4 h-4 accent-emerald-600"
            />
            <span>Load from Starter Blueprint</span>
          </label>
        </div>

        {usePresetOverride ? (
          <div className="space-y-2">
            <label htmlFor="calc-preset" className="block text-xs font-bold text-slate-800">
              Choose Floorplan Blueprint
            </label>
            <select
              id="calc-preset"
              name="presetCode"
              value={presetCode}
              onChange={(e) => setPresetCode(e.target.value)}
              className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-emerald-600"
            >
              {ROOM_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} — {p.sizeLabel} (~{formatFromInr(p.targetBudget, { compact: true })})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-slate-800">Module Footprint</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["20FT", "40FT"] as const).map((sz) => (
                    <label
                      key={sz}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                        cabinSize === sz
                          ? "bg-emerald-50 border-emerald-500 text-emerald-900"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="cabinSize"
                        value={sz}
                        checked={cabinSize === sz}
                        onChange={() => setCabinSize(sz)}
                        className="sr-only"
                      />
                      <span>{sz === "20FT" ? "20×8 (160 sf)" : "40×8 (320 sf)"}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-slate-800">Stack / Stories</legend>
                <div className="grid grid-cols-2 gap-2">
                  {([1, 2] as const).map((st) => (
                    <label
                      key={st}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-center cursor-pointer transition ${
                        stories === st
                          ? "bg-emerald-50 border-emerald-500 text-emerald-900"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="stories"
                        value={st}
                        checked={stories === st}
                        onChange={() => setStories(st)}
                        className="sr-only"
                      />
                      <span>{st === 1 ? "Single (G)" : "Duplex (G+1)"}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="space-y-1.5">
                <label htmlFor="calc-units" className="block text-xs font-bold text-slate-800">
                  Module Count (1–10)
                </label>
                <input
                  id="calc-units"
                  name="units"
                  type="text"
                  inputMode="numeric"
                  value={units}
                  onChange={(e) => {
                    const n = parseInt(e.target.value.replace(/\D/g, "") || "1", 10);
                    setUnits(Math.max(1, Math.min(10, n)));
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm font-mono text-slate-900"
                />
              </div>
            </div>

            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-slate-800">Interior &amp; MEP Add-Ons</legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  { id: "ac", label: "Split Inverter AC", checked: addAc, toggle: () => setAddAc(!addAc) },
                  { id: "bath", label: "Attached Washroom Pod", checked: addBath, toggle: () => setAddBath(!addBath) },
                  { id: "solar", label: "Rooftop Solar PV Kit", checked: addSolar, toggle: () => setAddSolar(!addSolar) },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`min-h-[48px] px-3 py-2.5 rounded-xl border font-semibold flex items-center gap-2 cursor-pointer transition ${
                      opt.checked
                        ? "bg-cyan-50 border-cyan-500 text-cyan-950"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={opt.toggle}
                      className="w-4 h-4 accent-cyan-700"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div className="space-y-1.5">
            <label htmlFor="calc-condition" className="block text-xs font-bold text-slate-800">
              Cabin Build Condition
            </label>
            <select
              id="calc-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ConditionMode)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
            >
              <option value="NEW">Brand New Factory Build (Full Warranty)</option>
              <option value="REFURB_READY">2nd Hand Refurbished (~38% Cabin Savings)</option>
              <option value="USED_WWT">Used Wind &amp; Watertight Shell (~55% Savings)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calc-insulation" className="block text-xs font-bold text-slate-800">
              Insulation &amp; Heat Canopy
            </label>
            <select
              id="calc-insulation"
              value={insulationTier}
              onChange={(e) => setInsulationTier(e.target.value as InsulationTier)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
            >
              <option value="STANDARD">Standard Mineral Wool Base</option>
              <option value="PUF_50MM">50mm High-Density PUF Panel</option>
              <option value="PUF_75MM_CANOPY">75mm PUF + Sloped Summer Canopy Roof</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calc-delivery" className="block text-xs font-bold text-slate-800">
              Transport &amp; Rigging Mode
            </label>
            <select
              id="calc-delivery"
              value={deliveryMode}
              onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
            >
              <option value="READY_BUILT">Plug &amp; Play Welded Trailer + Crane</option>
              <option value="KNOCK_DOWN">Knock-Down Flat-Pack (On-Site Assembly)</option>
              <option value="SELF_PICKUP">Ex-Factory Buyer Pickup</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calc-placement" className="block text-xs font-bold text-slate-800">
              Installation Floor Level
            </label>
            <select
              id="calc-placement"
              value={placementLevel}
              onChange={(e) => setPlacementLevel(e.target.value as PlacementLevelType)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
            >
              <option value="GROUND">Ground Plot / Farm / Yard</option>
              <option value="MID_FLOOR">1st–2nd Podium Level</option>
              <option value="TERRACE">Rooftop Terrace (Load Spreaders + High Crane)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calc-road" className="block text-xs font-bold text-slate-800">
              Approach Street Width
            </label>
            <select
              id="calc-road"
              value={roadWidth}
              onChange={(e) => setRoadWidth(e.target.value as RoadWidthType)}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900"
            >
              <option value="WIDE">14ft+ Highway / Wide Gate Access</option>
              <option value="NARROW">&lt;12ft Narrow Lane / Tight Bend</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="calc-dist" className="block text-xs font-bold text-slate-800">
              Freight Distance ({distanceKm} km / ~{Math.round(distanceKm * 0.621)} mi)
            </label>
            <input
              id="calc-dist"
              type="range"
              min={15}
              max={1200}
              step={15}
              value={distanceKm}
              onChange={(e) => setDistanceKm(Number(e.target.value))}
              className="w-full min-h-[48px] accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>
      </form>

      <aside className="lg:col-span-5 space-y-4">
        <div className="p-6 rounded-3xl bg-white border-2 border-emerald-400 text-slate-900 space-y-5 shadow-lg">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Turnkey Landed Estimate
            </div>
            <div className="text-3xl sm:text-4xl font-mono font-extrabold text-slate-900">
              {formatFromInr(bom.totalCost)}
            </div>
            <p className="text-xs text-slate-600">
              Includes shell, glazing, MEP, {taxLabel} ({bom.gstRatePct}%), logistics &amp; foundation grid (~
              {bom.siteLogistics.estimatedWeightKg.toLocaleString()} kg).
            </p>
          </div>

          <dl className="space-y-2.5 pt-4 border-t border-slate-200 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">Cabin + Interior + Foundation + Insulation</dt>
              <dd className="font-mono font-semibold text-slate-900">{formatFromInr(bom.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Freight &amp; Crane / KD Bolt Assembly</dt>
              <dd className="font-mono font-semibold text-slate-900">
                {formatFromInr(bom.transportCost + bom.craneOrAssemblyCost)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">{taxLabel} ({bom.gstRatePct}%)</dt>
              <dd className="font-mono font-semibold text-slate-900">{formatFromInr(bom.tax)}</dd>
            </div>
          </dl>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              href={usePresetOverride ? `/?preset=${encodeURIComponent(presetCode)}` : "/"}
              prefetch={false}
              className="flex-1 py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs text-center inline-flex items-center justify-center gap-1.5 transition"
            >
              <Box className="w-4 h-4" />
              <span>Customize in 3D Studio</span>
            </Link>
            <Link
              href="/makers"
              prefetch={false}
              className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs text-center inline-flex items-center justify-center gap-1.5 border border-slate-300 transition"
            >
              <Truck className="w-4 h-4 text-cyan-800" />
              <span>Get Maker Quotes</span>
            </Link>
          </div>
        </div>

        {bom.siteLogistics.alerts.length > 0 && (
          <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-cyan-700" />
              <span>Engineering &amp; Site Alerts</span>
            </div>
            {bom.siteLogistics.alerts.map((al, i) => (
              <div
                key={i}
                className={`p-3 rounded-xl border text-xs space-y-1 ${
                  al.severity === "warning"
                    ? "bg-amber-50 border-amber-300 text-amber-950"
                    : al.severity === "success"
                    ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                    : "bg-slate-50 border-slate-200 text-slate-800"
                }`}
              >
                <div className="font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{al.title}</span>
                </div>
                <p className="opacity-90 leading-relaxed">{al.detail}</p>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
};
