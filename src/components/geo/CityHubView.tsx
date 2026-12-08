import React from "react";
import Link from "next/link";
import {
  Building2,
  Box,
  MapPin,
  Phone,
  ShieldCheck,
  Truck,
  ArrowRight,
  Globe2,
  Compass,
  Sun,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
  PlusCircle,
  Sparkles,
} from "lucide-react";
import { DEFAULT_LOGISTICS_CONFIG } from "@/lib/logisticsEngine";
import { GLOBAL_CITY_HUBS, type NeighborhoodZone } from "@/lib/seoEngine/regionalHubs";
import { currencySymbolFor, toGeoSlug } from "@/lib/geo/worldGeo";
import { buildHumanizedLocalContent } from "@/lib/geo/localContentEngine";
import { buildLocationSeoGraph } from "@/lib/geo/localSeoSchema";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export interface CityVendorListing {
  id: string;
  companyName: string;
  logoUrl?: string | null;
  city: string;
  countryCode?: string | null;
  stateCode?: string | null;
  streetAddress?: string | null;
  postalCode?: string | null;
  phone?: string | null;
  websiteUrl?: string | null;
  tagline?: string | null;
  gstin?: string | null;
  rating: number;
  leadDays: number;
  warrantyYears: number;
  serviceAreas?: Array<{ cityName: string; neighborhood?: string | null; locality?: string | null }>;
}

export interface CityHubRenderModel {
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string;
  stateSlug: string;
  cityName: string;
  citySlug: string;
  postalCode: string;
  streetAddress: string;
  telephone: string;
  currency: string;
  lowPrice: number;
  highPrice: number;
  lat: number;
  lng: number;
  zones: NeighborhoodZone[];
  zoneSource: string;
  activeNeighborhoodSlug?: string;
  activeLocality?: string;
  canonicalPath: string;
  pageCanonicalPath?: string;
  vendors: CityVendorListing[];
  nearbyCities: Array<{ name: string; slug: string }>;
  guides: Array<{ slug: string; title: string; scope?: "city" | "state" | "country" | "global"; metaDesc?: string }>;
}

