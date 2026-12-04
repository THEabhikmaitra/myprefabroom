"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Navigation,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import type { PublicMakerSummary } from "@/lib/vendors/publicMakerReader";
import {
  computeVendorDistanceKm,
  estimateTransitDays,
  filterAndRankVendors,
  type RankableVendorItem,
  type VendorFilterKey,
  type VendorSortMode,
} from "@/lib/vendors/vendorRanking";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";

type EnrichedMaker = PublicMakerSummary & RankableVendorItem;

const SORT_OPTIONS: Array<{ id: VendorSortMode; label: string }> = [
  { id: "recommended", label: "Recommended" },
  { id: "nearby", label: "Nearby" },
  { id: "price_asc", label: "Price: Low → High" },
  { id: "price_desc", label: "Price: High → Low" },
  { id: "quickest", label: "Quickest" },
];

const FILTER_OPTIONS: Array<{ id: VendorFilterKey; label: string }> = [
  { id: "within_radius", label: "Near Me" },
  { id: "flat_pack", label: "Flat-Pack" },
  { id: "refurbished", label: "Used / Refurb" },
  { id: "warranty_5y", label: "5yr+ Warranty" },
  { id: "kyc_verified", label: "Tax / KYC Verified" },
  { id: "milestones_ok", label: "Milestone Pay" },
  { id: "export_capable", label: "Ships Globally" },
];

