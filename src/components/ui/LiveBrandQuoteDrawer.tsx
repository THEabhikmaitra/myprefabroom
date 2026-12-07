"use client";

import { ExactLocationPicker } from "./ExactLocationPicker";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { useStudioStore } from "@/store/useStudioStore";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { formatMoney } from "@/lib/currency/fxEngine";
import {
  filterAndRankVendors,
  type RankableVendorItem,
  type VendorFilterKey,
  type VendorSortMode,
} from "@/lib/vendors/vendorRanking";
import { GoogleAuthPrompt } from "./GoogleAuthPrompt";
import {
  X,
  Tag,
  Star,
  Clock,
  Shield,
  Sparkles,
  ArrowUpDown,
  Send,
  Building2,
  Check,
  PhoneCall,
  Loader2,
  MapPin,
  User,
  Truck,
} from "lucide-react";

interface VendorQuote extends RankableVendorItem {
  vendorId: string;
  companyName: string;
  logoUrl?: string | null;
  city: string;
  countryCode?: string;
  currency?: string;
  phone?: string;
  rating: number;
  leadDays: number;
  transitDays?: number;
  totalEtaDays?: number;
  warrantyYears: number;
  isSponsored: boolean;
  isPartnerFeatured?: boolean;
  sponsoredBidAmt?: number;
  adHeadline?: string | null;
  subtotal?: number;
  tax?: number;
  taxRatePct?: number;
  transportCost?: number;
  craneOrAssemblyCost?: number;
  totalCost: number;
  normalizedPriceInr: number;
  savingsVsBase: number;
  distanceKm?: number | null;
  inServiceArea?: boolean;
  isLocalCountry?: boolean;
  fulfillmentType?: "DOMESTIC" | "EXPORT";
  incotermHint?: string;
  kycVerified?: boolean;
  supportsMilestones?: boolean;
  shipsInternationally?: boolean;
  knockDownSupported?: boolean;
  sellsRefurbished?: boolean;
  refurbStockCount?: number;
  features: string[];
}

