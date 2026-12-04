"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Landmark, MapPin, ShieldCheck, Truck, X } from "lucide-react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { calculateMonthlyEmi } from "@/components/finance/IndicativeEmiCard";
import { saveBuyerContext } from "@/lib/browserShare";
import type { BuyerSegmentKey } from "@/lib/global/countryPlaybook";

interface QuickSiteCheckModalProps {
  isOpen: boolean;
  onClose: () => void;
  presetCode?: string;
  presetTitle: string;
  baseCostInr: number;
  cabinSize?: "20FT" | "40FT";
  defaultSegment?: BuyerSegmentKey;
}

export const QuickSiteCheckModal: React.FC<QuickSiteCheckModalProps> = ({
  isOpen,
  onClose,
  presetCode,
  presetTitle,
  baseCostInr,
  cabinSize = "20FT",
  defaultSegment = "RESIDENTIAL",
}) => {
  const uid = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const { countryCode, currency, playbook, formatFromInr } = useCurrency();

  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [roadWidth, setRoadWidth] = useState<"WIDE" | "NARROW">("WIDE");
  const [placementLevel, setPlacementLevel] = useState<"GROUND" | "TERRACE">("GROUND");
  const [powerReady, setPowerReady] = useState(true);
  const [waterReady, setWaterReady] = useState(true);
  const [paymentIntent, setPaymentIntent] = useState<"SELF_FUND" | "MILESTONE" | "FINANCING">("MILESTONE");
  const [buyerSegment] = useState<BuyerSegmentKey>(defaultSegment);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showMoreRules, setShowMoreRules] = useState(false);
  const [verdict, setVerdict] = useState<any>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  const handleNativeClose = () => {
    setVerdict(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!city.trim() || !buyerName.trim() || buyerPhone.replace(/\D/g, "").length < 6) {
      setErrorMsg("Enter your city, name, and phone or WhatsApp number.");
      return;
    }

    setIsSubmitting(true);
    try {
      saveBuyerContext({
        countryCode,
        city: city.trim(),
        postalCode: postalCode.trim(),
        roadWidth,
        placementLevel,
      });

      const res = await fetch("/api/feasibility", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countryCode,
          city: city.trim(),
          postalCode: postalCode.trim(),
          roadWidth,
          placementLevel,
          powerReady,
          waterReady,
          paymentIntent,
          buyerSegment,
          buyerName: buyerName.trim(),
          buyerPhone: buyerPhone.trim(),
          presetCode,
          baseCostInr,
          cabinSize,
          currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not complete check");
      setVerdict(data);
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to run site check right now.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const estEmiInr = calculateMonthlyEmi(baseCostInr, 11, 36);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${uid}-title`}
      onClose={handleNativeClose}
      className="w-[min(560px,calc(100vw-1.5rem))] max-h-[90dvh] rounded-3xl border border-slate-200 bg-white text-slate-900 p-0 shadow-2xl backdrop:bg-slate-950/60 overflow-y-auto"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-white border-b border-slate-200">
        <div>
          <h1 id={`${uid}-title`} className="text-base font-extrabold text-slate-900">
            20-Second Site Check
          </h1>
          <p className="text-[11px] text-slate-600 truncate max-w-[340px]">
            {presetTitle} · No account needed
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close site check dialog"
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {verdict ? (
        <div className="p-5 space-y-4 text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-1.5">
            <div className="font-extrabold text-emerald-950 text-sm inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>{verdict.verdict.headline}</span>
            </div>
            <div className="text-slate-700">
              All-In Site Range:{" "}
              <strong className="font-mono text-emerald-900">
                {formatFromInr(verdict.verdict.estMinCost)} – {formatFromInr(verdict.verdict.estMaxCost)}
              </strong>{" "}
              (from ~{formatFromInr(estEmiInr)}/mo)
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-bold text-slate-900">Your 3 Quick Readiness Ticks ({countryCode})</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {verdict.verdict.permitTicks.map((tick: string) => (
                <div
                  key={tick}
                  className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{tick}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              aria-expanded={showMoreRules}
              onClick={() => setShowMoreRules((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-800 hover:underline"
            >
              <span>Permit &amp; rule details</span>
              <ChevronDown className={`w-3.5 h-3.5 transition ${showMoreRules ? "rotate-180" : ""}`} />
            </button>
            {showMoreRules && (
              <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
                {verdict.verdict.permitDetail} {verdict.verdict.disclaimer}
              </p>
            )}
          </div>

          {Array.isArray(verdict.matchedLenders) && verdict.matchedLenders.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 space-y-2">
              <div className="font-bold text-cyan-950 inline-flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-cyan-800" />
                <span>Matching Finance Partners ({countryCode})</span>
              </div>
              {verdict.matchedLenders.map((lp: any) => (
                <div key={lp.id} className="flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-xl border border-cyan-200">
                  <div>
                    <div className="font-bold text-slate-900">{lp.name}</div>
                    <div className="text-[10px] text-slate-600">
                      ~{lp.indicativeAprMin}–{lp.indicativeAprMax}% · {lp.regulatorName}
                    </div>
                  </div>
                  {typeof lp.applyUrl === "string" && /^https?:\/\//i.test(lp.applyUrl) && (
                    <a
                      href={lp.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-700 text-white font-bold text-[11px]"
                    >
                      Apply →
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            {presetCode && (
              <Link
                href={`/?preset=${encodeURIComponent(presetCode)}`}
                onClick={() => dialogRef.current?.close()}
                className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-center flex items-center justify-center"
              >
                Open in 3D &amp; Get Quotes
              </Link>
            )}
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-800"
            >
              Done
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-300 text-red-900 font-medium">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${uid}-city`} className="block font-bold text-slate-800 mb-1">
                City / Town <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id={`${uid}-city`}
                name="city"
                type="text"
                required
                autoFocus
                autoComplete="address-level2"
                placeholder={`City in ${countryCode}`}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-postal`} className="block font-bold text-slate-800 mb-1">
                {playbook.postalLabel} (Optional)
              </label>
              <input
                id={`${uid}-postal`}
                name="postalCode"
                type="text"
                autoComplete="postal-code"
                placeholder={playbook.postalPlaceholder}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <fieldset className="space-y-1.5">
              <legend className="font-bold text-slate-800">Street Size</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "WIDE", label: "Wide Street" },
                    { id: "NARROW", label: "Narrow (<3.6m)" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold flex items-center justify-center cursor-pointer text-center ${
                      roadWidth === opt.id
                        ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="roadWidth"
                      checked={roadWidth === opt.id}
                      onChange={() => setRoadWidth(opt.id)}
                      className="sr-only"
                    />
                    <Truck className="w-3.5 h-3.5 mr-1 shrink-0" />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="space-y-1.5">
              <legend className="font-bold text-slate-800">Placement</legend>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "GROUND", label: "Ground / Plot" },
                    { id: "TERRACE", label: "Rooftop" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border font-bold flex items-center justify-center cursor-pointer text-center ${
                      placementLevel === opt.id
                        ? "bg-cyan-50 border-cyan-500 text-cyan-950"
                        : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="placementLevel"
                      checked={placementLevel === opt.id}
                      onChange={() => setPlacementLevel(opt.id)}
                      className="sr-only"
                    />
                    <MapPin className="w-3.5 h-3.5 mr-1 shrink-0" />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="font-bold text-slate-800">Payment Preference</legend>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "SELF_FUND", label: "Own Funds" },
                  { id: "MILESTONE", label: "Stage Split" },
                  { id: "FINANCING", label: "Loan / EMI" },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.id}
                  className={`min-h-[44px] px-2 py-1.5 rounded-xl border font-bold flex items-center justify-center cursor-pointer text-center ${
                    paymentIntent === opt.id
                      ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                      : "bg-slate-50 border-slate-200 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentIntent"
                    checked={paymentIntent === opt.id}
                    onChange={() => setPaymentIntent(opt.id)}
                    className="sr-only"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={powerReady}
                onChange={(e) => setPowerReady(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              <span>Power on site</span>
            </label>
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={waterReady}
                onChange={(e) => setWaterReady(e.target.checked)}
                className="w-4 h-4 accent-emerald-700"
              />
              <span>Water / Drain on site</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor={`${uid}-name`} className="block font-bold text-slate-800 mb-1">
                Your Name <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id={`${uid}-name`}
                name="buyerName"
                type="text"
                required
                autoComplete="name"
                placeholder="Full name"
                value={buyerName}
                onChange={(e) => setBuyerName(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-phone`} className="block font-bold text-slate-800 mb-1">
                Phone / WhatsApp <span aria-hidden="true" className="text-red-600">*</span>
              </label>
              <input
                id={`${uid}-phone`}
                name="buyerPhone"
                type="tel"
                required
                autoComplete="tel"
                placeholder="+1 / +91 / +44..."
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[48px] py-3 px-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm transition disabled:opacity-50"
          >
            {isSubmitting ? "Checking Site..." : "See Instant Access & Cost Verdict →"}
          </button>
        </form>
      )}
    </dialog>
  );
};