export const MakersDirectoryClient: React.FC<{ makers: PublicMakerSummary[] }> = ({ makers }) => {
  const { countryCode, convertAmount, formatDistance } = useCurrency();

  const [sortBy, setSortBy] = useState<VendorSortMode>("recommended");
  const [activeFilters, setActiveFilters] = useState<VendorFilterKey[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const toggleFilter = (key: VendorFilterKey) => {
    setActiveFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const detectGps = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSortBy("nearby");
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 7000 }
    );
  };

  const enrichedMakers: EnrichedMaker[] = useMemo(() => {
    const buyerCountry = (countryCode || "US").toUpperCase();
    return makers.map((m) => {
      const mCountry = (m.countryCode || "IN").toUpperCase();
      const distanceKm = computeVendorDistanceKm(
        {
          countryCode: buyerCountry,
          latitude: userCoords?.lat,
          longitude: userCoords?.lng,
        },
        m
      );
      const isLocalCountry = mCountry === buyerCountry;
      const inServiceArea =
        isLocalCountry && (distanceKm === null || distanceKm <= (m.serviceRadiusKm || 150));
      const baseRate = m.cabin20RateInr ?? 220000;
      const normalizedPriceInr = convertAmount(baseRate, m.currency || "INR", "INR");

      return {
        ...m,
        vendorId: m.id,
        normalizedPriceInr,
        distanceKm,
        isLocalCountry,
        inServiceArea,
        fulfillmentType: isLocalCountry ? "DOMESTIC" : "EXPORT",
      };
    });
  }, [makers, countryCode, userCoords, convertAmount]);

  const { sorted, featuredSlot } = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const textFiltered = q
      ? enrichedMakers.filter(
          (m) =>
            m.companyName.toLowerCase().includes(q) ||
            m.city.toLowerCase().includes(q) ||
            (m.countryCode || "").toLowerCase().includes(q)
        )
      : enrichedMakers;

    return filterAndRankVendors(textFiltered, {
      sortBy,
      filters: activeFilters,
    });
  }, [enrichedMakers, searchTerm, sortBy, activeFilters]);

  const hasLocalCountryMaker = enrichedMakers.some((m) => m.isLocalCountry);

  return (
    <div className="space-y-6">
      {/* Compact Search, Location & Sort Controls */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <search className="flex-1 min-w-[220px] relative">
            <label htmlFor="maker-search" className="sr-only">
              Search makers by name, city, or country
            </label>
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="maker-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search city, country, or factory name..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </search>

          <button
            type="button"
            onClick={detectGps}
            disabled={locating}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs inline-flex items-center gap-1.5 transition"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{locating ? "Locating..." : userCoords ? "GPS Active ✓" : "Use My Location"}</span>
          </button>
        </div>

        {/* Always-Visible Sort Bar */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-700 mr-1">Sort:</span>
          {SORT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl font-bold border transition ${
                sortBy === opt.id
                  ? "bg-emerald-700 border-emerald-700 text-white shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-400"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Compact Parameter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-slate-600 mr-1">Filters:</span>
          {FILTER_OPTIONS.map((f) => {
            const active = activeFilters.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleFilter(f.id)}
                className={`px-2.5 py-1.5 rounded-full font-semibold border transition ${
                  active
                    ? "bg-cyan-700 border-cyan-700 text-white"
                    : "bg-white border-slate-300 text-slate-700 hover:border-cyan-500"
                }`}
              >
                {f.label}
              </button>
            );
          })}
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilters([])}
              className="px-2.5 py-1 text-slate-600 underline hover:text-slate-900"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {!hasLocalCountryMaker && makers.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-200 text-xs text-cyan-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-800 shrink-0" />
            <span>
              <strong>Export Fallback Active ({countryCode}):</strong> Showing verified makers that ship flat-pack containers worldwide (HS 9406).
            </span>
          </div>
          <Link href="/partners" className="font-bold text-cyan-900 underline">
            Local factory? Join free →
          </Link>
        </div>
      )}

      {/* Single Optional Spotlight Slot When User Chose Explicit Sort */}
      {featuredSlot && sortBy !== "recommended" && (
        <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="space-y-0.5">
            <span className="inline-flex items-center gap-1 font-bold text-amber-900">
              <Sparkles className="w-3.5 h-3.5" />
              Featured Partner Spotlight
            </span>
            <div className="font-bold text-slate-900 text-sm">
              {featuredSlot.companyName} · {featuredSlot.city}
              {featuredSlot.distanceKm ? ` (${formatDistance(featuredSlot.distanceKm)})` : ""}
            </div>
          </div>
          <Link
            href={`/?vendor=${encodeURIComponent(featuredSlot.id)}`}
            prefetch={false}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
          >
            Configure 3D →
          </Link>
        </div>
      )}

      {/* Results Grid */}
      {sorted.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-2 text-xs text-slate-600">
          <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="font-bold text-slate-900 text-sm">No makers match these filters</div>
          <button
            type="button"
            onClick={() => {
              setActiveFilters([]);
              setSearchTerm("");
            }}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-slate-900"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {sorted.map((m) => {
            const etaDays = m.leadDays + estimateTransitDays(m.distanceKm, m.fulfillmentType);
            return (
              <article
                key={m.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:border-emerald-400 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="text-emerald-800 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          {m.kycVerified ? "Verified Maker" : "Listed Yard"}
                        </span>
                        {m.isLocalCountry && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {typeof m.distanceKm === "number" ? `${formatDistance(m.distanceKm)}` : "Local Country"}
                          </span>
                        )}
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900 mt-1">
                        <Link
                          href={`/makers/${encodeURIComponent(m.slug)}`}
                          prefetch={false}
                          className="hover:text-emerald-700"
                        >
                          {m.companyName}
                        </Link>
                      </h2>
                      <div className="text-xs text-slate-600 inline-flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-cyan-700" />
                        <span>
                          {m.city}
                          {m.countryCode ? `, ${m.countryCode}` : ""}
                        </span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-mono font-bold inline-flex items-center gap-1 shrink-0">
                      <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                      {m.rating.toFixed(1)}
                    </span>
                  </div>

                  {m.tagline && <p className="text-xs text-slate-600 line-clamp-2">{m.tagline}</p>}

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <div className="text-[11px] text-slate-500">From (20ft Unit)</div>
                      <div className="font-mono font-bold text-emerald-800">
                        {m.cabin20RateInr ? (
                          <ConvertedPrice amount={m.cabin20RateInr} fromCurrency={m.currency} />
                        ) : (
                          "On Quote"
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Est. Delivery · Warranty</div>
                      <div className="font-mono font-semibold text-slate-800 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-cyan-700" />
                        <span>~{etaDays}d · {m.warrantyYears}yr</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {m.knockDownSupported && (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Flat-Pack OK
                      </span>
                    )}
                    {m.sellsRefurbished && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 font-semibold">
                        Used Stock
                      </span>
                    )}
                    {m.supportsMilestones && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold">
                        Stage Pay
                      </span>
                    )}
                    {m.fulfillmentType === "EXPORT" && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-900 font-semibold">
                        Export Flat-Pack
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                  <Link
                    href={`/makers/${encodeURIComponent(m.slug)}`}
                    prefetch={false}
                    className="font-bold text-cyan-800 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Profile &amp; Specs</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    href={`/?vendor=${encodeURIComponent(m.id)}`}
                    prefetch={false}
                    className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                  >
                    Design in 3D
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