export const LiveBrandQuoteDrawer: React.FC = () => {
  const activeDrawer = useStudioStore((state) => state.activeDrawer);
  const setActiveDrawer = useStudioStore((state) => state.setActiveDrawer);
  const cabins = useStudioStore((state) => state.cabins);
  const equipment = useStudioStore((state) => state.equipment);
  const environment = useStudioStore((state) => state.environment);
  const dayNight = useStudioStore((state) => state.dayNight);
  const logistics = useStudioStore((state) => state.logistics);
  const updateLogistics = useStudioStore((state) => state.updateLogistics);
  const customerContact = useStudioStore((state) => state.customerContact);
  const updateCustomerContact = useStudioStore((state) => state.updateCustomerContact);
  const getBom = useStudioStore((state) => state.getBom);
  const { currency, countryCode, playbook, convertAmount, formatFromCurrency, formatDistance } =
    useCurrency();

  const bom = getBom();

  const [rawVendorQuotes, setRawVendorQuotes] = useState<Omit<VendorQuote, "savingsVsBase">[]>([]);
  const [isLoadingQuotes, setIsLoadingQuotes] = useState(false);
  const [sortBy, setSortBy] = useState<VendorSortMode>("recommended");
  const [activeFilters, setActiveFilters] = useState<VendorFilterKey[]>([]);
  const [viewMode, setViewMode] = useState<"cards" | "matrix">("cards");
  const [emiMonths, setEmiMonths] = useState<number>(36);
  const [emiApr, setEmiApr] = useState<number>(10.5);
  const [activeVendorId, setActiveVendorId] = useState<string | null>(null);
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<
    Array<{ sender: "buyer" | "vendor"; text: string; time: string; offer?: number }>
  >([]);
  const [inputText, setInputText] = useState("");
  const [offerInput, setOfferInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);

  // Fetch live SQLite-calculated quotes whenever drawer opens or logistics/scene changes
  useEffect(() => {
    if (activeDrawer !== "quotes") return;

    let cancelled = false;
    setIsLoadingQuotes(true);

    fetch("/api/quotes/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cabins,
        equipment,
        logistics,
        buyer: {
          countryCode: customerContact.countryCode || countryCode,
          city: customerContact.city,
          latitude: customerContact.latitude,
          longitude: customerContact.longitude,
        },
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        setRawVendorQuotes(data.quotes || []);
      })
      .catch((err) => console.error("Compare quotes error:", err))
      .finally(() => {
        if (!cancelled) setIsLoadingQuotes(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeDrawer,
    cabins,
    equipment,
    logistics,
    countryCode,
    customerContact.countryCode,
    customerContact.city,
    customerContact.latitude,
    customerContact.longitude,
  ]);

  const vendorQuotes: VendorQuote[] = useMemo(() => {
    const baseline = bom.totalCost || 1;
    return rawVendorQuotes.map((q) => {
      const normalized =
        q.normalizedPriceInr || convertAmount(q.totalCost, q.currency || "INR", "INR");
      return {
        ...q,
        normalizedPriceInr: normalized,
        savingsVsBase: baseline - normalized,
      };
    });
  }, [rawVendorQuotes, bom.totalCost, convertAmount]);

  const activeVendor = vendorQuotes.find((v) => v.vendorId === activeVendorId) || null;

  const { sorted: sortedQuotes, featuredSlot } = useMemo(
    () =>
      filterAndRankVendors(vendorQuotes, {
        sortBy,
        filters: activeFilters,
        prefersKnockDown:
          logistics.deliveryMode === "KNOCK_DOWN" || logistics.roadWidth === "NARROW",
      }),
    [vendorQuotes, sortBy, activeFilters, logistics.deliveryMode, logistics.roadWidth]
  );

  const toggleQuoteFilter = (key: VendorFilterKey) => {
    setActiveFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleStartInquiry = (vendor: VendorQuote) => {
    setActiveVendorId(vendor.vendorId);
    setActiveQuoteId(null);
    setFormError(null);
    setNeedsAuth(false);
    setChatMessages([]);
    if (vendor.isSponsored) {
      fetch("/api/quotes/track-ad", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vendorId: vendor.vendorId }),
      }).catch(() => {});
    }
  };

  const handleSubmitQuoteForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVendor) return;
    setFormError(null);

    if (!customerContact.fullName.trim() || !customerContact.phone.trim()) {
      setFormError("Please enter your Name and Phone/WhatsApp number.");
      return;
    }

    if (
      logistics.deliveryMode !== "SELF_PICKUP" &&
      (!customerContact.city.trim() || !customerContact.pincode.trim() || !customerContact.addressLine.trim())
    ) {
      setFormError("Please enter City, PIN Code, and Address for delivery (or choose Self-Pickup).");
      return;
    }

    setIsSending(true);
    const offerVal = offerInput ? parseInt(offerInput.replace(/\D/g, ""), 10) : undefined;
    const isSelfPickup = logistics.deliveryMode === "SELF_PICKUP";
    const floorLabel =
      logistics.placementLevel === "TERRACE"
        ? "Top Terrace"
        : logistics.placementLevel === "MID_FLOOR"
        ? "1st/2nd Floor"
        : "On Ground";

    const gpsNote =
      typeof customerContact.latitude === "number" && typeof customerContact.longitude === "number"
        ? ` [GPS: ${customerContact.latitude.toFixed(5)}, ${customerContact.longitude.toFixed(5)}]`
        : "";

    const summaryText = isSelfPickup
      ? `Actual Quote Request — SELF-PICKUP at yard | Contact: ${customerContact.fullName} (${customerContact.phone})${
          inputText.trim() ? ` | Note: ${inputText.trim()}` : ""
        }`
      : `Actual Quote Request — ${customerContact.addressLine}, ${customerContact.city} - ${customerContact.pincode}${gpsNote} (${floorLabel}, ${
          logistics.roadWidth === "NARROW" ? "<12ft Lane" : "Wide Road"
        }, ${logistics.deliveryMode === "KNOCK_DOWN" ? "Flat-Pack" : "Truck+Crane"}) | Contact: ${
          customerContact.fullName
        } (${customerContact.phone})${inputText.trim() ? ` | Note: ${inputText.trim()}` : ""}`;

    try {
      const payload = {
        vendorId: activeVendor.vendorId,
        currency: activeVendor.currency || "INR",
        negotiatedTotal: offerVal || activeVendor.totalCost,
        offerAmount: offerVal,
        messageText: summaryText,
        designTitle: `${cabins.length || 1}-Module Room (${customerContact.city || "Self-Pickup"})`,
        sceneJson: { environment, dayNight, cabins, equipment, logistics },
        bomJson: bom,
        customerContact,
        logistics,
      };

      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send request");
      setNeedsAuth(false);

      if (data.designCounters && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("myprefabroom:design-telemetry", { detail: data.designCounters })
        );
      }

      setActiveQuoteId(data.quote.id);
      setChatMessages([
        {
          sender: "buyer",
          text: summaryText,
          time: "Just now",
          offer: offerVal,
        },
        {
          sender: "vendor",
          text: `Thank you ${customerContact.fullName}! ${activeVendor.companyName} received your exact site details. Our engineer will verify access & call ${customerContact.phone} with your final quote.`,
          time: "Just now",
        },
      ]);
      setInputText("");
      setOfferInput("");
    } catch (err: any) {
      setFormError(err.message || "Could not submit quote request");
    } finally {
      setIsSending(false);
    }
  };

  const handleFollowUpMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuoteId || !inputText.trim()) return;
    const text = inputText.trim();
    setInputText("");
    setChatMessages((prev) => [...prev, { sender: "buyer", text, time: "Just now" }]);
    setIsSending(true);
    try {
      await fetch("/api/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: activeQuoteId,
          sender: "BUYER",
          messageText: text,
        }),
      });
    } catch {} finally {
      setIsSending(false);
    }
  };

  if (activeDrawer !== "quotes") return null;

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full sm:w-[480px] bg-white backdrop-blur-xl border-l border-slate-300 shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
      <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-white">
        <div className="flex items-center space-x-2.5">
          <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800">
            <Tag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {activeVendor ? "Get Actual Final Price" : "Compare Local Makers"}
            </h2>
            <div className="text-[11px] text-emerald-800">
              {activeVendor
                ? activeVendor.companyName
                : "Live factory rates • Waterproof • 3–7 Yr Warranty"}
            </div>
          </div>
        </div>
        <button
          onClick={() => setActiveDrawer(null)}
          aria-label="Close quotes drawer"
          className="text-slate-600 hover:text-slate-900 p-2 rounded-xl hover:bg-slate-100 transition"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {activeVendor ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Live Price Banner */}
          <div className="p-3.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-[11px] text-emerald-800 font-semibold">
                {logistics.deliveryMode === "SELF_PICKUP"
                  ? "Ex-Factory Self-Pickup Price"
                  : `Landed Estimate (${logistics.placementLevel === "TERRACE" ? "Top Terrace" : logistics.placementLevel === "MID_FLOOR" ? "1st/2nd Flr" : "Ground"})`}
              </div>
              <div className="text-lg font-black font-mono text-slate-900">
                {formatFromCurrency(activeVendor.totalCost, activeVendor.currency || "INR")}
                {(activeVendor.currency || "INR") !== currency && (
                  <span className="ml-2 text-xs font-semibold text-slate-600">
                    ({formatMoney(activeVendor.totalCost, activeVendor.currency || "INR")} maker rate)
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => setActiveVendorId(null)}
              className="text-xs text-slate-700 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 transition"
            >
              ← All Makers
            </button>
          </div>

          {!activeQuoteId ? (
            // Structured Actual Quote Intake Form
            <form
              onSubmit={handleSubmitQuoteForm}
              toolname="request_verified_maker_quote"
              tooldescription="Submit your contact details, delivery address, and optional target offer to request an itemized prefab quote from the selected verified manufacturer."
              className="flex-1 overflow-y-auto p-4 space-y-4 text-xs"
            >
              {formError && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-700 text-red-200 text-xs">
                  {formError}
                </div>
              )}

              {/* 1. Customer Contact */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center space-x-1.5 font-bold text-slate-900">
                  <User className="w-3.5 h-3.5 text-emerald-800" />
                  <span>1. Your Contact Details</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    name="fullName"
                    required
                    placeholder="Full Name *"
                    aria-label="Full Name"
                    toolparamdescription="Buyer full name for the quote request."
                    value={customerContact.fullName}
                    onChange={(e) => updateCustomerContact({ fullName: e.target.value })}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <input
                    type="tel"
                    name="phone"
                    required
                    placeholder="Mobile / WhatsApp *"
                    aria-label="Mobile or WhatsApp number"
                    toolparamdescription="Buyer mobile or WhatsApp contact number with country/area code."
                    value={customerContact.phone}
                    onChange={(e) => updateCustomerContact({ phone: e.target.value })}
                    className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <input
                  type="email"
                  name="email"
                  placeholder="Email (for tracking your quote)"
                  aria-label="Email address"
                  toolparamdescription="Optional buyer email address for quote status updates."
                  value={customerContact.email}
                  onChange={(e) => updateCustomerContact({ email: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              {/* 2. Delivery vs Self-Pickup */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center space-x-1.5 font-bold text-slate-900">
                  <Truck className="w-3.5 h-3.5 text-cyan-800" />
                  <span>2. Delivery or Self-Pickup</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateLogistics({
                        deliveryMode: logistics.deliveryMode === "SELF_PICKUP" ? "READY_BUILT" : logistics.deliveryMode,
                      })
                    }
                    className={`p-2.5 rounded-xl border font-semibold transition text-center ${
                      logistics.deliveryMode !== "SELF_PICKUP"
                        ? "border-cyan-400 bg-cyan-50 text-slate-900"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    Deliver to My Site
                  </button>
                  <button
                    type="button"
                    onClick={() => updateLogistics({ deliveryMode: "SELF_PICKUP" })}
                    className={`p-2.5 rounded-xl border font-semibold transition text-center ${
                      logistics.deliveryMode === "SELF_PICKUP"
                        ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    Self-Pickup ({formatFromCurrency(0, activeVendor.currency || "INR")} Logistics)
                  </button>
                </div>

                {logistics.deliveryMode === "SELF_PICKUP" && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-[11px] text-emerald-800">
                    Pickup from <strong>{activeVendor.companyName}</strong> yard ({activeVendor.city}). Maker loads onto your truck at factory gate.
                  </div>
                )}
              </div>

              {/* 3. Detailed Delivery Location & Floor Level */}
              {logistics.deliveryMode !== "SELF_PICKUP" && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center space-x-1.5 font-bold text-slate-900">
                    <MapPin className="w-3.5 h-3.5 text-amber-800" />
                    <span>3. Exact Delivery Location & Floor</span>
                  </div>

                  <ExactLocationPicker
                    vendorCity={activeVendor.city}
                    vendorName={activeVendor.companyName}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      name="city"
                      required
                      autoComplete="address-level2"
                      placeholder="City / Town *"
                      aria-label="Delivery city or town"
                      toolparamdescription="Destination city or town for prefab room delivery."
                      value={customerContact.city}
                      onChange={(e) => updateCustomerContact({ city: e.target.value })}
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <input
                      type="text"
                      name="pincode"
                      required
                      autoComplete="postal-code"
                      placeholder={`${playbook.postalLabel} *`}
                      aria-label={playbook.postalLabel}
                      toolparamdescription="Delivery postal, ZIP, or PIN code."
                      value={customerContact.pincode}
                      onChange={(e) => updateCustomerContact({ pincode: e.target.value })}
                      className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 font-mono placeholder-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <input
                    type="text"
                    name="addressLine"
                    required
                    placeholder="Full Street / House / Plot Address *"
                    aria-label="Street address"
                    toolparamdescription="Full street, house, plot, or site address for truck/crane routing."
                    value={customerContact.addressLine}
                    onChange={(e) => updateCustomerContact({ addressLine: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />

                  <input
                    type="text"
                    name="landmark"
                    placeholder="Nearby Landmark (optional)"
                    aria-label="Nearby landmark"
                    toolparamdescription="Optional nearby landmark or street access reference."
                    value={customerContact.landmark}
                    onChange={(e) => updateCustomerContact({ landmark: e.target.value })}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />

                  <div className="pt-1">
                    <div className="text-[11px] text-slate-600 mb-1">Placement Floor</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: "GROUND", label: "On Ground" },
                        { id: "MID_FLOOR", label: "1st / 2nd Flr" },
                        { id: "TERRACE", label: "Top Terrace" },
                      ].map((fl) => (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() => updateLogistics({ placementLevel: fl.id as any })}
                          className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition ${
                            logistics.placementLevel === fl.id
                              ? "border-amber-400 bg-amber-50 text-amber-800"
                              : "border-slate-200 bg-white text-slate-600"
                          }`}
                        >
                          {fl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => updateLogistics({ roadWidth: "WIDE", deliveryMode: "READY_BUILT" })}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition ${
                        logistics.roadWidth === "WIDE" && logistics.deliveryMode === "READY_BUILT"
                          ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Wide Road (Truck+Crane)
                    </button>
                    <button
                      type="button"
                      onClick={() => updateLogistics({ roadWidth: "NARROW", deliveryMode: "KNOCK_DOWN" })}
                      className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold transition ${
                        logistics.deliveryMode === "KNOCK_DOWN"
                          ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Narrow Lane (Flat-Pack)
                    </button>
                  </div>
                </div>
              )}

              {/* Optional Target Budget / Question */}
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  name="targetOffer"
                  placeholder={`Target Offer (${activeVendor.currency || "INR"}, opt.)`}
                  aria-label="Target budget offer"
                  toolparamdescription={`Optional target budget offer in ${activeVendor.currency || "INR"}.`}
                  value={offerInput}
                  onChange={(e) => setOfferInput(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 font-mono placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="text"
                  name="buyerQuestion"
                  placeholder="Any question for maker..."
                  aria-label="Question for manufacturer"
                  toolparamdescription="Optional technical, permit, crane, or delivery question for the maker."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
                />
              </div>

              {needsAuth && (
                <GoogleAuthPrompt
                  title="Sign in with Google to send your quote request"
                  description="Sign in once with Google so makers can respond and you can track your quote status."
                  onContinue={() => signIn("google", { callbackUrl: window.location.href })}
                />
              )}

              <button
                type="submit"
                disabled={isSending}
                className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs transition shadow-lg disabled:opacity-50"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <PhoneCall className="w-4 h-4" />}
                <span>
                  {isSending
                    ? "Sending to Maker..."
                    : `Get Actual Final Quote (Est. ${formatFromCurrency(activeVendor.totalCost, activeVendor.currency || "INR")})`}
                </span>
              </button>
            </form>
          ) : (
            // Confirmed Lead Chat Thread
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.map((m, idx) => (
                  <div key={idx} className={`flex flex-col ${m.sender === "buyer" ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] p-3 rounded-2xl text-xs leading-relaxed ${
                        m.sender === "buyer"
                          ? "bg-emerald-600 text-slate-950 font-medium rounded-tr-none"
                          : "bg-slate-100 text-slate-900 rounded-tl-none border border-slate-300"
                      }`}
                    >
                      {m.text}
                      {m.offer && (
                        <div className="mt-1.5 pt-1.5 border-t border-black/20 text-xs font-bold font-mono">
                          My Target Budget: {formatMoney(m.offer, activeVendor.currency || "INR")}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-600 mt-0.5 px-1">{m.time}</span>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleFollowUpMessage}
                toolname="send_quote_followup_message"
                tooldescription="Send a follow-up message or specification question to the manufacturer on this quote thread."
                className="p-4 bg-slate-50 border-t border-slate-200 flex items-center space-x-2"
              >
                <input
                  type="text"
                  name="message"
                  required
                  placeholder="Write follow-up message..."
                  aria-label="Follow-up message"
                  toolparamdescription="Follow-up message text or clarification for the maker."
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={isSending}
                  aria-label="Send message"
                  className="p-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="p-4 border-b border-slate-200 bg-white space-y-2.5 text-xs">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
              <span className="text-[11px] text-slate-700">
                {logistics.condition === "NEW"
                  ? "New"
                  : logistics.condition === "REFURB_READY"
                  ? "2nd Hand Refurbished"
                  : "Used Shell"}{" "}
                •{" "}
                {logistics.deliveryMode === "SELF_PICKUP"
                  ? `Self-Pickup (${formatFromCurrency(0, currency)} Logistics)`
                  : `${formatDistance(logistics.distanceKm)} • ${
                      logistics.deliveryMode === "KNOCK_DOWN" ? "Flat-Pack" : "Truck+Crane"
                    }`}
              </span>
              <button
                onClick={() => setActiveDrawer("logistics")}
                className="text-[11px] font-bold text-cyan-800 hover:underline"
              >
                Change
              </button>
            </div>
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-300 text-[11px]">
                  {(
                    [
                      { id: "recommended", label: "Recommended" },
                      { id: "nearby", label: "Nearby" },
                      { id: "price_asc", label: "Low → High" },
                      { id: "price_desc", label: "High → Low" },
                      { id: "quickest", label: "Quickest" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortBy(opt.id)}
                      className={`px-2 py-1 rounded-lg transition ${
                        sortBy === opt.id
                          ? "bg-emerald-600 text-white font-bold"
                          : "text-slate-700 hover:text-slate-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center space-x-1 bg-slate-100 p-0.5 rounded-xl border border-slate-300 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode("cards")}
                    className={`px-2 py-1 rounded-lg transition ${
                      viewMode === "cards"
                        ? "bg-cyan-600 text-white font-bold"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("matrix")}
                    className={`px-2 py-1 rounded-lg transition ${
                      viewMode === "matrix"
                        ? "bg-cyan-600 text-white font-bold"
                        : "text-slate-700 hover:text-slate-900"
                    }`}
                  >
                    Table
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1 text-[10px]">
                {(
                  [
                    { id: "within_radius", label: "Near Me" },
                    { id: "flat_pack", label: "Flat-Pack" },
                    { id: "refurbished", label: "Used/Refurb" },
                    { id: "warranty_5y", label: "5yr+ Warranty" },
                    { id: "milestones_ok", label: "Stage Pay" },
                    { id: "export_capable", label: "Global Export" },
                  ] as const
                ).map((f) => {
                  const active = activeFilters.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleQuoteFilter(f.id)}
                      className={`px-2 py-0.5 rounded-full border font-semibold transition ${
                        active
                          ? "bg-cyan-700 border-cyan-700 text-white"
                          : "bg-slate-50 border-slate-300 text-slate-700 hover:border-cyan-500"
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
            {isLoadingQuotes ? (
              <div className="flex items-center justify-center py-12 text-xs text-slate-600 space-x-2">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-800" />
                <span>Calculating live factory quotes...</span>
              </div>
            ) : sortedQuotes.length === 0 ? (
              <div className="p-6 rounded-2xl border border-slate-200 bg-slate-50 text-center space-y-3 text-xs">
                <p className="font-semibold text-slate-900">No approved manufacturers onboarded yet</p>
                <p className="text-xs text-slate-600 max-w-xs mx-auto">
                  Fabricators can apply via Partner Signup to appear in live local price comparisons.
                </p>
                <div className="flex justify-center gap-2">
                  <Link title="Create Maker / Vendor Account"
                    href="/vendor"
                    className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 font-semibold"
                  >
                    Create Vendor Account
                  </Link>
                </div>
              </div>
            ) : viewMode === "matrix" ? (
              <div className="space-y-3">
                <div className="space-y-1.5 text-[11px] bg-white p-2.5 rounded-xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-700 font-medium">
                      Indicative EMI (~{emiApr.toFixed(1)}% · non-binding)
                    </span>
                    <div className="flex gap-1">
                      {[12, 24, 36, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setEmiMonths(m)}
                          className={`px-2 py-0.5 rounded-lg font-mono ${
                            emiMonths === m ? "bg-emerald-600 text-white font-bold" : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="quote-apr-slider" className="text-[10px] text-slate-600 shrink-0">
                      Est. APR %:
                    </label>
                    <input
                      id="quote-apr-slider"
                      type="range"
                      min={8}
                      max={18}
                      step={0.5}
                      value={emiApr}
                      onChange={(e) => setEmiApr(Number(e.target.value))}
                      className="flex-1 accent-emerald-600"
                    />
                  </div>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-50">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th className="p-2.5">Maker</th>
                        <th className="p-2.5 text-right">Landed</th>
                        <th className="p-2.5 text-right">EMI/mo</th>
                        <th className="p-2.5 text-center">ETA</th>
                        <th className="p-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-800">
                      {sortedQuotes.map((q) => {
                        const r = emiApr / 100 / 12;
                        const emi = Math.round(
                          (q.totalCost * r * Math.pow(1 + r, emiMonths)) /
                            (Math.pow(1 + r, emiMonths) - 1)
                        );
                        return (
                          <tr key={q.vendorId} className="hover:bg-white">
                            <td className="p-2.5">
                              <div className="flex items-center gap-2">
                                {q.logoUrl && (
                                  <img
                                    title={`${q.companyName} logo`}
                                    loading="lazy"
                                    decoding="async"
                                    src={q.logoUrl}
                                    alt={`${q.companyName} logo`}
                                    className="w-6 h-6 rounded-md border border-slate-200 bg-white object-contain shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 leading-tight">{q.companyName}</div>
                                  <div className="text-[10px] text-slate-600">{q.city} · {q.warrantyYears}yr ★{q.rating}</div>
                                </div>
                              </div>
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-emerald-800 whitespace-nowrap">
                              {formatFromCurrency(q.totalCost, q.currency || "INR", { compact: true })}
                            </td>
                            <td className="p-2.5 text-right font-mono text-cyan-800 whitespace-nowrap">
                              {formatFromCurrency(emi, q.currency || "INR")}
                            </td>
                            <td className="p-2.5 text-center font-mono">{q.leadDays}d</td>
                            <td className="p-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleStartInquiry(q)}
                                className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold"
                              >
                                Quote
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <>
                {featuredSlot && sortBy !== "recommended" && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold text-amber-900">
                        Featured Partner Spotlight
                      </span>
                      <div className="font-bold text-slate-900 truncate">
                        {featuredSlot.companyName} ·{" "}
                        {formatFromCurrency(featuredSlot.totalCost, featuredSlot.currency || "INR")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartInquiry(featuredSlot)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] shrink-0"
                    >
                      Quote
                    </button>
                  </div>
                )}
                {sortedQuotes.map((q) => (
                  <div
                    key={q.vendorId}
                    className={`p-4 rounded-2xl border transition-all ${
                      q.isSponsored
                        ? "border-amber-300 bg-amber-50/30 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {q.isSponsored ? (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-[10px] font-bold text-amber-800">
                            <Sparkles className="w-3 h-3 text-amber-800" />
                            <span>FEATURED</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-slate-600">
                            {q.kycVerified ? "TAX VERIFIED" : "LISTED MAKER"}
                          </span>
                        )}
                        {q.fulfillmentType === "EXPORT" ? (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 text-[10px] font-semibold">
                            Export Flat-Pack
                          </span>
                        ) : q.distanceKm ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-semibold">
                            {formatDistance(q.distanceKm)}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center space-x-1 text-amber-800 text-xs font-semibold">
                        <Star className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{q.rating}</span>
                      </div>
                    </div>

                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {q.logoUrl && (
                          <img
                            title={`${q.companyName} logo`}
                            loading="lazy"
                            decoding="async"
                            src={q.logoUrl}
                            alt={`${q.companyName} logo`}
                            className="w-9 h-9 rounded-xl border border-slate-200 bg-white object-contain shrink-0 mt-0.5"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900">{q.companyName}</h3>
                          {q.isSponsored && q.adHeadline && (
                            <div className="text-[11px] text-amber-800 font-medium">{q.adHeadline}</div>
                          )}
                          <div className="flex items-center space-x-1 text-xs text-slate-600 mt-0.5">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>
                              {q.city}
                              {q.countryCode ? `, ${q.countryCode}` : ""}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold font-mono text-emerald-800">
                          {formatFromCurrency(q.totalCost, q.currency || "INR")}
                        </div>
                        {(q.currency || "INR") !== currency && (
                          <div className="text-[10px] text-slate-600 font-mono">
                            Maker: {formatMoney(q.totalCost, q.currency || "INR")}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-600 font-mono">
                          {logistics.deliveryMode === "SELF_PICKUP"
                            ? "Self-Pickup (Ex-Works)"
                            : `incl. ${formatFromCurrency((q.transportCost || 0) + (q.craneOrAssemblyCost || 0), q.currency || "INR", { compact: true })} logistics`}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 my-3 py-2 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="flex items-center space-x-1.5 text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-cyan-800" />
                        <span>
                          Est. <strong>{q.totalEtaDays || q.leadDays}d</strong>
                        </span>
                      </div>
                      <div className="flex items-center space-x-1.5 text-slate-700">
                        <Shield className="w-3.5 h-3.5 text-emerald-800" />
                        <span>
                          <strong>{q.warrantyYears} Yr</strong> Warranty
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 mb-3.5 text-[11px] text-slate-700">
                      {q.features.map((f, idx) => (
                        <div key={idx} className="flex items-center space-x-1.5">
                          <Check className="w-3 h-3 text-emerald-800 shrink-0" />
                          <span>{f}</span>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => handleStartInquiry(q)}
                      className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs transition"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Get Actual Final Price</span>
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
};
