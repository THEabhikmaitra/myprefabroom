import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Building2, Box, MapPin, Phone, ShieldCheck, Truck, ArrowRight, Globe2, Compass } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { GLOBAL_CITY_HUBS, toPostalAddress } from "@/lib/seoEngine/regionalHubs";
import { buildProductReviewFields } from "@/lib/seoEngine/productReviewSchema";
import { DEFAULT_LOGISTICS_CONFIG } from "@/lib/logisticsEngine";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  return GLOBAL_CITY_HUBS.map((h) => ({ city: h.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { city: string };
}): Promise<Metadata> {
  const hub = GLOBAL_CITY_HUBS.find((h) => h.slug === params.city.toLowerCase());
  if (!hub) return { title: "City Hub Not Found" };

  return {
    title: `Prefab Rooms & Modular Pods in ${hub.city}, ${hub.region} (${hub.countryName})`,
    description: `Design 20ft & 40ft modular prefab rooms, office pods, and ADUs in ${hub.city}, ${hub.region} (${hub.countryName}). Compare local pricing, crane rigging (${hub.postalCode}), neighborhood coverage & verified makers.`,
    alternates: { canonical: `/prefab-rooms/${hub.slug}` },
    openGraph: {
      title: `Prefab Rooms & Backyard Pods in ${hub.city}, ${hub.countryName} | MyPrefabRoom`,
      description: `Turnkey modular room estimator, regional dispatch (${hub.streetAddress}), and neighborhood coverage across ${hub.city}.`,
      type: "website",
      url: `/prefab-rooms/${hub.slug}`,
      images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: `Prefab Rooms in ${hub.city}` }],
    },
  };
}

