"use client";

import React, { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import { trackDesignTelemetry, type DesignTelemetryResult } from "@/lib/browserShare";
import { GoogleAuthPrompt } from "@/components/ui/GoogleAuthPrompt";
import {
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquareQuote,
  ShieldCheck,
  Star,
  Truck,
  X,
} from "lucide-react";

export interface QuoteModalTarget {
  mode: "MARKETPLACE_LISTING" | "DESIGN";
  listingSlug?: string;
  listingId?: string;
  listingType?: "READYMADE" | "USED" | "PRE_DESIGN";
  title: string;
  price: number;
  currency: string;
  dimensionsFt?: string;
  city?: string;
  countryCode?: string;
  sellerName?: string | null;
  vendor?: {
    id: string;
    companyName: string;
    city: string;
    countryCode?: string | null;
    currency?: string | null;
    rating?: number | null;
    leadDays?: number | null;
    warrantyYears?: number | null;
    kycVerified?: boolean;
  } | null;
  designId?: string | null;
  designSlug?: string | null;
  sceneJson?: string | null;
  bomJson?: string | null;
}

interface MatchedVendorQuote {
  vendorId: string;
  companyName: string;
  city: string;
  countryCode: string;
  currency: string;
  rating: number;
  leadDays: number;
  warrantyYears: number;
  totalCost: number;
  normalizedPriceInr: number;
  kycVerified?: boolean;
}

interface PreDesignQuoteModalProps {
  target: QuoteModalTarget | null;
  onClose: () => void;
  onQuoted?: (result: {
    listingQuoteCount?: number;
    designCounters?: DesignTelemetryResult;
  }) => void;
}

export const PreDesignQuoteModal: React.FC<PreDesignQuoteModalProps> = ({
  target,
  onClose,
  onQuoted,
}) => {
  const { countryCode: activeCountry, formatFromCurrency } = useCurrency();

  const [matchedVendors, setMatchedVendors] = useState<MatchedVendorQuote[]>([]);
  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>([]);
  const [loadingVendors, setLoadingVendors] = useState(false);

  const [buyerCity, setBuyerCity] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"READY_BUILT" | "KNOCK_DOWN" | "SELF_PICKUP">(
    "READY_BUILT"
  );
  const [offerAmount, setOfferAmount] = useState("");
  const [messageText, setMessageText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    count: number;
    mode: string;
  } | null>(null);

  const isMultiVendorRfq = Boolean(
    target && (target.mode === "DESIGN" || target.listingType === "PRE_DESIGN")
  );
  const isC2cUsed = Boolean(
    target && target.mode === "MARKETPLACE_LISTING" && target.listingType === "USED" && !target.vendor
  );

  useEffect(() => {
    if (!target) return;
    setError(null);
    setNeedsAuth(false);
    setSuccessInfo(null);
    setOfferAmount("");
    setMessageText("");

    if (!isMultiVendorRfq) {
      setMatchedVendors([]);
      setSelectedVendorIds(target.vendor?.id ? [target.vendor.id] : []);
      return;
    }

    let cancelled = false;
    setLoadingVendors(true);

    let parsedScene: any = { cabins: [{ type: "CABIN_20FT" }], equipment: [] };
    if (target.sceneJson) {
      try {
        const s = typeof target.sceneJson === "string" ? JSON.parse(target.sceneJson) : target.sceneJson;
        if (s && Array.isArray(s.cabins) && s.cabins.length > 0) {
          parsedScene = s;
        }
      } catch {}
    }

    fetch("/api/quotes/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cabins: parsedScene.cabins,
        equipment: parsedScene.equipment || [],
        buyer: {
          countryCode: activeCountry || target.countryCode || "IN",
          city: buyerCity || target.city || "",
        },
        logistics: {
          condition: "NEW",
          deliveryMode,
          distanceKm: 60,
          roadWidth: "WIDE",
          placementLevel: "GROUND",
          insulationTier: "PUF_50MM",
        },
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list: MatchedVendorQuote[] = Array.isArray(data?.quotes) ? data.quotes : [];
        setMatchedVendors(list);
        const defaults =
          target.vendor?.id && list.some((v) => v.vendorId === target.vendor?.id)
            ? [target.vendor.id]
            : list.slice(0, 3).map((v) => v.vendorId);
        setSelectedVendorIds(defaults);
      })
      .catch(() => {
        if (!cancelled) setMatchedVendors([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVendors(false);
      });

    return () => {
      cancelled = true;
    };
  }, [target, isMultiVendorRfq, activeCountry, deliveryMode, buyerCity]);

  if (!target) return null;

  const toggleVendor = (vid: string) => {
    setSelectedVendorIds((prev) =>
      prev.includes(vid) ? prev.filter((id) => id !== vid) : [...prev, vid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isMultiVendorRfq && selectedVendorIds.length === 0) {
      setError("Select at least one approved vendor to ask for quotes.");
      return;
    }

    setSubmitting(true);
    try {
      const parsedOffer =
        offerAmount.trim() && Number(offerAmount) > 0 ? Number(offerAmount) : undefined;

      const vendorTotals: Record<string, number> = {};
      for (const mv of matchedVendors) {
        if (selectedVendorIds.includes(mv.vendorId)) {
          vendorTotals[mv.vendorId] = mv.totalCost;
        }
      }

      const endpoint =
        target.mode === "MARKETPLACE_LISTING" && target.listingSlug
          ? `/api/marketplace/${encodeURIComponent(target.listingSlug)}/quote`
          : "/api/quotes";

      const payload: Record<string, any> =
        target.mode === "MARKETPLACE_LISTING" && target.listingSlug
          ? {
              vendorIds: isMultiVendorRfq
                ? selectedVendorIds
                : target.vendor?.id
                ? [target.vendor.id]
                : [],
              vendorTotals,
              negotiatedTotal: target.price,
              currency: target.currency,
              offerAmount: parsedOffer,
              buyerPhone: buyerPhone.trim() || undefined,
              messageText: messageText.trim() || undefined,
              customerContact: {
                city: buyerCity.trim() || target.city || "",
                phone: buyerPhone.trim(),
              },
              logistics: { deliveryMode },
            }
          : {
              designId: target.designId,
              vendorIds: selectedVendorIds,
              vendorTotals,
              negotiatedTotal: matchedVendors[0]?.totalCost || target.price || 350000,
              currency: target.currency || "INR",
              offerAmount: parsedOffer,
              messageText:
                messageText.trim() ||
                `Requesting turnkey fabrication & delivery quote for "${target.title}".`,
              customerContact: {
                city: buyerCity.trim(),
                phone: buyerPhone.trim(),
              },
              logistics: { deliveryMode },
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not submit quote request");
      }

      let counters: DesignTelemetryResult | undefined = data.designCounters;
      if (counters && counters.slug) {
        window.dispatchEvent(
          new CustomEvent("myprefabroom:design-telemetry", { detail: counters })
        );
      } else if (target.designSlug && isMultiVendorRfq && !data.designCounters) {
        const resynced = await trackDesignTelemetry(target.designSlug, "increment_quote");
        if (resynced) counters = resynced;
      }

      setSuccessInfo({
        count: Array.isArray(data.quotes) ? data.quotes.length : 1,
        mode: data.mode || (isC2cUsed ? "C2C_INQUIRY" : "VENDOR_RFQ"),
      });

      onQuoted?.({
        listingQuoteCount: data.listingQuoteCount,
        designCounters: counters,
      });
    } catch (err: any) {
      setError(err?.message || "Failed to send request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Request quote for ${target.title}`}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-slate-200 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between p-5 border-b border-slate-200 bg-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 shrink-0">
              <MessageSquareQuote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                {isMultiVendorRfq
                  ? "Ask Verified Vendors for Quotes"
                  : isC2cUsed
                  ? "Send Offer / Inquiry to Seller"
                  : "Request Vendor Quote"}
              </h2>
              <p className="text-xs text-slate-600 truncate">
                {target.title} {target.dimensionsFt ? `• ${target.dimensionsFt}` : ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quote modal"
            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {successInfo ? (
            <div className="p-6 rounded-2xl bg-emerald-50 border border-emerald-300 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <div className="text-base font-extrabold text-emerald-950">
                {successInfo.mode === "C2C_INQUIRY"
                  ? "Inquiry Sent to Cabin Owner!"
                  : `Quote Request Sent to ${successInfo.count} Vendor${successInfo.count > 1 ? "s" : ""}!`}
              </div>
              <p className="text-xs text-emerald-900 max-w-md mx-auto">
                Track vendor counter-offers, chat, and lock milestone orders inside your Profile dashboard.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <a
                  href="/profile"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                >
                  Open My Quotes &amp; Orders →
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {needsAuth && (
                <GoogleAuthPrompt
                  title="Sign in with Google to submit quote requests"
                  description="Signing in links vendor quotes and replies directly to your buyer dashboard."
                  onContinue={() => signIn("google", { callbackUrl: window.location.href })}
                />
              )}

              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-medium">
                  {error}
                </div>
              )}

              {/* Site & Delivery Details */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Delivery City / Site
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={buyerCity}
                      onChange={(e) => setBuyerCity(e.target.value)}
                      placeholder={target.city || "City / PIN"}
                      className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    placeholder="+91 / +1 ..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Delivery Mode
                  </label>
                  <select
                    aria-label="Delivery mode"
                    value={deliveryMode}
                    onChange={(e) => setDeliveryMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  >
                    <option value="READY_BUILT">Ready-Built + Crane</option>
                    <option value="KNOCK_DOWN">Flat-Pack Knock-Down</option>
                    <option value="SELF_PICKUP">Self-Pickup from Yard</option>
                  </select>
                </div>
              </div>

              {/* Multi-Vendor Checklist for Pre-Design */}
              {isMultiVendorRfq && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-emerald-700" />
                      <span>
                        Select Vendors to Request Quotes ({selectedVendorIds.length} selected)
                      </span>
                    </span>
                    {matchedVendors.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedVendorIds(
                            selectedVendorIds.length === matchedVendors.length
                              ? []
                              : matchedVendors.map((v) => v.vendorId)
                          )
                        }
                        className="text-[11px] font-bold text-cyan-800 hover:underline"
                      >
                        {selectedVendorIds.length === matchedVendors.length
                          ? "Clear All"
                          : `Select All (${matchedVendors.length})`}
                      </button>
                    )}
                  </div>

                  {loadingVendors ? (
                    <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                      <span>Matching nearby approved Porta Cabin makers...</span>
                    </div>
                  ) : matchedVendors.length === 0 ? (
                    <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50 text-amber-900">
                      No approved vendors matched for this region yet. Switch country in currency selector or check verified makers directory.
                    </div>
                  ) : (
                    <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                      {matchedVendors.map((v) => {
                        const checked = selectedVendorIds.includes(v.vendorId);
                        const vCur = normalizeCurrencyCode(v.currency, "INR");
                        return (
                          <button
                            key={v.vendorId}
                            type="button"
                            onClick={() => toggleVendor(v.vendorId)}
                            className={`w-full text-left p-3 rounded-2xl border flex items-center justify-between gap-3 transition ${
                              checked
                                ? "bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-300"
                                : "bg-white border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div
                                className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                  checked
                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                    : "bg-white border-slate-300"
                                }`}
                              >
                                {checked && <Check className="w-3 h-3" />}
                              </div>
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                  <span className="truncate">{v.companyName}</span>
                                  {v.kycVerified && (
                                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-600 flex items-center gap-2 mt-0.5">
                                  <span>
                                    {v.city}, {v.countryCode}
                                  </span>
                                  <span>•</span>
                                  <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                                    {v.rating.toFixed(1)}
                                  </span>
                                  <span>•</span>
                                  <span>
                                    {v.leadDays}d lead · {v.warrantyYears}y warranty
                                  </span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono font-extrabold text-emerald-800">
                                {formatMoney(v.totalCost, vCur, { compact: true })}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                ≈ {formatFromCurrency(v.totalCost, vCur, { compact: true })}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Direct Seller Summary for Readymade / Used */}
              {!isMultiVendorRfq && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">
                      {target.vendor ? target.vendor.companyName : target.sellerName || "Seller"}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {target.city || "Location TBD"} {target.countryCode ? `(${target.countryCode})` : ""}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-500">Asking / Est. Price</div>
                    <div className="font-mono font-extrabold text-sm text-emerald-800">
                      {formatMoney(target.price, normalizeCurrencyCode(target.currency, "INR"))}
                    </div>
                  </div>
                </div>
              )}

              {/* Offer & Custom Requirements */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Your Target Budget / Offer ({target.currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(e.target.value)}
                    placeholder={String(Math.round(target.price || 0))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Custom Specs / Site Notes
                  </label>
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="e.g. Need 50mm PUF roof, UPVC sliding windows, crane unloading..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || (isMultiVendorRfq && selectedVendorIds.length === 0)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <MessageSquareQuote className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? "Sending..."
                      : isMultiVendorRfq
                      ? `Send Quote Request (${selectedVendorIds.length})`
                      : isC2cUsed
                      ? "Send Offer / Message"
                      : "Request Vendor Quote"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
