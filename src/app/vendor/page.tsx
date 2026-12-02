"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { signIn, signOut, useSession } from "next-auth/react";
import {
  Building2,
  DollarSign,
  Sparkles,
  Save,
  ArrowLeft,
  Sliders,
  Inbox,
  TrendingUp,
  CheckCircle2,
  XCircle,
  Send,
  ExternalLink,
  Clock,
  Shield,
  MessageSquare,
  Percent,
  Truck,
  Recycle,
  Lock,
  AlertTriangle,
  LogOut,
  Loader2,
} from "lucide-react";
import { DEFAULT_VENDOR_LOGISTICS } from "@/lib/logisticsEngine";
import { GlobalLocationSelect, type SelectedGlobalLocation } from "@/components/geo/GlobalLocationSelect";
import { BrandLogoInput } from "@/components/vendor/BrandLogoInput";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import {
  POPULAR_CURRENCIES,
  convertCurrency,
  formatMoney,
  getRatePerInr,
  normalizeCurrencyCode,
  resolveCurrencyForCountry,
} from "@/lib/currency/fxEngine";
import { currencySymbolFor } from "@/lib/geo/worldGeo";
import { VendorLogisticsSettings } from "@/types";

type VendorTab = "leads" | "rates" | "factory";

export default function VendorPortalPage() {
  const { data: session, status: sessionStatus, update: updateSession } = useSession();
  const { ratesPerInr } = useCurrency();
  const [activeTab, setActiveTab] = useState<VendorTab>("leads");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authStatusCode, setAuthStatusCode] = useState<number | null>(null);
  const [selectedVendorId, setSelectedVendorId] = useState<string>("");
  const [allVendors, setAllVendors] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [masterElements, setMasterElements] = useState<any[]>([]);
  const [masterAttributes, setMasterAttributes] = useState<any[]>([]);
  const [rateCards, setRateCards] = useState<Record<string, number>>({});
  const [attributeMods, setAttributeMods] = useState<Record<string, number>>({});

  // Self-Serve Vendor Onboarding Form (for signed-in BUYER accounts)
  const [regCompanyName, setRegCompanyName] = useState("");
  const [regLogoUrl, setRegLogoUrl] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regLocMeta, setRegLocMeta] = useState<Partial<SelectedGlobalLocation>>({});
  const [regStreetAddress, setRegStreetAddress] = useState("");
  const [regPostalCode, setRegPostalCode] = useState("");
  const [regTagline, setRegTagline] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regContactEmail, setRegContactEmail] = useState("");
  const [regLeadDays, setRegLeadDays] = useState(10);
  const [regWarrantyYears, setRegWarrantyYears] = useState(5);
  const [regCurrency, setRegCurrency] = useState("USD");
  const [isRegistering, setIsRegistering] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  // Factory Profile Fields
  const [companyName, setCompanyName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [city, setCity] = useState("");
  const [countryCode, setCountryCode] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [stateCode, setStateCode] = useState("");
  const [streetAddress, setStreetAddress] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [tagline, setTagline] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [serviceAreas, setServiceAreas] = useState<any[]>([]);
  const [phone, setPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [leadDays, setLeadDays] = useState(10);
  const [warrantyYears, setWarrantyYears] = useState(5);
  const [isSponsored, setIsSponsored] = useState(true);
  const [sponsoredBidAmt, setSponsoredBidAmt] = useState(45.0);
  const [logisticsSettings, setLogisticsSettings] = useState<VendorLogisticsSettings>(DEFAULT_VENDOR_LOGISTICS);

  // Leads & Quote Inbox
  const [quotes, setQuotes] = useState<any[]>([]);
  const [activeQuote, setActiveQuote] = useState<any>(null);
  const [replyText, setReplyText] = useState("");
  const [counterOffer, setCounterOffer] = useState("");

  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user?.email && !regContactEmail) {
      setRegContactEmail(session.user.email);
    }
  }, [session?.user?.email, regContactEmail]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const cName = sp.get("cityName") || sp.get("city") || "";
    const cCode = sp.get("country") || "";
    const sCode = sp.get("state") || "";
    if (cName && !regCity) {
      const label = [cName, sCode, cCode].filter(Boolean).join(", ");
      setRegCity(label);
      setRegLocMeta({
        countryCode: cCode.toUpperCase(),
        stateCode: sCode.toUpperCase(),
        cityName: cName,
      });
      if (cCode) setRegCurrency(resolveCurrencyForCountry(cCode, "USD"));
    }
  }, [regCity]);

  const fetchVendorData = useCallback(async (vendorIdOverride?: string) => {
    try {
      setAuthError(null);
      setAuthStatusCode(null);
      const qs = vendorIdOverride ? `?vendorId=${vendorIdOverride}` : "";
      const [rateRes, quotesRes] = await Promise.all([
        fetch(`/api/vendor/rate-cards${qs}`),
        fetch(`/api/quotes${qs}`),
      ]);

      if (rateRes.status === 401 || rateRes.status === 403) {
        const errBody = await rateRes.json().catch(() => ({}));
        setAuthStatusCode(rateRes.status);
        setAuthError(errBody.error || "Sign in with a Maker / Vendor or Admin account to open this console.");
        return;
      }

      const data = await rateRes.json();
      const qData = await quotesRes.json();

      if (data.allVendors) setAllVendors(data.allVendors);

      if (data.profile) {
        setProfile(data.profile);
        setSelectedVendorId(data.profile.id);
        setCompanyName(data.profile.companyName || "");
        setCity(data.profile.city || "");
        setCountryCode(data.profile.countryCode || "");
        setCurrency(
          normalizeCurrencyCode(
            data.profile.currency,
            resolveCurrencyForCountry(data.profile.countryCode, "INR")
          )
        );
        setStateCode(data.profile.stateCode || "");
        setStreetAddress(data.profile.streetAddress || "");
        setPostalCode(data.profile.postalCode || "");
        setTagline(data.profile.tagline || "");
        setWebsiteUrl(data.profile.websiteUrl || "");
        setLogoUrl(data.profile.logoUrl || "");
        setServiceAreas(data.profile.serviceAreas || []);
        setPhone(data.profile.phone || "");
        setContactEmail(data.profile.contactEmail || "");
        setLeadDays(data.profile.leadDays || 12);
        setWarrantyYears(data.profile.warrantyYears || 5);
        setIsSponsored(Boolean(data.profile.isSponsored));
        setSponsoredBidAmt(data.profile.sponsoredBidAmt || 0);

        const cardMap: Record<string, number> = {};
        const modMap: Record<string, number> = {};
        data.profile.rateCards?.forEach((rc: any) => {
          if (rc.elementCode === "__VENDOR_LOGISTICS__") return;
          cardMap[rc.elementCode] = rc.baseUnitPrice;
          try {
            Object.assign(modMap, JSON.parse(rc.attributeModifiersJson || "{}"));
          } catch {}
        });

        setRateCards(cardMap);
        setAttributeMods(modMap);
      }

      if (data.logisticsSettings) {
        setLogisticsSettings({ ...DEFAULT_VENDOR_LOGISTICS, ...data.logisticsSettings });
      }

      setMasterElements(data.masterElements || []);
      setMasterAttributes(data.masterAttributes || []);

      const loadedQuotes = qData.quotes || [];
      setQuotes(loadedQuotes);
      if (loadedQuotes.length > 0) {
        setActiveQuote((prev: any) =>
          prev ? loadedQuotes.find((q: any) => q.id === prev.id) || loadedQuotes[0] : loadedQuotes[0]
        );
      } else {
        setActiveQuote(null);
      }
    } catch (err) {
      console.error("Error loading vendor data:", err);
    }
  }, []);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus === "unauthenticated") {
      setAuthStatusCode(401);
      setAuthError("Sign in with a Maker / Vendor or Admin account to open this console.");
      return;
    }
    fetchVendorData();
  }, [sessionStatus, fetchVendorData]);

  const handleVendorSwitch = (newVendorId: string) => {
    setStatusMessage(null);
    setActiveQuote(null);
    fetchVendorData(newVendorId);
  };

  const handleCreateVendorAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegistering(true);
    setRegError(null);
    try {
      const res = await fetch("/api/vendor/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyName: regCompanyName,
          logoUrl: regLogoUrl || undefined,
          city: regCity,
          currency: regCurrency,
          countryCode: regLocMeta.countryCode,
          stateCode: regLocMeta.stateCode,
          cityName: regLocMeta.cityName,
          neighborhood: regLocMeta.neighborhood,
          locality: regLocMeta.locality,
          latitude: regLocMeta.lat,
          longitude: regLocMeta.lng,
          streetAddress: regStreetAddress,
          postalCode: regPostalCode,
          tagline: regTagline,
          phone: regPhone,
          contactEmail: regContactEmail,
          leadDays: regLeadDays,
          leadTimeDays: regLeadDays,
          warrantyYears: regWarrantyYears,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not create vendor account.");
      }
      await updateSession?.().catch(() => {});
      setStatusMessage("Vendor account created! Configure your unit rates and factory logistics below.");
      await fetchVendorData();
    } catch (err: any) {
      setRegError(err.message || "Could not create vendor account.");
    } finally {
      setIsRegistering(false);
    }
  };

  const vendorCurrency = normalizeCurrencyCode(currency, profile?.currency || "INR");
  const vendorSym = currencySymbolFor(vendorCurrency).trim() || vendorCurrency;
  const toVendorBaseline = (inrAmount: number) =>
    vendorCurrency === "INR"
      ? inrAmount
      : Math.round(convertCurrency(inrAmount, "INR", vendorCurrency, ratesPerInr));

  const handleSwitchVendorCurrency = (nextRaw: string) => {
    const prevCur = vendorCurrency;
    const nextCur = normalizeCurrencyCode(nextRaw, prevCur);
    if (nextCur === prevCur) return;
    const factor = getRatePerInr(nextCur, ratesPerInr) / (getRatePerInr(prevCur, ratesPerInr) || 1);
    const scaleVal = (v: number) => {
      const scaled = v * factor;
      return scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(2));
    };
    const nextCards: Record<string, number> = {};
    masterElements.forEach((el) => {
      const curVal = rateCards[el.code] !== undefined ? rateCards[el.code] : toVendorBaseline(el.baseCost);
      nextCards[el.code] = scaleVal(curVal);
    });
    const nextMods: Record<string, number> = {};
    masterAttributes.forEach((a) => {
      const curVal =
        attributeMods[a.code] !== undefined ? attributeMods[a.code] : toVendorBaseline(a.costModifier);
      nextMods[a.code] = scaleVal(curVal);
    });
    setRateCards(nextCards);
    setAttributeMods(nextMods);
    setLogisticsSettings((prev) => ({
      ...prev,
      transportPerKm20ft: Math.max(1, scaleVal(prev.transportPerKm20ft)),
      transportPerKm40ft: Math.max(1, scaleVal(prev.transportPerKm40ft)),
      craneGroundFee: scaleVal(prev.craneGroundFee),
      craneTerraceFee: scaleVal(prev.craneTerraceFee),
      knockDownPerKm: Math.max(1, scaleVal(prev.knockDownPerKm)),
      knockDownAssemblyFee: scaleVal(prev.knockDownAssemblyFee),
      flyRoofCanopyPrice: scaleVal(prev.flyRoofCanopyPrice),
    }));
    setSponsoredBidAmt((b) => Math.max(1, scaleVal(b)));
    setCurrency(nextCur);
    setStatusMessage(`Draft pricing converted ${prevCur} → ${nextCur}. Click Publish Rates to save.`);
  };

  // Bulk Margin / Market Steel Adjuster (Real Fabricator Tool)
  const applyBulkMargin = (pctDelta: number) => {
    const multiplier = 1 + pctDelta / 100;
    const step = vendorCurrency === "INR" ? 100 : 10;
    const updated: Record<string, number> = {};
    masterElements.forEach((el) => {
      const curr = rateCards[el.code] !== undefined ? rateCards[el.code] : toVendorBaseline(el.baseCost);
      updated[el.code] = Math.round((curr * multiplier) / step) * step;
    });
    setRateCards(updated);
    setStatusMessage(
      `Adjusted all ${vendorCurrency} unit rates by ${pctDelta > 0 ? "+" : ""}${pctDelta}%. Click Save to publish.`
    );
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);

    try {
      const rateCardUpdates = masterElements.map((el) => ({
        elementCode: el.code,
        baseUnitPrice:
          rateCards[el.code] !== undefined ? rateCards[el.code] : toVendorBaseline(el.baseCost),
        attributeModifiersJson: JSON.stringify(attributeMods),
        leadTimeDays: leadDays,
        warrantyNotes: `${warrantyYears}-Yr Structural & Leak Warranty`,
      }));

      const res = await fetch("/api/vendor/rate-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: profile?.id,
          profileUpdates: {
            companyName,
            logoUrl,
            city,
            currency: vendorCurrency,
            countryCode: countryCode || undefined,
            stateCode: stateCode || undefined,
            streetAddress,
            postalCode,
            tagline,
            websiteUrl,
            phone,
            contactEmail,
            leadDays,
            warrantyYears,
            isSponsored,
            sponsoredBidAmt,
          },
          rateCardUpdates,
          logisticsSettings,
        }),
      });

      if (res.ok) {
        setStatusMessage("Saved & live! Buyers comparing quotes in 3D Studio now see your updated prices.");
        await fetchVendorData(profile?.id);
      } else {
        setStatusMessage("Failed to save vendor settings.");
      }
    } catch (err: any) {
      setStatusMessage(`Error: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddServiceArea = async (loc: SelectedGlobalLocation) => {
    try {
      const res = await fetch("/api/vendor/service-areas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vendorId: profile?.id,
          countryCode: loc.countryCode,
          stateCode: loc.stateCode || loc.stateName,
          cityName: loc.cityName,
          neighborhood: loc.neighborhood,
          locality: loc.locality,
        }),
      });
      const data = await res.json();
      if (res.ok && data.serviceArea) {
        setServiceAreas((prev) => {
          const rest = prev.filter((x) => x.id !== data.serviceArea.id);
          return [data.serviceArea, ...rest];
        });
        setStatusMessage(`Added service listing in ${loc.cityName}!`);
      } else {
        setStatusMessage(data.error || "Could not add service location.");
      }
    } catch {}
  };

  const handleRemoveServiceArea = async (id: string) => {
    try {
      const qs = new URLSearchParams({ id, ...(profile?.id ? { vendorId: profile.id } : {}) });
      const res = await fetch(`/api/vendor/service-areas?${qs.toString()}`, { method: "DELETE" });
      if (res.ok) {
        setServiceAreas((prev) => prev.filter((x) => x.id !== id));
      }
    } catch {}
  };

  const handleQuoteAction = async (status?: string, quickText?: string) => {
    if (!activeQuote) return;
    const msg = quickText ?? replyText.trim();
    const offerNum = counterOffer ? parseInt(counterOffer.replace(/\D/g, ""), 10) : undefined;

    if (!msg && !offerNum && !status) return;

    const qCur = normalizeCurrencyCode(activeQuote.currency || profile?.currency, vendorCurrency);

    try {
      const res = await fetch("/api/quotes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: activeQuote.id,
          sender: "VENDOR",
          messageText:
            msg ||
            (status === "ACCEPTED"
              ? `Offer accepted at ${formatMoney(activeQuote.negotiatedTotal || 0, qCur)}! Ready for dispatch.`
              : status === "REJECTED"
              ? "Unable to fulfill at this target budget. Please revise."
              : `Revised quote: ${formatMoney(offerNum || 0, qCur)}`),
          offerAmount: offerNum,
          status,
        }),
      });
      const data = await res.json();
      if (data.quote) {
        setReplyText("");
        setCounterOffer("");
        await fetchVendorData(profile?.id);
      }
    } catch (err) {
      console.error("Failed to update quote:", err);
    }
  };

  // Sample 20ft Terrace Room Live Preview Price (20ft cabin + sliding door + panoramic window + Split AC + tax)
  const samplePrice = Math.round(
    ((rateCards["CABIN_20FT"] ?? toVendorBaseline(185000)) +
      (rateCards["DOOR_SLIDING_GLASS"] ?? toVendorBaseline(28000)) +
      (rateCards["WINDOW_PANORAMIC"] ?? toVendorBaseline(21000)) +
      (rateCards["AC_SPLIT_INVERTER"] ?? toVendorBaseline(38500)) +
      (attributeMods["FINISH_DESERT_BEIGE"] ?? toVendorBaseline(2500))) *
      1.18
  );

  // Compute live ad rank among all vendors
  const rankedVendors = [...allVendors].sort((a, b) => {
    const aSp = a.id === profile?.id ? isSponsored : a.isSponsored;
    const bSp = b.id === profile?.id ? isSponsored : b.isSponsored;
    const aBid = a.id === profile?.id ? sponsoredBidAmt : a.sponsoredBidAmt;
    const bBid = b.id === profile?.id ? sponsoredBidAmt : b.sponsoredBidAmt;
    if (aSp && !bSp) return -1;
    if (!aSp && bSp) return 1;
    return bBid - aBid;
  });
  const myRank = rankedVendors.findIndex((v) => v.id === profile?.id) + 1;

  const pendingLeadCount = quotes.filter((q) => q.status === "PENDING" || q.status === "NEGOTIATING").length;
  const pipelineTotal = quotes.reduce((sum, q) => {
    const qCur = normalizeCurrencyCode(q.currency || profile?.currency, vendorCurrency);
    return sum + convertCurrency(q.negotiatedTotal || 0, qCur, vendorCurrency, ratesPerInr);
  }, 0);

  let activeMessages: any[] = [];
  if (activeQuote?.messagesJson) {
    try {
      activeMessages = JSON.parse(activeQuote.messagesJson);
    } catch {}
  }
  const activeSiteSheet = activeMessages.find((m) => m.siteSheet)?.siteSheet || null;

  // Dynamic Grouping by MasterElement category (Admin additions appear immediately!)
  const elementGroups = [
    {
      label: "Cabins & Containers",
      items: masterElements.filter((el) => el.category === "CABIN"),
    },
    {
      label: "Doors & Windows",
      items: masterElements.filter((el) => el.category === "DOOR" || el.category === "WINDOW"),
    },
    {
      label: "AC, Solar, Bath, Stairs & Interiors",
      items: masterElements.filter((el) =>
        ["EQUIPMENT", "POD", "STAIRS"].includes(el.category)
      ),
    },
  ];

  if (authError || !profile) {
    const signedInUser = session?.user as
      | { email?: string | null; name?: string | null; role?: string | null }
      | undefined;
    const isUnauthenticated =
      authStatusCode === 401 || (!signedInUser && sessionStatus !== "authenticated");
    const canSelfRegisterVendor =
      Boolean(signedInUser) && signedInUser?.role !== "ADMIN" && authStatusCode === 403;

    return (
      <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-4">
        <div className="max-w-lg w-full p-6 sm:p-7 rounded-3xl bg-white border border-slate-200 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <Link title="Back to 3D Studio"
              href="/"
              className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-emerald-800" />
              <span>3D Studio</span>
            </Link>
            {signedInUser?.email && (
              <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-[11px] text-slate-700 truncate max-w-[230px]">
                {signedInUser.email}
              </span>
            )}
          </div>

          {canSelfRegisterVendor ? (
            <form onSubmit={handleCreateVendorAccount} className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-slate-900">Create Your Vendor / Maker Account</h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Upgrade your account to publish prefab factory rates, lead times, and receive buyer quote requests.
                  </p>
                </div>
              </div>

              {regError && (
                <div className="p-3 rounded-xl bg-red-950/50 border border-red-800 text-xs text-red-300">
                  {regError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-1">Factory / Brand Name *</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Bharat Modular Cabins Pvt Ltd"
                    value={regCompanyName}
                    onChange={(e) => setRegCompanyName(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <BrandLogoInput
                    idPrefix="reg"
                    label="Brand / Factory Logo (Optional)"
                    value={regLogoUrl}
                    onChange={setRegLogoUrl}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-[11px] text-slate-600 mb-1">City / Manufacturing Hub *</label>
                  <GlobalLocationSelect
                    compact
                    label="Pick Factory Country / State / City / Locality"
                    onSelect={(loc) => {
                      setRegCity(loc.formattedCity);
                      setRegLocMeta(loc);
                      if (loc.countryCode) {
                        setRegCurrency(resolveCurrencyForCountry(loc.countryCode, "USD"));
                      }
                    }}
                  />
                  <input
                    type="text"
                    required
                    minLength={2}
                    placeholder="e.g. Pune, Maharashtra, IN or Austin, Texas, US"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Workshop Street Address</label>
                    <input
                      type="text"
                      placeholder="Plot / Industrial Road / Area"
                      value={regStreetAddress}
                      onChange={(e) => setRegStreetAddress(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Postal / ZIP / PIN Code</label>
                    <input
                      type="text"
                      placeholder="e.g. 411019 or 78702"
                      value={regPostalCode}
                      onChange={(e) => setRegPostalCode(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Short Business Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Backyard offices, insulated farm cabins & rooftop rooms with crane delivery"
                    value={regTagline}
                    onChange={(e) => setRegTagline(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Phone / WhatsApp</label>
                  <input
                    type="tel"
                    placeholder="e.g. +91 98765 43210"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Business Contact Email</label>
                  <input
                    type="email"
                    placeholder="factory@company.com"
                    value={regContactEmail}
                    onChange={(e) => setRegContactEmail(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Dispatch Days</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={regLeadDays}
                      onChange={(e) => setRegLeadDays(Math.max(1, Number(e.target.value) || 10))}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Warranty (Yrs)</label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={regWarrantyYears}
                      onChange={(e) => setRegWarrantyYears(Math.max(1, Number(e.target.value) || 5))}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-1">Quoting &amp; Billing Currency *</label>
                  <select
                    value={regCurrency}
                    onChange={(e) => setRegCurrency(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                  >
                    {POPULAR_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code} — {c.label} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                New maker profiles start with <span className="text-amber-800 font-semibold">PENDING</span> verification. You can configure unit rate cards right away; buyers see your live quotes once Admin approves your factory.
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isRegistering}
                  className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-bold text-xs transition disabled:opacity-60"
                >
                  {isRegistering && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isRegistering ? "Creating Vendor Account..." : "Create Vendor Account & Open Portal"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/vendor" })}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Switch Account</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="text-lg font-bold text-slate-900">Maker / Vendor Partner Portal</h1>
              <p className="text-xs text-slate-600">
                {authError || "Sign in with a Maker / Vendor or Admin account to publish factory rate cards, delivery hubs, and receive buyer quotes."}
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {isUnauthenticated ? (
                  <button
                    type="button"
                    onClick={() => signIn("google", { callbackUrl: "/vendor" })}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs"
                  >
                    Continue with Google
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => fetchVendorData()}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold text-xs"
                  >
                    Retry Portal Access
                  </button>
                )}
                <Link title="Open 3D Studio"
                  href="/"
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold"
                >
                  3D Studio
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <a
              href="/"
              className="p-2 rounded-xl bg-slate-100 text-slate-700 hover:text-slate-900 transition"
              title="Back to 3D Studio"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div className="flex items-center space-x-2">
              {logoUrl ? (
                <img
                  title={`${companyName || "Vendor"} logo`}
                  loading="lazy"
                  decoding="async"
                  src={logoUrl}
                  alt={`${companyName || "Vendor"} logo`}
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white object-contain shrink-0"
                />
              ) : (
                <Building2 className="w-5 h-5 text-amber-800" />
              )}
              <div>
                <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                  {companyName || "Maker & Vendor Console"}
                </h1>
                <div className="text-[10px] text-slate-600 hidden sm:block">
                  Manage live buyer quotes, factory pricing & featured ad rank
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {profile && (
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 font-mono text-[11px] font-bold text-emerald-800">
                {vendorCurrency} ({vendorSym})
              </span>
            )}
            {allVendors.length > 1 && profile && (
              <select
                aria-label="Select vendor account"
                value={selectedVendorId}
                onChange={(e) => handleVendorSwitch(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-xs text-slate-900 font-semibold focus:outline-none focus:border-amber-400"
              >
                {allVendors.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.companyName} ({v.city.split("/")[0].trim()})
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => handleSaveSettings()}
              disabled={isSaving || !profile}
              className="hidden sm:flex items-center space-x-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs transition shadow-md disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? "Saving..." : "Publish Rates"}</span>
            </button>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/auth/signin" })}
              className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900 transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {profile && profile.approvalStatus !== "APPROVED" && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-800 flex items-center space-x-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-800 shrink-0" />
            <span>
              <strong>Account Status: {profile.approvalStatus}.</strong> You can pre-configure your rate cards and logistics now. Buyers will see your quotes once Admin approves your factory.
              {profile.approvalNotes ? ` Note: ${profile.approvalNotes}` : ""}
            </span>
          </div>
        )}
        {statusMessage && (
          <div className="p-3.5 rounded-2xl bg-white border border-emerald-500/50 text-xs text-emerald-800 font-medium flex items-center justify-between">
            <span>{statusMessage}</span>
            <button onClick={() => setStatusMessage(null)} className="text-slate-600 hover:text-slate-900 px-2">
              ×
            </button>
          </div>
        )}

        {/* Top Fabricator KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl bg-white border border-slate-200">
            <div className="text-[11px] text-slate-600 font-medium">Open Customer Leads</div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-black font-mono text-emerald-800">{pendingLeadCount}</span>
              <span className="text-[11px] text-slate-600 font-mono">
                {formatMoney(pipelineTotal, vendorCurrency, { compact: true })} pipeline
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200">
            <div className="text-[11px] text-slate-600 font-medium">Sample 160 sq.ft Quote ({vendorCurrency})</div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-black font-mono text-slate-900">
                {formatMoney(samplePrice, vendorCurrency)}
              </span>
              <span className="text-[10px] text-slate-600">incl. tax</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200">
            <div className="text-[11px] text-slate-600 font-medium">Quote Drawer Rank</div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-2xl font-black font-mono text-amber-800">
                #{myRank || 1} <span className="text-xs font-normal text-slate-600">of {allVendors.length || 4}</span>
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSponsored ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
                {isSponsored ? "FEATURED" : "ORGANIC"}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200">
            <div className="text-[11px] text-slate-600 font-medium">Dispatch SLA & Warranty</div>
            <div className="flex items-baseline justify-between mt-1">
              <span className="text-xl font-black font-mono text-cyan-800">{leadDays} Days</span>
              <span className="text-xs font-semibold text-emerald-800">{warrantyYears} Yr Warranty</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setActiveTab("leads")}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === "leads"
                ? "bg-emerald-500 text-slate-950 shadow-lg"
                : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span>Leads & Quotes ({quotes.length})</span>
          </button>

          <button
            onClick={() => setActiveTab("rates")}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === "rates"
                ? "bg-emerald-500 text-slate-950 shadow-lg"
                : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Rate Cards & Margin</span>
          </button>

          <button
            onClick={() => setActiveTab("factory")}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition ${
              activeTab === "factory"
                ? "bg-emerald-500 text-slate-950 shadow-lg"
                : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>Factory Profile & Ad Boost</span>
          </button>
        </div>

        {/* TAB 1: CUSTOMER LEADS & NEGOTIATION INBOX */}
        {activeTab === "leads" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Lead List */}
            <div className="space-y-3">
              {quotes.length === 0 ? (
                <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center text-xs text-slate-600">
                  No quote requests for this maker yet. Buyers requesting callbacks in 3D Studio appear here!
                </div>
              ) : (
                quotes.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => setActiveQuote(q)}
                    className={`w-full text-left p-4 rounded-2xl border transition ${
                      activeQuote?.id === q.id
                        ? "border-emerald-400 bg-emerald-50 shadow-lg"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {q.buyer?.name || "Home Buyer"}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          q.status === "ACCEPTED"
                            ? "bg-emerald-50 text-emerald-800"
                            : q.status === "REJECTED"
                            ? "bg-red-500/20 text-red-300"
                            : q.status === "NEGOTIATING"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-cyan-50 text-cyan-800"
                        }`}
                      >
                        {q.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 truncate">{q.design?.title || "Custom Room"}</div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-200 text-xs">
                      <span className="font-mono font-bold text-emerald-800">
                        {formatMoney(
                          q.negotiatedTotal || 0,
                          normalizeCurrencyCode(q.currency || profile?.currency, vendorCurrency)
                        )}
                      </span>
                      <span className="text-[10px] text-slate-600">
                        {new Date(q.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Right Active Deal Room */}
            <div className="lg:col-span-2">
              {activeQuote ? (
                <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden flex flex-col h-[560px]">
                  <div className="p-4 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center space-x-2">
                        <h3 className="text-sm font-bold text-slate-900">{activeQuote.design?.title}</h3>
                        {activeQuote.design?.slug && (
                          <a title={`Inspect 3D Spec for ${activeQuote.design.title}`}
                            href={`/design/${activeQuote.design.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center space-x-1 text-[11px] px-2 py-0.5 rounded-lg bg-cyan-50 text-cyan-800 hover:bg-cyan-500/25 transition"
                          >
                            <span>Inspect 3D Spec</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        Buyer: <strong className="text-slate-800">{activeQuote.buyer?.name}</strong> • Target:{" "}
                        <strong className="text-emerald-800 font-mono">
                          {formatMoney(
                            activeQuote.negotiatedTotal || 0,
                            normalizeCurrencyCode(activeQuote.currency || profile?.currency, vendorCurrency)
                          )}
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => handleQuoteAction("ACCEPTED")}
                        className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept Deal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuoteAction("REJECTED")}
                        className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-900 border border-red-800 text-red-200 font-semibold text-xs transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Decline</span>
                      </button>
                    </div>
                  </div>

                  {/* Customer Contact & Site Delivery Sheet (when submitted) */}
                  {activeSiteSheet && (
                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                          Customer Contact
                        </div>
                        <div className="font-bold text-slate-900">
                          {activeSiteSheet.customerContact?.fullName || activeQuote.buyer?.name}
                        </div>
                        <div className="flex items-center space-x-2 font-mono text-cyan-800">
                          {activeSiteSheet.customerContact?.phone && (
                            <>
                              <a title={`Call ${activeSiteSheet.customerContact.phone}`}
                                href={`tel:${activeSiteSheet.customerContact.phone}`}
                                className="underline hover:text-slate-900"
                              >
                                {activeSiteSheet.customerContact.phone}
                              </a>
                              <span>•</span>
                              <a title="Message Customer on WhatsApp"
                                href={`https://wa.me/91${activeSiteSheet.customerContact.phone.replace(/\D/g, "")}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-emerald-800 underline hover:text-emerald-800"
                              >
                                WhatsApp
                              </a>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                            {activeSiteSheet.logistics?.deliveryMode === "SELF_PICKUP"
                              ? "SELF-PICKUP AT YARD"
                              : "DELIVERY LOCATION"}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                            {activeSiteSheet.logistics?.condition || "NEW"}
                          </span>
                        </div>
                        {activeSiteSheet.logistics?.deliveryMode === "SELF_PICKUP" ? (
                          <div className="text-slate-700 text-[11px]">
                            Customer will bring own trailer to factory yard ({formatMoney(0, vendorCurrency)} freight/crane)
                          </div>
                        ) : (
                          <>
                            <div className="text-slate-900 text-[11px] truncate">
                              {activeSiteSheet.customerContact?.addressLine},{" "}
                              {activeSiteSheet.customerContact?.city} -{" "}
                              <span className="font-mono">{activeSiteSheet.customerContact?.pincode}</span>
                            </div>
                            <div className="text-[10px] text-slate-600">
                              Floor: <strong className="text-slate-800">{activeSiteSheet.logistics?.placementLevel}</strong> •{" "}
                              Road: <strong className="text-slate-800">{activeSiteSheet.logistics?.roadWidth}</strong> •{" "}
                              Method: <strong className="text-slate-800">{activeSiteSheet.logistics?.deliveryMode}</strong>
                            </div>
                            {typeof activeSiteSheet.customerContact?.latitude === "number" &&
                              typeof activeSiteSheet.customerContact?.longitude === "number" && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[10px]">
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-300 font-mono text-emerald-800">
                                    GPS: {activeSiteSheet.customerContact.latitude.toFixed(5)},{" "}
                                    {activeSiteSheet.customerContact.longitude.toFixed(5)}
                                    {activeSiteSheet.customerContact.locationAccuracyM
                                      ? ` (±${activeSiteSheet.customerContact.locationAccuracyM}m)`
                                      : ""}
                                  </span>
                                  <a title="Open Site Coordinates in Google Maps"
                                    href={`https://maps.google.com/?q=${activeSiteSheet.customerContact.latitude},${activeSiteSheet.customerContact.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-1.5 py-0.5 rounded bg-cyan-50 border border-cyan-300 text-cyan-800 hover:bg-cyan-500/25 font-semibold"
                                  >
                                    Open Pin ↗
                                  </a>
                                </div>
                              )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Conversation History */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {activeMessages.length === 0 ? (
                      <div className="text-center text-xs text-slate-600 py-8">
                        Customer requested callback. Send your opening offer below.
                      </div>
                    ) : (
                      activeMessages.map((m, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-col ${m.sender === "VENDOR" ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[80%] p-3 rounded-2xl text-xs leading-relaxed ${
                              m.sender === "VENDOR"
                                ? "bg-amber-500 text-slate-950 font-medium rounded-tr-none"
                                : "bg-slate-100 text-slate-900 rounded-tl-none border border-slate-300"
                            }`}
                          >
                            {m.text}
                            {m.offerAmount && (
                              <div className="mt-1 pt-1 border-t border-black/20 font-mono font-bold">
                                Offer:{" "}
                                {formatMoney(
                                  Number(m.offerAmount),
                                  normalizeCurrencyCode(activeQuote.currency || profile?.currency, vendorCurrency)
                                )}
                              </div>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-600 mt-0.5 px-1">
                            {m.sender} • {new Date(m.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Quick Vendor Templates + Reply Form */}
                  <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "We can deliver in 10 days with free crane offload",
                        "Please share your site pin code for free visit",
                        "5-Yr leakproof & heat insulation warranty included",
                      ].map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => handleQuoteAction("NEGOTIATING", tpl)}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-amber-800 border border-slate-300 transition"
                        >
                          + {tpl}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        placeholder={`Counter-offer (${normalizeCurrencyCode(activeQuote.currency || profile?.currency, vendorCurrency)})`}
                        value={counterOffer}
                        onChange={(e) => setCounterOffer(e.target.value)}
                        className="sm:w-48 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 font-mono placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <input
                        type="text"
                        placeholder="Write reply to customer..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={() => handleQuoteAction("NEGOTIATING")}
                        className="flex items-center justify-center space-x-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-[400px] rounded-3xl bg-white border border-slate-200 flex flex-col items-center justify-center text-slate-600 text-xs space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-700" />
                  <span>Select a customer inquiry on the left to inspect & quote</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: RATE CARDS & QUICK MARGIN CONTROLS */}
        {activeTab === "rates" && (
          <div className="space-y-6">
            {/* Bulk Steel / Margin Bar */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2 text-xs">
                <Percent className="w-4 h-4 text-emerald-800" />
                <span className="font-bold text-slate-900">Bulk Steel & Margin Adjuster:</span>
                <span className="text-slate-600 hidden sm:inline">Update all element rates in 1 click</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyBulkMargin(-10)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-500/25 border border-emerald-300 text-emerald-800 text-xs font-bold transition"
                >
                  -10% Festive Offer
                </button>
                <button
                  type="button"
                  onClick={() => applyBulkMargin(-5)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold transition"
                >
                  -5% Competitive
                </button>
                <button
                  type="button"
                  onClick={() => applyBulkMargin(5)}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-500/25 border border-amber-300 text-amber-800 text-xs font-semibold transition"
                >
                  +5% Steel Surge
                </button>
              </div>
            </div>

            {/* Grouped Element Rates */}
            {elementGroups.map((group) => {
              const groupEls = group.items;
              if (groupEls.length === 0) return null;

              return (
                <div key={group.label} className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
                    {group.label}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {groupEls.map((el) => {
                      const baselineVendor = toVendorBaseline(el.baseCost);
                      const currentPrice = rateCards[el.code] !== undefined ? rateCards[el.code] : baselineVendor;
                      return (
                        <div
                          key={el.id}
                          className="p-3.5 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-between gap-2"
                        >
                          <div className="overflow-hidden">
                            <div className="text-xs font-bold text-slate-900 truncate">{el.name}</div>
                            <div className="text-[10px] text-slate-600 font-mono">
                              Market Base ({vendorCurrency}): {formatMoney(baselineVendor, vendorCurrency)}
                            </div>
                          </div>
                          <div className="flex items-center space-x-1.5 w-32 shrink-0">
                            <span className="text-xs text-slate-600">{vendorSym}</span>
                            <input
                              type="number"
                              value={currentPrice}
                              onChange={(e) =>
                                setRateCards({
                                  ...rateCards,
                                  [el.code]: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-emerald-800 text-right focus:outline-none focus:border-emerald-400"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Attribute Upcharge Modifiers */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
              <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
                <Sliders className="w-4 h-4 text-cyan-800" />
                <h2 className="text-sm font-bold text-slate-900">Glass, Frame & Paint Upcharges</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {masterAttributes.map((attr) => {
                  const baselineMod = toVendorBaseline(attr.costModifier);
                  const currentMod =
                    attributeMods[attr.code] !== undefined ? attributeMods[attr.code] : baselineMod;
                  return (
                    <div
                      key={attr.id}
                      className="p-3.5 rounded-2xl bg-slate-100 border border-slate-300 flex items-center justify-between gap-2"
                    >
                      <div className="overflow-hidden">
                        <div className="text-xs font-bold text-slate-900 truncate">{attr.name}</div>
                        <div className="text-[10px] text-slate-600">
                          {attr.category.replace("_", " ")} {attr.brand && `• ${attr.brand}`}
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 w-28 shrink-0">
                        <span className="text-xs text-slate-600">+{vendorSym}</span>
                        <input
                          type="number"
                          value={currentMod}
                          onChange={(e) =>
                            setAttributeMods({
                              ...attributeMods,
                              [attr.code]: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-mono font-bold text-cyan-800 text-right focus:outline-none focus:border-cyan-400"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => handleSaveSettings()}
                disabled={isSaving}
                className="flex items-center space-x-2 py-3 px-8 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-sm transition shadow-xl disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? "Saving..." : "Save & Publish Rate Cards"}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: FACTORY PROFILE & SPONSORED AD LEADERBOARD */}
        {activeTab === "factory" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-6 rounded-3xl bg-white border border-slate-200 space-y-5">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
                Factory Details & Delivery SLA
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Company / Factory Name</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-600 mb-1">Delivery Hub / Global City</label>
                  <GlobalLocationSelect
                    compact
                    label="Pick Global Dispatch Location"
                    onSelect={(loc) => {
                      setCity(loc.formattedCity);
                      setCountryCode(loc.countryCode);
                      setStateCode(loc.stateCode || loc.stateName);
                      if (loc.countryCode) {
                        handleSwitchVendorCurrency(resolveCurrencyForCountry(loc.countryCode, vendorCurrency));
                      }
                    }}
                  />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Factory Quoting Currency</label>
                  <select
                    value={vendorCurrency}
                    onChange={(e) => handleSwitchVendorCurrency(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-400"
                  >
                    {POPULAR_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.flag} {c.code} — {c.label} ({c.symbol.trim()})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Workshop Street Address</label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="Plot / Industrial Zone / Street"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Postal / ZIP / PIN Code</label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="e.g. 411019 or E15 2GW"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Company Website (Optional)</label>
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourcompany.com"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="sm:col-span-2">
                  <BrandLogoInput
                    idPrefix="factory"
                    label="Brand / Factory Logo (Shown in 3D Quote Drawer & City Hubs)"
                    value={logoUrl}
                    onChange={setLogoUrl}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-600 mb-1">Short Business Bio Shown on Local Pages</label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="e.g. 15-day factory cabins, backyard offices & weatherproof panels delivered across Pune & Mumbai"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Phone / WhatsApp Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 font-mono focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Sales Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="flex items-center space-x-1 text-xs text-slate-600 mb-1">
                    <Clock className="w-3.5 h-3.5 text-cyan-800" />
                    <span>Delivery Lead Time (Days)</span>
                  </label>
                  <input
                    type="number"
                    value={leadDays}
                    onChange={(e) => setLeadDays(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-cyan-800 font-mono font-bold focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="flex items-center space-x-1 text-xs text-slate-600 mb-1">
                    <Shield className="w-3.5 h-3.5 text-emerald-800" />
                    <span>Warranty (Years)</span>
                  </label>
                  <input
                    type="number"
                    value={warrantyYears}
                    onChange={(e) => setWarrantyYears(parseInt(e.target.value, 10) || 5)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-emerald-800 font-mono font-bold focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* Multi-Location Business Directory Listings */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900">
                    Cities, Neighborhoods &amp; Localities Where Your Business Appears ({serviceAreas.length}/40)
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Add every city and area you deliver to so homeowners browsing those location pages can find and quote you directly.
                  </p>
                </div>
                <GlobalLocationSelect
                  compact
                  label="+ Add City / Neighborhood / Locality You Serve"
                  onSelect={handleAddServiceArea}
                />
                {serviceAreas.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {serviceAreas.map((sa) => (
                      <div
                        key={sa.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-300 text-[11px] font-semibold text-slate-800"
                      >
                        <span>
                          {sa.locality ? `${sa.locality}, ` : ""}
                          {sa.neighborhood ? `${sa.neighborhood}, ` : ""}
                          {sa.cityName} ({sa.stateCode}, {sa.countryCode})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveServiceArea(sa.id)}
                          aria-label={`Remove ${sa.cityName}`}
                          className="text-rose-700 hover:text-rose-900"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sponsored Ad Controls */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-800 flex items-center space-x-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>Featured Partner Ad Boost</span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-0.5">
                      Pin your factory at top of buyer quote drawer
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle Featured Partner Boost"
                    onClick={() => setIsSponsored(!isSponsored)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      isSponsored ? "bg-amber-500" : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition ${
                        isSponsored ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-xs text-amber-800 mb-1">Bid Amount ({vendorCurrency} / Lead)</label>
                  <input
                    type="number"
                    value={sponsoredBidAmt}
                    onChange={(e) => setSponsoredBidAmt(parseFloat(e.target.value) || 0)}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-amber-300 rounded-xl text-xs text-amber-800 font-mono font-bold focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Transport, Crane & Knock-Down Flat-Pack Rates */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <div className="flex items-center space-x-2 text-xs font-bold text-cyan-800">
                    <Truck className="w-4 h-4" />
                    <span>Transport, Crane & Narrow-Lane Flat-Pack Rates</span>
                  </div>
                  <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logisticsSettings.knockDownSupported}
                      onChange={(e) =>
                        setLogisticsSettings({ ...logisticsSettings, knockDownSupported: e.target.checked })
                      }
                      className="rounded border-slate-300 bg-white text-cyan-500"
                    />
                    <span>Supports Knock-Down Flat-Pack</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">20ft Trailer ({vendorSym}/km)</label>
                    <input
                      type="number"
                      value={logisticsSettings.transportPerKm20ft}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          transportPerKm20ft: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">40ft Trailer ({vendorSym}/km)</label>
                    <input
                      type="number"
                      value={logisticsSettings.transportPerKm40ft}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          transportPerKm40ft: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Ground Hydra Crane ({vendorSym})</label>
                    <input
                      type="number"
                      value={logisticsSettings.craneGroundFee}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          craneGroundFee: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Terrace 20T Crane ({vendorSym})</label>
                    <input
                      type="number"
                      value={logisticsSettings.craneTerraceFee}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          craneTerraceFee: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Flat-Pack Pickup ({vendorSym}/km)</label>
                    <input
                      type="number"
                      value={logisticsSettings.knockDownPerKm}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          knockDownPerKm: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">On-Site Bolt Assembly ({vendorSym})</label>
                    <input
                      type="number"
                      value={logisticsSettings.knockDownAssemblyFee}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          knockDownAssemblyFee: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* 2nd Hand / Refurbished Yard Stock */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-4">
                <div className="flex items-center justify-between border-b border-emerald-300 pb-2">
                  <div className="flex items-center space-x-2 text-xs font-bold text-emerald-800">
                    <Recycle className="w-4 h-4" />
                    <span>2nd Hand / Refurbished Yard Stock</span>
                  </div>
                  <label className="flex items-center space-x-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={logisticsSettings.sellsRefurbished}
                      onChange={(e) =>
                        setLogisticsSettings({ ...logisticsSettings, sellsRefurbished: e.target.checked })
                      }
                      className="rounded border-slate-300 bg-white text-emerald-500"
                    />
                    <span>Sells Refurbished / Used</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Refurbished Off (%)</label>
                    <input
                      type="number"
                      value={logisticsSettings.refurbDiscountPct}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          refurbDiscountPct: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Used WWT Off (%)</label>
                    <input
                      type="number"
                      value={logisticsSettings.usedWwtDiscountPct}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          usedWwtDiscountPct: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Used Yard Stock (Qty)</label>
                    <input
                      type="number"
                      value={logisticsSettings.refurbStockCount}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          refurbStockCount: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Used Warranty (Yrs)</label>
                    <input
                      type="number"
                      value={logisticsSettings.refurbWarrantyYears}
                      onChange={(e) =>
                        setLogisticsSettings({
                          ...logisticsSettings,
                          refurbWarrantyYears: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleSaveSettings()}
                  disabled={isSaving}
                  className="flex items-center space-x-2 py-2.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-xs transition"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSaving ? "Saving..." : "Save Profile & Boost"}</span>
                </button>
              </div>
            </div>

            {/* Live Competitor Bid Leaderboard */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-3">
                Live Ad Rank Leaderboard
              </h3>
              <div className="space-y-2.5">
                {rankedVendors.map((v, idx) => {
                  const isMe = v.id === profile?.id;
                  const sp = isMe ? isSponsored : v.isSponsored;
                  const bid = isMe ? sponsoredBidAmt : v.sponsoredBidAmt;
                  return (
                    <div
                      key={v.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between text-xs ${
                        isMe ? "border-amber-400/60 bg-amber-50" : "border-slate-200 bg-slate-50"
                      }`}
                    >
                      <div>
                        <div className="font-bold text-slate-900 flex items-center space-x-1.5">
                          <span className="font-mono text-amber-800">#{idx + 1}</span>
                          <span>{v.companyName}</span>
                          {isMe && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800">
                              YOU
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-600 mt-0.5">
                          {sp ? "Featured Ad Active" : "Organic Listing"}
                        </div>
                      </div>
                      <div className="font-mono font-bold text-amber-800">
                        {formatMoney(bid || 0, normalizeCurrencyCode(v.currency, vendorCurrency))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
