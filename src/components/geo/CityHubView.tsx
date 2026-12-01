import React from "react";
import Link from "next/link";
import { Building2, Box, MapPin, Phone, ShieldCheck, Truck, ArrowRight, Globe2, Compass } from "lucide-react";
import { DEFAULT_LOGISTICS_CONFIG } from "@/lib/logisticsEngine";
import { GLOBAL_CITY_HUBS, type NeighborhoodZone } from "@/lib/seoEngine/regionalHubs";
import { currencySymbolFor } from "@/lib/geo/worldGeo";
import { buildProductReviewFields } from "@/lib/seoEngine/productReviewSchema";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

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
  zones: NeighborhoodZone[];
  zoneSource: string;
  activeNeighborhoodSlug?: string;
  activeLocality?: string;
  canonicalPath: string;
  vendors: Array<{
    id: string;
    companyName: string;
    city: string;
    rating: number;
    leadDays: number;
    warrantyYears: number;
  }>;
  guides: Array<{ slug: string; title: string }>;
}

export function estimateDefaultRangeByCurrency(currency: string): { lowPrice: number; highPrice: number } {
  const map: Record<string, { lowPrice: number; highPrice: number }> = {
    INR: { lowPrice: 245000, highPrice: 1450000 },
    USD: { lowPrice: 18500, highPrice: 145000 },
    GBP: { lowPrice: 15500, highPrice: 85000 },
    EUR: { lowPrice: 17500, highPrice: 110000 },
    AUD: { lowPrice: 26000, highPrice: 160000 },
    CAD: { lowPrice: 25000, highPrice: 160000 },
    AED: { lowPrice: 65000, highPrice: 420000 },
    SGD: { lowPrice: 24000, highPrice: 148000 },
  };
  return map[currency.toUpperCase()] || { lowPrice: 18500, highPrice: 145000 };
}