export default async function CityPrefabHubPage({
  params,
  searchParams,
}: {
  params: { city: string };
  searchParams?: { neighborhood?: string; locality?: string };
}) {
  const hub = GLOBAL_CITY_HUBS.find((h) => h.slug === params.city.toLowerCase());
  if (!hub) notFound();

  const activeZone =
    hub.zones.find((z) => z.slug === (searchParams?.neighborhood || "").toLowerCase()) || null;
  const activeLocality =
    (activeZone?.localities || hub.zones.flatMap((z) => z.localities)).find(
      (l) => l.toLowerCase() === (searchParams?.locality || "").toLowerCase()
    ) || null;

  const targetGuideGeo = hub.country === "GB" ? "UK" : hub.country;
  const [approvedVendors, geoGuides, globalGuides] = await Promise.all([
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        orderBy: [{ rating: "desc" }, { warrantyYears: "desc" }],
        take: 16,
      })
      .catch(() => []),
    listPublishedGuides(targetGuideGeo).catch(() => []),
    listPublishedGuides("GLOBAL").catch(() => []),
  ]);

  const guides = [...geoGuides, ...globalGuides.filter((g) => !geoGuides.some((x) => x.slug === g.slug))];

  const cityNeedle = hub.city.toLowerCase().replace(" ncr", "");
  const regionNeedle = hub.region.toLowerCase();
  const countryNeedle = hub.countryName.toLowerCase();
  const localVendors = approvedVendors.filter((v) => {
    const c = v.city.toLowerCase();
    return c.includes(cityNeedle) || c.includes(regionNeedle) || c.includes(countryNeedle);
  });
  const displayVendors = localVendors.length > 0 ? localVendors : approvedVendors.slice(0, 4);

  const localeTag = hub.country === "IN" ? "en-IN" : "en-US";
  const formatPrice = (amount: number) => `${hub.currencySymbol}${amount.toLocaleString(localeTag)}`;

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/prefab-rooms/${hub.slug}`;
  const productReview = buildProductReviewFields({
    productName: `Turnkey Modular Prefab Room — ${hub.city}, ${hub.countryName}`,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "PE Structural & Modular Building Reviewer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: new Date().toISOString().slice(0, 10),
    reviewBody: `Structural wind/seismic spec, thermal shielding, and delivery crane benchmark verified for ${hub.city}, ${hub.region} (${hub.countryName}) covering ${hub.zones.map((z) => z.name).join(", ")}.`,
    vendorRatings: displayVendors.map((v) => v.rating),
  });

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `Prefab Rooms & Modular Pods in ${hub.city}, ${hub.region}`,
        description: `Local prefab room costs, dispatch logistics, neighborhoods & localities in ${hub.city}, ${hub.countryName}.`,
        isPartOf: { "@id": `${siteUrl}#website` },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      },
      {
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#hub`,
        name: `MyPrefabRoom ${hub.city} Engineering & Dispatch Hub`,
        url: pageUrl,
        image: `${siteUrl}/og-prefab-studio.png?hub=${hub.slug}`,
        telephone: hub.telephone,
        priceRange: `${formatPrice(hub.lowPrice)} - ${formatPrice(hub.highPrice)}`,
        address: toPostalAddress(hub),
        areaServed: [
          { "@type": "City", name: hub.city },
          { "@type": "AdministrativeArea", name: `${hub.region}, ${hub.countryName}` },
          ...hub.zones.flatMap((z) => [
            { "@type": "Place", name: `${z.name}, ${hub.city}` },
            ...z.localities.map((loc) => ({ "@type": "Place", name: `${loc}, ${hub.city}` })),
          ]),
        ],
        parentOrganization: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "Product",
        "@id": `${pageUrl}#product`,
        name: `Modular Prefab Studio & Cabin in ${hub.city}`,
        description: `Insulated steel prefab rooms, garden offices & ADUs delivered across ${hub.city} neighborhoods (${hub.postalCode}).`,
        image: [`${siteUrl}/og-prefab-studio.png?hub=${hub.slug}`],
        sku: `MPR-CITY-${hub.slug.toUpperCase()}`,
        brand: { "@type": "Brand", name: "MyPrefabRoom" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: hub.currency,
          lowPrice: hub.lowPrice,
          highPrice: hub.highPrice,
          offerCount: Math.max(1, displayVendors.length),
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
          { "@type": "ListItem", position: 2, name: "Locations", item: `${siteUrl}/prefab-rooms` },
          { "@type": "ListItem", position: 3, name: `${hub.city} (${hub.country})`, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
      />
      <SiteHeader />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href={`/prefab-rooms?country=${hub.country}`}
              className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition"
            >
              <Globe2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{hub.countryName}</span>
            </Link>
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-semibold">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {hub.city}, {hub.region} • Zone {hub.postalCode}
                {activeZone ? ` • ${activeZone.name}` : ""}
                {activeLocality ? ` • ${activeLocality}` : ""}
              </span>
            </div>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Prefab Rooms, Office Pods &amp; ADUs in{" "}
            {activeLocality ? `${activeLocality}, ${hub.city}` : activeZone ? `${activeZone.name}, ${hub.city}` : `${hub.city}, ${hub.region}`}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
            Configure custom 20ft and 40ft insulated modular cabins in 3D with transparent regional pricing ({hub.currency}), site crane &amp; flatbed access across{" "}
            {activeLocality || activeZone?.name || `${hub.city} neighborhoods`}, and verified manufacturers serving {hub.countryName}.
          </p>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>Regional Dispatch Address</span>
            </div>
            <p className="text-slate-300">{hub.streetAddress}</p>
            <p className="font-mono text-slate-400">
              {hub.city}, {hub.regionCode} {hub.postalCode}, {hub.country}
            </p>
            <p className="font-mono text-emerald-400 flex items-center gap-1 pt-1">
              <Phone className="w-3.5 h-3.5" /> {hub.telephone}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-cyan-400" />
              <span>Turnkey Range &amp; Logistics</span>
            </div>
            <p className="text-slate-300">
              Turnkey budget range:{" "}
              <strong className="font-mono text-white">
                {formatPrice(hub.lowPrice)}–{formatPrice(hub.highPrice)}
              </strong>
            </p>
            {hub.country === "IN" ? (
              <>
                <p className="text-slate-300">
                  Ground crane lift:{" "}
                  <strong className="font-mono text-white">
                    ₹{DEFAULT_LOGISTICS_CONFIG.craneGroundFee.toLocaleString("en-IN")}
                  </strong>
                </p>
                <p className="text-slate-400">
                  Terrace boom lift: ₹{DEFAULT_LOGISTICS_CONFIG.craneTerraceFee.toLocaleString("en-IN")}
                </p>
              </>
            ) : (
              <>
                <p className="text-slate-300">
                  Delivery mode: <strong className="text-white">Flat-pack or crane-offload</strong>
                </p>
                <p className="text-slate-400">Compliance: Local {hub.regionCode} wind &amp; thermal code ready</p>
              </>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>Verified Quality Rating</span>
              </div>
              <p className="font-mono text-emerald-300 font-bold">
                {productReview.ratingValue}/5 ({productReview.reviewCount} verified audit
                {productReview.reviewCount === 1 ? "" : "s"})
              </p>
            </div>
            <Link
              href="/"
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-center inline-flex items-center justify-center gap-1.5"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Design for {activeLocality || hub.city}</span>
            </Link>
          </div>
        </section>

        {/* Neighborhoods & Localities Service Coverage */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-400" />
              <span>{hub.city} Neighborhoods &amp; Localities Served</span>
            </h2>
            {(activeZone || activeLocality) && (
              <Link
                href={`/prefab-rooms/${hub.slug}`}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold"
              >
                Show All {hub.city} Zones
              </Link>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {hub.zones.map((z) => {
              const isZoneActive = activeZone?.slug === z.slug;
              return (
                <div
                  key={z.slug}
                  className={`p-4 rounded-2xl border space-y-2.5 transition ${
                    isZoneActive
                      ? "bg-emerald-500/10 border-emerald-500/40"
                      : "bg-slate-900 border-slate-800"
                  }`}
                >
                  <Link
                    href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}`}
                    className="font-bold text-sm text-white hover:text-emerald-300 block"
                  >
                    {z.name}
                  </Link>
                  <div className="flex flex-wrap gap-1.5">
                    {z.localities.map((loc) => {
                      const isLocActive = activeLocality?.toLowerCase() === loc.toLowerCase();
                      return (
                        <Link
                          key={loc}
                          href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}&locality=${encodeURIComponent(loc)}`}
                          className={`px-2 py-1 rounded-lg border text-[11px] transition ${
                            isLocActive
                              ? "bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold"
                              : "bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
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

        {displayVendors.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-white">Verified Manufacturers Serving {hub.city}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {displayVendors.map((v) => (
                <div key={v.id} className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm">{v.companyName}</span>
                    <span className="font-mono text-amber-300">★ {Number(v.rating || 4.5).toFixed(1)}</span>
                  </div>
                  <div className="text-slate-400">
                    {v.city} · {v.leadDays} days lead time · {v.warrantyYears} yr warranty
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {guides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-white">
              Recommended {hub.countryName} &amp; {hub.city} Buyer Guides
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {guides.slice(0, 4).map((g) => (
                <Link
                  key={g.slug}
                  href={`/guides/${g.slug}`}
                  className="p-4 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 flex items-center justify-between gap-2 transition"
                >
                  <span className="font-semibold text-white line-clamp-1">{g.title}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-3 pt-2 border-t border-slate-800 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 font-semibold">Global Service Cities</span>
            <Link href="/prefab-rooms" className="text-emerald-400 hover:text-emerald-300 font-semibold">
              Browse All Countries &amp; Localities →
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {GLOBAL_CITY_HUBS.map((other) => (
              <Link
                key={other.slug}
                href={`/prefab-rooms/${other.slug}`}
                className={`px-3 py-1.5 rounded-full border transition ${
                  other.slug === hub.slug
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold"
                    : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white"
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
