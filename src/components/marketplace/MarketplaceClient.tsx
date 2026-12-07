"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import { DesignLiveCounters } from "@/components/ui/DesignShareActions";
import {
  CABIN_FORMAT_LABELS,
  CONDITION_LABELS,
  LISTING_TYPE_META,
  type MarketplaceCabinFormat,
  type MarketplaceCondition,
  type MarketplaceListingType,
  parsePhotosJson,
} from "@/lib/marketplace";
import { PreDesignQuoteModal, type QuoteModalTarget } from "./PreDesignQuoteModal";
import { SellerListingsManager } from "./SellerListingsManager";
import {
  Box,
  Building2,
  Eye,
  MapPin,
  MessageSquareQuote,
  Plus,
  Search,
  ShieldCheck,
  Store,
  User as UserIcon,
} from "lucide-react";

interface MarketplaceListingItem {
  id: string;
  slug: string;
  listingType: string;
  condition: string;
  cabinFormat: string;
  dimensionsFt: string;
  title: string;
  description: string | null;
  price: number;
  currency: string;
  isNegotiable: boolean;
  city: string;
  countryCode: string;
  photosJson: string;
  viewCount: number;
  quoteCount: number;
  createdAt: string;
  seller?: { id: string; name: string | null; role: string } | null;
  vendor?: {
    id: string;
    companyName: string;
    slug: string | null;
    city: string;
    countryCode: string | null;
    currency: string | null;
    rating: number;
    leadDays: number;
    warrantyYears: number;
    kycVerified: boolean;
  } | null;
  design?: {
    id: string;
    slug: string;
    title: string;
    previewImage: string | null;
    viewCount: number;
    shareCount: number;
    remixCount: number;
    quoteCount: number;
    versions?: Array<{ bomJson: string; sceneJson: string }>;
  } | null;
}

interface MarketplaceClientProps {
  initialListings: MarketplaceListingItem[];
  initialType?: string;
  initialOpenPost?: boolean;
}