export function CityHubView({ model }: { model: CityHubRenderModel }) {
  const sym = currencySymbolFor(model.currency);
  const localeTag = model.countryCode === "IN" ? "en-IN" : "en-US";
  const fmt = (n: number) => `${sym}${n.toLocaleString(localeTag)}`;

  const activeZone =
    model.zones.find((z) => toGeoSlug(z.slug) === toGeoSlug(model.activeNeighborhoodSlug || "")) || null;
  const activeLocality =
    (activeZone?.localities || model.zones.flatMap((z) => z.localities)).find(
      (l) => toGeoSlug(l) === toGeoSlug(model.activeLocality || "")
    ) ||
    model.activeLocality ||
    null;

  const focusPlace = activeLocality || activeZone?.name || model.cityName;

  const content = buildHumanizedLocalContent({
    countryCode: model.countryCode,
    countryName: model.countryName,
    stateName: model.stateName,
    cityName: model.cityName,
    citySlug: model.citySlug,
    currency: model.currency,
    lowPrice: model.lowPrice,
    highPrice: model.highPrice,
    lat: model.lat,
    lng: model.lng,
    zones: model.zones,
    activeNeighborhood: activeZone?.name,
    activeLocality,
  });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}${model.pageCanonicalPath || model.canonicalPath}`;

  const { productReview, jsonLd } = buildLocationSeoGraph({
    siteUrl,
    pageUrl,
    countryCode: model.countryCode,
    countryName: model.countryName,
    stateName: model.stateName,
    stateSlug: model.stateSlug,
    cityName: model.cityName,
    citySlug: model.citySlug,
    streetAddress: model.streetAddress,
    postalCode: model.postalCode,
    telephone: model.telephone,
    currency: model.currency,
    lowPrice: model.lowPrice,
    highPrice: model.highPrice,
    lat: model.lat,
    lng: model.lng,
    zones: model.zones,
    vendors: model.vendors,
    content,
    activeLocality,
  });

  const vendorEnrollHref = `/vendor#country=${encodeURIComponent(model.countryCode)}&state=${encodeURIComponent(
    model.stateCode
  )}&city=${encodeURIComponent(model.citySlug)}&cityName=${encodeURIComponent(model.cityName)}`;

  const studioLaunchHref = `/#location=${encodeURIComponent(
    `${activeLocality ? `${activeLocality}, ` : ""}${model.cityName}, ${model.stateName}, ${model.countryName}`
  )}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
          <Link title="Global Prefab Locations" href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
            Global Locations
          </Link>
          <span>/</span>
          <Link title={`Prefab Rooms in ${model.countryName}`} href={`/prefab-rooms/${model.countryCode.toLowerCase()}`} className="hover:text-emerald-700 font-semibold">
            {model.countryName}
          </Link>
          <span>/</span>
          <Link title={`Prefab Rooms in ${model.stateName}`}
            href={`/prefab-rooms/${model.countryCode.toLowerCase()}/${model.stateSlug}`}
            className="hover:text-emerald-700 font-semibold"
          >
            {model.stateName}
          </Link>
          <span>/</span>
          {activeZone ? (
            <Link
              title={`Prefab Rooms in ${model.cityName}`}
              href={model.canonicalPath}
              className="hover:text-emerald-700 font-semibold"
            >
              {model.cityName}
            </Link>
          ) : (
            <span className="text-slate-900 font-bold">{model.cityName}</span>
          )}
          {activeZone && (
            <>
              <span>/</span>
              {activeLocality ? (
                <Link
                  title={`Prefab Rooms in ${activeZone.name}, ${model.cityName}`}
                  href={`${model.canonicalPath}/${encodeURIComponent(activeZone.slug)}`}
                  className="hover:text-emerald-700 font-semibold text-cyan-800"
                >
                  {activeZone.name}
                </Link>
              ) : (
                <span className="text-cyan-800 font-bold">{activeZone.name}</span>
              )}
            </>
          )}
          {activeLocality && (
            <>
              <span>/</span>
              <span className="text-emerald-800 font-bold">{activeLocality}</span>
            </>
          )}
        </nav>

        {/* Hero & Relatable Opening */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link title={`Browse all cities in ${model.countryName}`}
              href={`/prefab-rooms/${model.countryCode.toLowerCase()}`}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white border border-slate-300 text-slate-800 font-semibold hover:border-emerald-600"
            >
              <Globe2 className="w-3.5 h-3.5 text-emerald-700" />
              <span>{model.countryName}</span>
            </Link>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-bold">
              <MapPin className="w-3.5 h-3.5 text-cyan-700" />
              <span>
                {model.cityName}, {model.stateName} • {model.postalCode}
                {activeZone ? ` • ${activeZone.name}` : ""}
                {activeLocality ? ` • ${activeLocality}` : ""}
              </span>
            </div>
            <span className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
              <Sun className="w-3.5 h-3.5 text-amber-700" />
              <span>{content.climateLabel}</span>
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Prefab Rooms, Backyard Offices &amp; Portable Studios in{" "}
            {activeLocality
              ? `${activeLocality}, ${model.cityName}`
              : activeZone
              ? `${activeZone.name}, ${model.cityName}`
              : `${model.cityName}, ${model.stateName}`}
          </h1>

          <div className="local-summary-card p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5">
            <p className="text-sm sm:text-base text-slate-800 leading-relaxed font-medium">
              {content.headlineIntro}
            </p>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{content.localStory}</p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link title={`Design & Price a Prefab Room in 3D for ${focusPlace}`}
                href={studioLaunchHref}
                rel="nofollow"
                className="py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition"
              >
                <Box className="w-3.5 h-3.5" />
                <span>Design &amp; Price in 3D for {focusPlace}</span>
              </Link>
              <Link title={`List Your Prefab Business in ${model.cityName}`}
                href={vendorEnrollHref}
                rel="nofollow"
                className="py-2.5 px-4 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-600 text-emerald-800 font-bold text-xs inline-flex items-center gap-1.5 transition"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>List Your Prefab Business in {model.cityName}</span>
              </Link>
            </div>
          </div>
        </header>

        {/* Key Local Snapshot Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-700" />
              <span>Local Service Hub</span>
            </div>
            <p className="text-slate-700">{model.streetAddress}</p>
            <p className="font-mono text-slate-600">
              {model.cityName}, {model.stateCode} {model.postalCode}, {model.countryCode}
            </p>
            <p className="font-mono font-bold text-emerald-800 flex items-center gap-1 pt-1">
              <Phone className="w-3.5 h-3.5" /> {model.telephone}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-cyan-700" />
              <span>Typical Budget &amp; Delivery</span>
            </div>
            <p className="text-slate-700">
              Ready-room range:{" "}
              <strong className="font-mono text-slate-900">
                {fmt(model.lowPrice)}–{fmt(model.highPrice)}
              </strong>
            </p>
            {model.countryCode === "IN" ? (
              <>
                <p className="text-slate-700">
                  Ground crane drop:{" "}
                  <strong className="font-mono text-slate-900">
                    ₹{DEFAULT_LOGISTICS_CONFIG.craneGroundFee.toLocaleString("en-IN")}
                  </strong>
                </p>
                <p className="text-slate-600">
                  Terrace boom lift: ₹{DEFAULT_LOGISTICS_CONFIG.craneTerraceFee.toLocaleString("en-IN")}
                </p>
              </>
            ) : (
              <>
                <p className="text-slate-700">
                  Setup options: <strong className="text-slate-900">1-day crane drop or walk-in panel kit</strong>
                </p>
                <p className="text-slate-600">Coverage radius: ~120 km around {model.cityName}</p>
              </>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-2">
            <div className="space-y-1">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>Checked Local Info</span>
              </div>
              <p className="font-mono text-emerald-800 font-bold">
                ★ {productReview.ratingValue}/5 ({productReview.reviewCount} local benchmark
                {productReview.reviewCount === 1 ? "" : "s"})
              </p>
              <p className="text-[11px] text-slate-600 leading-relaxed">{content.verifiedByNote}</p>
            </div>
          </div>
        </section>

        {/* Everyday Local Use Cases */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <span>How Families &amp; Small Businesses in {model.cityName} Use These Rooms</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {content.localUseCases.map((uc) => (
              <div key={uc.title} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2">
                <h3 className="text-sm font-extrabold text-slate-900">{uc.title}</h3>
                <p className="text-xs text-slate-700 leading-relaxed">{uc.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Local Makers & Business Directory + Self-Listing Invite */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Local Makers &amp; Cabin Builders Serving {focusPlace}
              </h2>
              <p className="text-xs text-slate-600">
                Compare workshop address, build times, and warranties before requesting custom pricing.
              </p>
            </div>
            <Link title={`Add Your Prefab Business in ${model.cityName} Free`}
              href={vendorEnrollHref}
              rel="nofollow"
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs inline-flex items-center gap-1.5 transition"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Add Your Business Here Free</span>
            </Link>
          </div>

          {model.vendors.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {model.vendors.map((v) => (
                <article
                  key={v.id}
                  className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {v.logoUrl && (
                          <img
                            title={`${v.companyName} logo`}
                            loading="lazy"
                            decoding="async"
                            src={v.logoUrl}
                            alt={`${v.companyName} logo`}
                            className="w-10 h-10 rounded-xl border border-slate-200 bg-white object-contain shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <h3 className="font-extrabold text-slate-900 text-base">{v.companyName}</h3>
                          <p className="text-slate-600 font-medium">
                            {v.streetAddress ? `${v.streetAddress} • ` : ""}
                            {v.city}
                            {v.postalCode ? ` (${v.postalCode})` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-lg shrink-0">
                        ★ {Number(v.rating || 4.5).toFixed(1)}
                      </span>
                    </div>

                    {v.tagline && <p className="text-slate-700 leading-relaxed">{v.tagline}</p>}

                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800">
                        Ready in {v.leadDays} days
                      </span>
                      <span className="px-2 py-0.5 rounded bg-cyan-50 border border-cyan-200 text-cyan-800">
                        {v.warrantyYears}-yr warranty
                      </span>
                      {v.gstin && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-800 font-mono">
                          Reg: {v.gstin}
                        </span>
                      )}
                    </div>

                    {v.serviceAreas && v.serviceAreas.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {v.serviceAreas.slice(0, 5).map((sa, idx) => (
                          <span
                            key={`${sa.cityName}-${idx}`}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-50 border border-slate-200 text-slate-700"
                          >
                            {sa.locality || sa.neighborhood || sa.cityName}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                    <Link
                      title={`Get Quote from ${v.companyName} in 3D Studio`}
                      href={`/?vendor=${encodeURIComponent(v.id)}&location=${encodeURIComponent(focusPlace)}`}
                      rel="nofollow"
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-center transition"
                    >
                      Get Quote in 3D Studio
                    </Link>
                    {v.phone && (
                      <a
                        title={`Call ${v.companyName}`}
                        href={`tel:${v.phone.replace(/\s+/g, "")}`}
                        className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-semibold inline-flex items-center gap-1"
                      >
                        <Phone className="w-3 h-3" />
                        <span>Call</span>
                      </a>
                    )}
                    {v.websiteUrl && (
                      <a
                        title={`Visit ${v.companyName} Website`}
                        href={v.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2 px-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold inline-flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>Site</span>
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
              <p className="text-sm font-bold text-slate-900">
                No direct verified makers listed inside {model.cityName} yet.
              </p>
              <p className="text-xs text-slate-600 max-w-xl mx-auto">
                Regional manufacturers ship flat-pack kits across {model.stateName}. Are you a local prefab builder or cabin workshop near {model.cityName}?
              </p>
              <Link title={`List Your Prefab Workshop in ${model.cityName} Free`}
                href={vendorEnrollHref}
                rel="nofollow"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>List Your Workshop in {model.cityName} Free</span>
              </Link>
            </div>
          )}
        </section>

        {/* Weather Context + Seasonal Care + Street & Permit Notes */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-700" />
              <span>{content.weatherTitle}</span>
            </h2>
            <p className="text-xs text-slate-700 leading-relaxed">{content.weatherSummary}</p>
            <div className="pt-2 space-y-2 border-t border-slate-200">
              <div className="text-xs font-extrabold text-slate-900">
                Simple Care Tips for {model.cityName} Weather:
              </div>
              <ul className="space-y-1.5 text-xs text-slate-700">
                {content.careTips.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-cyan-700" />
                <span>Getting Delivery Through {focusPlace} Streets</span>
              </h2>
              <p className="text-xs text-slate-700 leading-relaxed">{content.streetAccessNote}</p>
            </div>
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Local Permission &amp; Neighbor Rules ({model.stateName})
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{content.permitSummary}</p>
            </div>
          </div>
        </section>

        {/* Plain-Language Money & Safety Protection */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
            <h2 className="text-sm font-extrabold text-amber-950 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-800" />
              <span>Extra Costs Homeowners Often Forget to Budget</span>
            </h2>
            <ul className="space-y-2 text-xs text-slate-800">
              {content.hiddenCosts.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="font-bold text-amber-800">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
            <h2 className="text-sm font-extrabold text-emerald-950 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-800" />
              <span>4 Things to Check Before Paying Any Advance</span>
            </h2>
            <ul className="space-y-2 text-xs text-slate-800">
              {content.depositChecklist.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Neighborhoods & Localities Service Coverage */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-700" />
              <span>{model.cityName} Neighborhoods &amp; Localities Covered</span>
            </h2>
            {(activeZone || activeLocality) && (
              <Link title={`Show all neighborhoods in ${model.cityName}`} href={model.canonicalPath} className="text-xs text-emerald-700 hover:text-emerald-900 font-bold">
                Show All Neighborhoods
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {model.zones.map((z) => {
              const isZoneActive = activeZone?.slug === z.slug;
              return (
                <div
                  key={z.slug}
                  className={`p-4 rounded-2xl border space-y-2.5 transition ${
                    isZoneActive ? "bg-emerald-50 border-emerald-500 shadow-sm" : "bg-white border-slate-200"
                  }`}
                >
                  <Link title={`Prefab Pricing & Builders in ${z.name}, ${model.cityName}`}
                    href={`${model.canonicalPath}/${encodeURIComponent(z.slug)}`}
                    className="font-extrabold text-sm text-slate-900 hover:text-emerald-700 block"
                  >
                    {z.name}
                  </Link>
                  <div className="flex flex-wrap gap-1.5">
                    {z.localities.map((loc) => {
                      const isLocActive = activeLocality
                        ? toGeoSlug(activeLocality) === toGeoSlug(loc)
                        : false;
                      return (
                        <Link title={`Prefab Room Quotes in ${loc}, ${model.cityName}`}
                          key={loc}
                          href={`${model.canonicalPath}/${encodeURIComponent(z.slug)}/${encodeURIComponent(toGeoSlug(loc))}`}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                            isLocActive
                              ? "bg-cyan-700 border-cyan-700 text-white font-bold"
                              : "bg-slate-50 border-slate-300 text-slate-800 hover:border-emerald-600 hover:text-emerald-800"
                          }`}
                        >
                          {loc}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Localized Buyer FAQs */}
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-emerald-700" />
            <span>Common Questions from {focusPlace} Buyers</span>
          </h2>
          <div className="space-y-2.5">
            {content.faqs.map((faq, idx) => (
              <details
                key={faq.question}
                open={idx === 0}
                className="group p-4 rounded-2xl bg-white border border-slate-200 shadow-sm"
              >
                <summary className="font-bold text-sm text-slate-900 cursor-pointer list-none flex items-center justify-between gap-3">
                  <span>{faq.question}</span>
                  <span className="text-emerald-700 text-xs font-mono shrink-0">+</span>
                </summary>
                <p className="local-faq-answer text-xs sm:text-sm text-slate-700 leading-relaxed pt-2.5 mt-2.5 border-t border-slate-100">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>

        {model.guides.length > 0 && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-slate-900">
                Local &amp; Regional Prefab Guides for {model.cityName}
              </h2>
              <Link title="Browse All Prefab Buyer Guides" href="/guides" className="text-xs text-emerald-700 hover:text-emerald-900 font-bold">
                View All Guides →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {model.guides.slice(0, 6).map((g) => (
                <Link title={g.title}
                  key={g.slug}
                  href={`/guides/${g.slug}`}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 flex flex-col justify-between gap-2 transition shadow-sm"
                >
                  <div className="space-y-1">
                    <span className="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {g.scope === "city"
                        ? `${model.cityName} Guide`
                        : g.scope === "state"
                        ? `${model.stateName} Guide`
                        : g.scope === "country"
                        ? `${model.countryName} Guide`
                        : "Buyer Guide"}
                    </span>
                    <div className="font-bold text-slate-900 line-clamp-2 leading-snug">{g.title}</div>
                    {g.metaDesc && <p className="text-[11px] text-slate-600 line-clamp-2">{g.metaDesc}</p>}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                    <span>Read Guide</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Nearby Cities Mesh + Tier-1 Hub Footer */}
        {model.nearbyCities.length > 0 && (
          <section className="space-y-2.5 pt-2 border-t border-slate-200 text-xs">
            <div className="text-slate-700 font-bold">Other Cities in {model.stateName}</div>
            <div className="flex flex-wrap gap-2">
              {model.nearbyCities.map((nc) => (
                <Link title={`Prefab Rooms in ${nc.name}, ${model.stateName}`}
                  key={nc.slug}
                  href={`/prefab-rooms/${model.countryCode.toLowerCase()}/${model.stateSlug}/${nc.slug}`}
                  className="px-3 py-1 rounded-full bg-white border border-slate-300 text-slate-800 hover:border-emerald-600 font-medium transition"
                >
                  {nc.name}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3 pt-4 border-t border-slate-200 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-700 font-bold">Featured Global Hubs</span>
            <Link title="Browse All Countries, States & Cities" href="/prefab-rooms" className="text-emerald-700 hover:text-emerald-900 font-bold">
              Browse All Countries, States &amp; Cities →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {GLOBAL_CITY_HUBS.map((other) => (
              <Link title={`Prefab Rooms in ${other.city} (${other.country})`}
                key={other.slug}
                href={`/prefab-rooms/${other.slug}`}
                className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                  other.slug === model.citySlug
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "bg-white border-slate-300 text-slate-800 hover:border-emerald-700"
                }`}
              >
                {other.city} ({other.country})
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