export function CityHubView({ model }: { model: CityHubRenderModel }) {
  const sym = currencySymbolFor(model.currency);
  const localeTag = model.countryCode === "IN" ? "en-IN" : "en-US";
  const fmt = (n: number) => `${sym}${n.toLocaleString(localeTag)}`;

  const activeZone =
    model.zones.find((z) => z.slug === (model.activeNeighborhoodSlug || "").toLowerCase()) || null;
  const activeLocality =
    (activeZone?.localities || model.zones.flatMap((z) => z.localities)).find(
      (l) => l.toLowerCase() === (model.activeLocality || "").toLowerCase()
    ) || model.activeLocality || null;

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}${model.canonicalPath}`;

  const productReview = buildProductReviewFields({
    productName: `Turnkey Modular Prefab Room — ${model.cityName}, ${model.countryName}`,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "PE Structural & Modular Building Reviewer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: new Date().toISOString().slice(0, 10),
    reviewBody: `Structural framing, thermal envelope, and delivery logistics evaluated for ${model.cityName}, ${model.stateName} (${model.countryName}) across ${model.zones.map((z) => z.name).join(", ")}.`,
    vendorRatings: model.vendors.map((v) => v.rating),
  });

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `Prefab Rooms & Modular Pods in ${model.cityName}, ${model.stateName}`,
        description: `Modular room pricing, delivery logistics, neighborhoods & localities in ${model.cityName}, ${model.countryName}.`,
        isPartOf: { "@id": `${siteUrl}#website` },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      },
      {
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#hub`,
        name: `MyPrefabRoom ${model.cityName} Dispatch & Estimator Hub`,
        url: pageUrl,
        image: `${siteUrl}/og-prefab-studio.png?hub=${encodeURIComponent(model.citySlug)}`,
        telephone: model.telephone,
        priceRange: `${fmt(model.lowPrice)} - ${fmt(model.highPrice)}`,
        address: {
          "@type": "PostalAddress",
          streetAddress: model.streetAddress,
          addressLocality: model.cityName,
          addressRegion: model.stateName,
          postalCode: model.postalCode,
          addressCountry: model.countryCode,
        },
        areaServed: [
          { "@type": "City", name: model.cityName },
          { "@type": "AdministrativeArea", name: `${model.stateName}, ${model.countryName}` },
          ...model.zones.flatMap((z) => [
            { "@type": "Place", name: `${z.name}, ${model.cityName}` },
            ...z.localities.map((loc) => ({ "@type": "Place", name: `${loc}, ${model.cityName}` })),
          ]),
        ],
        parentOrganization: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "Product",
        "@id": `${pageUrl}#product`,
        name: `Modular Prefab Studio & Cabin in ${model.cityName}`,
        description: `Insulated steel prefab rooms, garden pods & ADUs delivered across ${model.cityName}, ${model.stateName}.`,
        image: [`${siteUrl}/og-prefab-studio.png?hub=${encodeURIComponent(model.citySlug)}`],
        sku: `MPR-${model.countryCode}-${model.citySlug.toUpperCase().slice(0, 16)}`,
        brand: { "@type": "Brand", name: "MyPrefabRoom" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: model.currency,
          lowPrice: model.lowPrice,
          highPrice: model.highPrice,
          offerCount: Math.max(1, model.vendors.length),
          availability: "https://schema.org/InStock",
          url: siteUrl,
        },
        review: productReview.review,
        aggregateRating: productReview.aggregateRating,
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Global Locations", item: `${siteUrl}/prefab-rooms` },
          {
            "@type": "ListItem",
            position: 3,
            name: model.countryName,
            item: `${siteUrl}/prefab-rooms/${model.countryCode.toLowerCase()}`,
          },
          {
            "@type": "ListItem",
            position: 4,
            name: model.stateName,
            item: `${siteUrl}/prefab-rooms/${model.countryCode.toLowerCase()}/${model.stateSlug}`,
          },
          { "@type": "ListItem", position: 5, name: model.cityName, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Hierarchical Breadcrumb Bar */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
          <Link href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
            Global Locations
          </Link>
          <span>/</span>
          <Link href={`/prefab-rooms/${model.countryCode.toLowerCase()}`} className="hover:text-emerald-700 font-semibold">
            {model.countryName}
          </Link>
          <span>/</span>
          <Link
            href={`/prefab-rooms/${model.countryCode.toLowerCase()}/${model.stateSlug}`}
            className="hover:text-emerald-700 font-semibold"
          >
            {model.stateName}
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">{model.cityName}</span>
          {activeZone && (
            <>
              <span>/</span>
              <span className="text-cyan-800 font-bold">{activeZone.name}</span>
            </>
          )}
          {activeLocality && (
            <>
              <span>/</span>
              <span className="text-emerald-800 font-bold">{activeLocality}</span>
            </>
          )}
        </nav>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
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
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Prefab Rooms, Office Pods &amp; ADUs in{" "}
            {activeLocality
              ? `${activeLocality}, ${model.cityName}`
              : activeZone
              ? `${activeZone.name}, ${model.cityName}`
              : `${model.cityName}, ${model.stateName}`}
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
            Configure custom 20ft and 40ft insulated modular cabins in 3D with transparent pricing ({model.currency}), delivery &amp; crane access planning across{" "}
            {activeLocality || activeZone?.name || `${model.cityName} neighborhoods`}, and vetted regional makers serving {model.countryName}.
          </p>
        </div>

        {/* Metrics & Dispatch Info */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-700" />
              <span>Regional Dispatch Corridor</span>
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
              <span>Turnkey Range &amp; Logistics</span>
            </div>
            <p className="text-slate-700">
              Budget range:{" "}
              <strong className="font-mono text-slate-900">
                {fmt(model.lowPrice)}–{fmt(model.highPrice)}
              </strong>
            </p>
            {model.countryCode === "IN" ? (
              <>
                <p className="text-slate-700">
                  Ground crane lift:{" "}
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
                  Delivery mode: <strong className="text-slate-900">Flat-pack or crane offload</strong>
                </p>
                <p className="text-slate-600">Local code ready: {model.stateName} wind &amp; thermal compliance</p>
              </>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>Verified Quality Rating</span>
              </div>
              <p className="font-mono text-emerald-800 font-bold">
                {productReview.ratingValue}/5 ({productReview.reviewCount} verified audit
                {productReview.reviewCount === 1 ? "" : "s"})
              </p>
            </div>
            <Link
              href={`/?location=${encodeURIComponent(`${activeLocality ? `${activeLocality}, ` : ""}${model.cityName}, ${model.countryName}`)}`}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-center inline-flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Design in 3D for {activeLocality || model.cityName}</span>
            </Link>
          </div>
        </section>

        {/* Neighborhoods & Localities Service Coverage */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-700" />
              <span>{model.cityName} Neighborhoods &amp; Localities Served</span>
            </h2>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700">
                zones: {model.zoneSource}
              </span>
              {(activeZone || activeLocality) && (
                <Link
                  href={model.canonicalPath}
                  className="text-emerald-700 hover:text-emerald-900 font-bold"
                >
                  Show All Zones
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {model.zones.map((z) => {
              const isZoneActive = activeZone?.slug === z.slug;
              return (
                <div
                  key={z.slug}
                  className={`p-4 rounded-2xl border space-y-2.5 transition ${
                    isZoneActive
                      ? "bg-emerald-50 border-emerald-500 shadow-sm"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <Link
                    href={`${model.canonicalPath}?neighborhood=${encodeURIComponent(z.slug)}`}
                    className="font-extrabold text-sm text-slate-900 hover:text-emerald-700 block"
                  >
                    {z.name}
                  </Link>
                  <div className="flex flex-wrap gap-1.5">
                    {z.localities.map((loc) => {
                      const isLocActive = activeLocality?.toLowerCase() === loc.toLowerCase();
                      return (
                        <Link
                          key={loc}
                          href={`${model.canonicalPath}?neighborhood=${encodeURIComponent(z.slug)}&locality=${encodeURIComponent(loc)}`}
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

        {model.vendors.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Verified Manufacturers Serving {model.cityName}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {model.vendors.map((v) => (
                <div key={v.id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-900 text-sm">{v.companyName}</span>
                    <span className="font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                      ★ {Number(v.rating || 4.5).toFixed(1)}
                    </span>
                  </div>
                  <div className="text-slate-700">
                    {v.city} · {v.leadDays} days lead time · {v.warrantyYears} yr warranty
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {model.guides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Recommended {model.countryName} &amp; {model.cityName} Buyer Guides
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {model.guides.slice(0, 4).map((g) => (
                <Link
                  key={g.slug}
                  href={`/guides/${g.slug}`}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 flex items-center justify-between gap-2 transition shadow-sm"
                >
                  <span className="font-bold text-slate-900 line-clamp-1">{g.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3 pt-4 border-t border-slate-200 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-700 font-bold">Tier-1 Global Metro Hubs</span>
            <Link href="/prefab-rooms" className="text-emerald-700 hover:text-emerald-900 font-bold">
              All Countries, States &amp; Cities →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {GLOBAL_CITY_HUBS.map((other) => (
              <Link
                key={other.slug}
                href={`/prefab-rooms/${other.slug}`}
                className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                  other.slug === model.citySlug
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-white border-slate-300 text-slate-800 hover:border-emerald-600"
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
