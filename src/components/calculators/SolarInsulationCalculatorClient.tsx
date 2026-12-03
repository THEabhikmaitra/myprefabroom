"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Sun, ThermometerSnowflake, Zap } from "lucide-react";
import { calculateSolarAndThermalSizing, type SolarThermalInput } from "@/lib/prefabBomCalculator";
import { useCurrency } from "@/components/providers/CurrencyProvider";

export const SolarInsulationCalculatorClient: React.FC = () => {
  const { formatFromInr } = useCurrency();

  const [floorAreaSqFt, setFloorAreaSqFt] = useState<number>(160);
  const [climateZone, setClimateZone] = useState<SolarThermalInput["climateZone"]>("HOT_DRY");
  const [insulationCore, setInsulationCore] =
    useState<SolarThermalInput["insulationCore"]>("PUF_50MM");
  const [occupancyCount, setOccupancyCount] = useState<number>(3);
  const [offGridHoursBackup, setOffGridHoursBackup] = useState<number>(8);

  const sizing = useMemo(
    () =>
      calculateSolarAndThermalSizing({
        floorAreaSqFt,
        climateZone,
        insulationCore,
        occupancyCount,
        offGridHoursBackup,
      }),
    [floorAreaSqFt, climateZone, insulationCore, occupancyCount, offGridHoursBackup]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form
        aria-label="Solar and thermal insulation sizing calculator"
        onSubmit={(e) => e.preventDefault()}
        className="lg:col-span-7 p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2 pb-4 border-b border-slate-200">
          <Sun className="w-5 h-5 text-amber-600" />
          <h2 className="text-lg font-bold text-slate-900">Envelope &amp; Off-Grid Power Parameters</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="sol-area" className="block text-xs font-bold text-slate-800">
              Prefab Interior Floor Area: <span className="font-mono text-emerald-800">{floorAreaSqFt} sq.ft</span>
            </label>
            <input
              id="sol-area"
              type="range"
              min={80}
              max={1000}
              step={20}
              value={floorAreaSqFt}
              onChange={(e) => setFloorAreaSqFt(Number(e.target.value))}
              className="w-full min-h-[48px] accent-amber-500"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sol-climate" className="block text-xs font-bold text-slate-800">
              Ambient Climate Profile
            </label>
            <select
              id="sol-climate"
              value={climateZone}
              onChange={(e) => setClimateZone(e.target.value as SolarThermalInput["climateZone"])}
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
            >
              <option value="HOT_DRY">Hot &amp; Dry / Summer Desert (40–48°C)</option>
              <option value="HOT_HUMID">Tropical Monsoon / Coastal Humid</option>
              <option value="TEMPERATE">Mild Temperate / Urban All-Season</option>
              <option value="COLD_ALPINE">High-Altitude Cold / Heating Heavy</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sol-core" className="block text-xs font-bold text-slate-800">
              Wall &amp; Roof Panel Insulation Core
            </label>
            <select
              id="sol-core"
              value={insulationCore}
              onChange={(e) =>
                setInsulationCore(e.target.value as SolarThermalInput["insulationCore"])
              }
              className="w-full min-h-[48px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
            >
              <option value="EPS_50MM">50mm EPS Thermocol Entry Core</option>
              <option value="PUF_50MM">50mm High-Density Polyurethane (PUF)</option>
              <option value="ROCKWOOL_75MM">75mm Acoustic Fire-Rated Rockwool</option>
              <option value="PUF_75MM_CANOPY">75mm PUF + Air-Gapped Canopy Fly-Roof</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="sol-occ" className="block text-xs font-bold text-slate-800">
              Peak Occupants / Workstations ({occupancyCount})
            </label>
            <input
              id="sol-occ"
              type="range"
              min={1}
              max={20}
              value={occupancyCount}
              onChange={(e) => setOccupancyCount(Number(e.target.value))}
              className="w-full min-h-[48px] accent-emerald-600"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="sol-backup" className="block text-xs font-bold text-slate-800">
              Battery Autonomy Backup Target: <span className="font-mono text-emerald-800">{offGridHoursBackup} hours</span>
            </label>
            <input
              id="sol-backup"
              type="range"
              min={2}
              max={24}
              value={offGridHoursBackup}
              onChange={(e) => setOffGridHoursBackup(Number(e.target.value))}
              className="w-full min-h-[48px] accent-cyan-700"
            />
          </div>
        </div>
      </form>

      <aside className="lg:col-span-5 space-y-4">
        <div className="p-6 rounded-3xl bg-white border-2 border-amber-400 text-slate-900 space-y-4 shadow-lg">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
            <Zap className="w-4 h-4" />
            <span>Engineered MEP &amp; Solar Output</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-600">Split Inverter AC</div>
              <div className="text-xl font-mono font-extrabold text-cyan-800 mt-1">
                {sizing.recommendedAcTons.toFixed(1)} Ton
              </div>
              <div className="text-[10px] text-slate-600">{sizing.btuLoad.toLocaleString()} BTU/hr</div>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="text-[11px] text-slate-600">Solar Rooftop PV</div>
              <div className="text-xl font-mono font-extrabold text-amber-800 mt-1">
                {sizing.recommendedSolarKw.toFixed(1)} kW
              </div>
              <div className="text-[10px] text-slate-600">{sizing.solarPanelCount540W} × 540W Mono</div>
            </div>
          </div>

          <dl className="space-y-2.5 pt-3 border-t border-slate-200 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-600">Wall R-Value / U-Value</dt>
              <dd className="font-mono font-bold text-emerald-800">
                R-{sizing.envelopeRValueImperial.toFixed(1)} ({sizing.envelopeUValueWPerM2K} W/m²K)
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Daily Load Demand</dt>
              <dd className="font-mono font-semibold text-slate-900">{sizing.dailyKwhDemand} kWh/day</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">LiFePO4 Battery Storage</dt>
              <dd className="font-mono font-semibold text-slate-900">{sizing.batteryBankKwh} kWh</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Est. Solar + Battery CapEx</dt>
              <dd className="font-mono font-bold text-amber-800">{formatFromInr(sizing.estimatedSolarPackInr)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Insulation Core Upgrade Delta</dt>
              <dd className="font-mono font-semibold text-slate-900">{formatFromInr(sizing.estimatedInsulationUpgradeInr)}</dd>
            </div>
          </dl>

          <Link
            href="/floorplans/solar-offgrid-telecom"
            prefetch={false}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 transition"
          >
            <ThermometerSnowflake className="w-4 h-4" />
            <span>Explore Off-Grid 3D Solar Blueprints</span>
          </Link>
        </div>
      </aside>
    </div>
  );
};