export const MarketplaceClient: React.FC<MarketplaceClientProps> = ({
  initialListings,
  initialType = "ALL",
  initialOpenPost = false,
}) => {
  const { data: session } = useSession();
  const userRole = String((session?.user as any)?.role || "").toUpperCase();
  const userVendorId = (session?.user as any)?.vendorId as string | undefined;
  const userVendorApproval = (session?.user as any)?.vendorApprovalStatus as string | undefined;

  const { currency: viewerCurrency, formatFromCurrency } = useCurrency();

  const [listings, setListings] = useState<MarketplaceListingItem[]>(initialListings);
  const [activeTab, setActiveTab] = useState<"ALL" | MarketplaceListingType>(
    initialType === "READYMADE" || initialType === "USED" || initialType === "PRE_DESIGN"
      ? initialType
      : "ALL"
  );
  const [searchText, setSearchText] = useState("");
  const [conditionFilter, setConditionFilter] = useState("ALL");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc" | "quoted">("newest");
  const [showSellerDrawer, setShowSellerDrawer] = useState(initialOpenPost);
  const [quoteTarget, setQuoteTarget] = useState<QuoteModalTarget | null>(null);

  const refreshListings = async () => {
    const res = await fetch("/api/marketplace", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.listings)) setListings(data.listings);
    }
  };

  const counts = useMemo(() => {
    const c = { ALL: listings.length, READYMADE: 0, USED: 0, PRE_DESIGN: 0 };
    for (const it of listings) {
      if (it.listingType === "READYMADE") c.READYMADE++;
      else if (it.listingType === "USED") c.USED++;
      else if (it.listingType === "PRE_DESIGN") c.PRE_DESIGN++;
    }
    return c;
  }, [listings]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const arr = listings.filter((it) => {
      if (activeTab !== "ALL" && it.listingType !== activeTab) return false;
      if (conditionFilter !== "ALL" && it.condition !== conditionFilter) return false;
      if (q) {
        const hay = `${it.title} ${it.description || ""} ${it.city} ${it.countryCode} ${
          it.dimensionsFt
        } ${it.vendor?.companyName || ""} ${it.seller?.name || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "price_asc") return [...arr].sort((a, b) => a.price - b.price);
    if (sortBy === "price_desc") return [...arr].sort((a, b) => b.price - a.price);
    if (sortBy === "quoted") return [...arr].sort((a, b) => b.quoteCount - a.quoteCount);
    return arr;
  }, [listings, activeTab, conditionFilter, searchText, sortBy]);

  const openQuoteModalForItem = (item: MarketplaceListingItem) => {
    setQuoteTarget({
      mode: "MARKETPLACE_LISTING",
      listingSlug: item.slug,
      listingId: item.id,
      listingType: item.listingType as MarketplaceListingType,
      title: item.title,
      price: item.price,
      currency: item.currency,
      dimensionsFt: item.dimensionsFt,
      city: item.city,
      countryCode: item.countryCode,
      sellerName: item.seller?.name || "Seller",
      vendor: item.vendor || null,
      designId: item.design?.id || null,
      designSlug: item.design?.slug || null,
      sceneJson: item.design?.versions?.[0]?.sceneJson || null,
      bomJson: item.design?.versions?.[0]?.bomJson || null,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold">
            <Store className="w-3.5 h-3.5" />
            <span>Porta Cabin &amp; Prefab Container Marketplace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Buy Readymade, Used &amp; Pre-Designed Porta Cabins
          </h1>
          <p className="text-xs sm:text-sm text-slate-700">
            Browse factory-built Readymade New units, Used / 2nd Hand containers from makers &amp; owners, or Pre-Design 3D blueprints with instant multi-vendor quote comparison.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSellerDrawer((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>{showSellerDrawer ? "Close Sell Panel" : "Sell / List Cabin or Pre-Design"}</span>
          </button>
          <Link
            href="/"
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-900 font-bold text-xs inline-flex items-center gap-1.5"
          >
            <Box className="w-4 h-4 text-emerald-700" />
            <span>3D Designer</span>
          </Link>
        </div>
      </div>

      {/* Role-Aware Sell / Manage Drawer */}
      {showSellerDrawer && (
        <div className="p-5 sm:p-6 rounded-3xl bg-slate-100/70 border border-slate-300">
          {session?.user ? (
            <SellerListingsManager
              role={
                userRole === "ADMIN" ? "ADMIN" : userRole === "VENDOR" ? "VENDOR" : "BUYER"
              }
              vendorId={userVendorId}
              vendorApprovalStatus={userVendorApproval}
              onCreated={refreshListings}
            />
          ) : (
            <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900">
                Sign in to List Used Cabins, Pre-Designs or Readymade Inventory
              </h2>
              <p className="text-xs text-slate-600 max-w-lg mx-auto">
                Verified Vendors can publish all 3 types (Readymade New, Used, Pre-Design). Normal users can list Used / 2nd Hand cabins &amp; Pre-Design blueprints.
              </p>
              <button
                type="button"
                onClick={() => signIn("google", { callbackUrl: "/marketplace?post=1" })}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                Continue with Google →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Filter Tabs + Search Controls */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "ALL", label: `All (${counts.ALL})` },
              { id: "READYMADE", label: `Readymade New (${counts.READYMADE})` },
              { id: "USED", label: `Used / 2nd Hand (${counts.USED})` },
              { id: "PRE_DESIGN", label: `Pre-Design 3D (${counts.PRE_DESIGN})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl font-bold border transition ${
                activeTab === tab.id
                  ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs w-full lg:w-auto">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search size, city, maker..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
            />
          </div>
          <select
            aria-label="Filter condition"
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
          >
            <option value="ALL">All Conditions</option>
            <option value="NEW">Brand New</option>
            <option value="REFURB_READY">2nd Hand Refurbished</option>
            <option value="USED_WWT">Used Shell (WWT)</option>
          </select>
          <select
            aria-label="Sort listings"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-semibold"
          >
            <option value="newest">Newest</option>
            <option value="quoted">Most Quoted</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
          </select>
        </div>
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
          <Store className="w-10 h-10 text-slate-400 mx-auto" />
          <div className="text-sm font-bold text-slate-800">
            No matching Porta Cabin or Prefab Container listings found
          </div>
          <p className="text-xs text-slate-600">
            Clear filters or be the first to list a Readymade, Used, or Pre-Design cabin!
          </p>
          <button
            type="button"
            onClick={() => setShowSellerDrawer(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
          >
            + Post First Listing
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const photos = parsePhotosJson(item.photosJson);
            const cover =
              photos[0] ||
              item.design?.previewImage ||
              (item.design?.slug ? `/design/${encodeURIComponent(item.design.slug)}/opengraph-image` : null);

            const typeMeta =
              LISTING_TYPE_META[item.listingType as MarketplaceListingType] ||
              LISTING_TYPE_META.USED;
            const listCur = normalizeCurrencyCode(item.currency, "INR");

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between shadow-sm hover:shadow-md transition"
              >
                <div>
                  <div className="relative h-44 bg-slate-900 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.title}
                        title={item.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Box className="w-10 h-10 text-emerald-400" />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shadow-sm ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-950/80 text-white">
                        {item.dimensionsFt}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/marketplace/${encodeURIComponent(item.slug)}`}
                        className="font-extrabold text-slate-900 text-sm line-clamp-1 hover:text-emerald-700"
                      >
                        {item.title}
                      </Link>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-extrabold text-emerald-800">
                          {formatMoney(item.price, listCur, { compact: true })}
                        </div>
                        {listCur !== viewerCurrency && (
                          <div className="font-mono text-[10px] text-slate-500">
                            ≈ {formatFromCurrency(item.price, listCur, { compact: true })}
                          </div>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.description ||
                        `${
                          CABIN_FORMAT_LABELS[item.cabinFormat as MarketplaceCabinFormat] ||
                          "Porta Cabin"
                        } • ${
                          CONDITION_LABELS[item.condition as MarketplaceCondition] || item.condition
                        }`}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                        {item.vendor ? (
                          <>
                            <Building2 className="w-3 h-3 text-amber-700 shrink-0" />
                            <span className="font-semibold text-slate-800 truncate">
                              {item.vendor.companyName}
                            </span>
                            {item.vendor.kycVerified && (
                              <ShieldCheck className="w-3 h-3 text-emerald-700 shrink-0" />
                            )}
                          </>
                        ) : (
                          <>
                            <UserIcon className="w-3 h-3 text-cyan-700 shrink-0" />
                            <span className="truncate">{item.seller?.name || "Community Seller"}</span>
                          </>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <MapPin className="w-3 h-3" />
                        {item.city || item.countryCode}
                      </span>
                    </div>

                    {/* Design Engagement Strip (View, Share, Remix, Quoted) */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      {item.design ? (
                        <DesignLiveCounters
                          slug={item.design.slug}
                          initialViews={item.design.viewCount}
                          initialShares={item.design.shareCount}
                          initialRemixes={item.design.remixCount}
                          initialQuotes={item.design.quoteCount}
                          compact
                        />
                      ) : (
                        <div className="flex items-center gap-3 font-mono text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1" title="Views">
                            <Eye className="w-3 h-3 text-cyan-800" />
                            {item.viewCount}
                          </span>
                          <span className="inline-flex items-center gap-1" title="Quoted">
                            <MessageSquareQuote className="w-3 h-3 text-violet-700" />
                            {item.quoteCount}
                          </span>
                        </div>
                      )}
                      <span className="text-[10px] font-semibold text-slate-500">
                        {CONDITION_LABELS[item.condition as MarketplaceCondition] || item.condition}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openQuoteModalForItem(item)}
                    className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-bold inline-flex items-center gap-1.5 shadow-sm"
                  >
                    <MessageSquareQuote className="w-3.5 h-3.5" />
                    <span>
                      {item.listingType === "PRE_DESIGN"
                        ? "Ask Vendors Quote"
                        : item.listingType === "USED" && !item.vendor
                        ? "Send Offer"
                        : "Request Quote"}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {item.design?.slug && (
                      <Link
                        href={`/?design=${encodeURIComponent(item.design.slug)}`}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold"
                      >
                        3D
                      </Link>
                    )}
                    <Link
                      href={`/marketplace/${encodeURIComponent(item.slug)}`}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold"
                    >
                      Details →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <PreDesignQuoteModal
        target={quoteTarget}
        onClose={() => setQuoteTarget(null)}
        onQuoted={({ listingQuoteCount }) => {
          if (quoteTarget?.listingId && typeof listingQuoteCount === "number") {
            setListings((prev) =>
              prev.map((it) =>
                it.id === quoteTarget.listingId ? { ...it, quoteCount: listingQuoteCount } : it
              )
            );
          }
        }}
      />
    </div>
  );
};
