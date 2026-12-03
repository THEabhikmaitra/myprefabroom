"use client";

import React, { useState } from "react";
import { useStudioStore } from "@/store/useStudioStore";
import { Thermometer, Sun, Zap, Target, ChevronUp, ChevronDown } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";

export const BuildScoreHUD: React.FC = () => {
  const cabins = useStudioStore((state) => state.cabins);
  const getBom = useStudioStore((state) => state.getBom);
  const getScores = useStudioStore((state) => state.getScores);
  const targetBudget = useStudioStore((state) => state.targetBudget);
  const setTargetBudget = useStudioStore((state) => state.setTargetBudget);
  const setActiveDrawer = useStudioStore((state) => state.setActiveDrawer);
  const setShowPurposePicker = useStudioStore((state) => state.setShowPurposePicker);
  const logistics = useStudioStore((state) => state.logistics);
  const { currency, convertAmount, formatFromInr } = useCurrency();

  const [isExpanded, setIsExpanded] = useState(true);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(targetBudget));

  const bom = getBom();
  const scores = getScores();

  // Friendly empty state when no room is placed yet
  if (cabins.length === 0) {
    return (
      <div className="fixed top-3 right-3 z-20 pointer-events-auto">
        <button
          onClick={() => setShowPurposePicker(true)}
          className="px-4 py-2 bg-slate-50 backdrop-blur-xl border border-emerald-300 rounded-2xl shadow-xl text-xs font-semibold text-emerald-800 hover:bg-white transition"
        >
          Pick a room to see price →
        </button>
      </div>
    );
  }

  const budgetPct = Math.min(100, Math.round((bom.totalCost / (targetBudget || 1)) * 100));
  const isOverBudget = bom.totalCost > targetBudget;

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(budgetInput.replace(/[^\d.]/g, ""));
    if (!isNaN(val) && val > 0) {
      const inrVal = Math.round(convertAmount(val, currency, "INR"));
      if (inrVal > 50000) {
        setTargetBudget(inrVal);
      }
    }
    setIsEditingBudget(false);
  };

  return (
    <div className="fixed top-3 right-3 z-20 flex flex-col items-end pointer-events-auto animate-in fade-in duration-300">
      <div className="w-72 bg-slate-50 backdrop-blur-xl border border-slate-200 rounded-2xl shadow-2xl p-3.5 text-slate-900 transition-all duration-300">
        {/* Header: Price Ticker + Item List */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div>
            <div className="text-[10px] font-bold tracking-wider text-slate-600 uppercase">
              True Landed Price (Incl. Tax + Transport)
            </div>
            <div className="flex items-baseline space-x-2">
              <span className="text-xl font-black font-mono tracking-tight text-emerald-800">
                {formatFromInr(bom.totalCost)}
              </span>
              <button
                onClick={() => setActiveDrawer("bom")}
                className="text-[11px] text-cyan-800 hover:text-cyan-800 underline transition"
              >
                Item List ({bom.items.length})
              </button>
            </div>
            <button
              onClick={() => setActiveDrawer("logistics")}
              className="mt-1 inline-flex items-center space-x-1.5 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 hover:bg-amber-500/25 transition"
            >
              <span>
                {logistics.condition === "NEW"
                  ? "Brand New"
                  : logistics.condition === "REFURB_READY"
                  ? "2nd Hand (-38%)"
                  : "Used Shell (-55%)"}
              </span>
              <span>•</span>
              <span>
                {logistics.deliveryMode === "SELF_PICKUP"
                  ? "Self-Pickup"
                  : logistics.deliveryMode === "KNOCK_DOWN"
                  ? "Flat-Pack"
                  : logistics.placementLevel === "TERRACE"
                  ? "Terrace"
                  : logistics.placementLevel === "MID_FLOOR"
                  ? "1st/2nd Flr"
                  : "Ground"}
              </span>
              <span>•</span>
              <span>
                {logistics.deliveryMode === "SELF_PICKUP"
                  ? `${formatFromInr(0)} Delivery →`
                  : `${formatFromInr(bom.transportCost + bom.craneOrAssemblyCost, { compact: true })} Delivery →`}
              </span>
            </button>
          </div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            aria-label={isExpanded ? "Collapse summary" : "Expand summary"}
            className="text-slate-600 hover:text-slate-900 p-1.5 rounded-lg hover:bg-slate-100 transition"
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {isExpanded && (
          <div className="pt-2.5 space-y-2.5 animate-in fade-in duration-200">
            {/* Target Budget Bar */}
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="flex items-center space-x-1 text-slate-700">
                  <Target className="w-3 h-3 text-amber-800" />
                  <span>My Budget ({currency})</span>
                </span>
                {isEditingBudget ? (
                  <form
                    onSubmit={handleBudgetSubmit}
                    toolname="update_target_budget_hud"
                    tooldescription="Update the target prefab room budget in the active display currency."
                    className="flex items-center space-x-1"
                  >
                    <input
                      type="text"
                      name="targetBudget"
                      aria-label={`Target budget in ${currency}`}
                      toolparamdescription={`Numeric target budget amount in ${currency}.`}
                      value={budgetInput}
                      onChange={(e) => setBudgetInput(e.target.value)}
                      className="w-24 px-1.5 py-0.5 text-[10px] bg-white border border-slate-300 rounded text-right font-mono text-slate-900"
                      autoFocus
                    />
                    <button type="submit" className="text-[10px] text-emerald-800 font-bold">
                      Save
                    </button>
                  </form>
                ) : (
                  <button
                    onClick={() => {
                      setBudgetInput(String(Math.round(convertAmount(targetBudget, "INR"))));
                      setIsEditingBudget(true);
                    }}
                    className="font-mono text-slate-800 hover:text-emerald-800 transition underline decoration-dotted"
                    title="Tap to change your budget"
                  >
                    {formatFromInr(targetBudget, { compact: true })}
                  </button>
                )}
              </div>
              <div className="w-full bg-white rounded-full h-1.5 overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all duration-500 rounded-full ${
                    isOverBudget ? "bg-amber-400" : "bg-emerald-500"
                  }`}
                  style={{ width: `${Math.min(100, budgetPct)}%` }}
                />
              </div>
            </div>

            {/* 3 Plain Comfort Gauges */}
            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200">
              {/* Coolness */}
              <div className="bg-slate-100 p-2 rounded-xl text-center border border-slate-200">
                <div className="flex items-center justify-center space-x-1 text-slate-700 mb-0.5">
                  <Thermometer className="w-3 h-3 text-cyan-800" />
                  <span className="text-[10px] font-semibold">Coolness</span>
                </div>
                <div className="text-sm font-black font-mono text-cyan-800">
                  {scores.thermalComfort}%
                </div>
                <div className="w-full bg-white h-1 rounded-full mt-1 overflow-hidden">
                  <div
                    className="bg-cyan-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${scores.thermalComfort}%` }}
                  />
                </div>
              </div>

              {/* Sunlight */}
              <div className="bg-slate-100 p-2 rounded-xl text-center border border-slate-200">
                <div className="flex items-center justify-center space-x-1 text-slate-700 mb-0.5">
                  <Sun className="w-3 h-3 text-amber-800" />
                  <span className="text-[10px] font-semibold">Sunlight</span>
                </div>
                <div className="text-sm font-black font-mono text-amber-800">
                  {scores.naturalDaylight}%
                </div>
                <div className="w-full bg-white h-1 rounded-full mt-1 overflow-hidden">
                  <div
                    className="bg-amber-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${scores.naturalDaylight}%` }}
                  />
                </div>
              </div>

              {/* Solar Save */}
              <div className="bg-slate-100 p-2 rounded-xl text-center border border-slate-200">
                <div className="flex items-center justify-center space-x-1 text-slate-700 mb-0.5">
                  <Zap className="w-3 h-3 text-emerald-800" />
                  <span className="text-[10px] font-semibold">Power Save</span>
                </div>
                <div className="text-sm font-black font-mono text-emerald-800">
                  {scores.ecoSolar}%
                </div>
                <div className="w-full bg-white h-1 rounded-full mt-1 overflow-hidden">
                  <div
                    className="bg-emerald-400 h-full rounded-full transition-all duration-500"
                    style={{ width: `${scores.ecoSolar}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
