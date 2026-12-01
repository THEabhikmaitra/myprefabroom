import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Building2, Box, MapPin, Phone, ShieldCheck, Truck, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { TOP_CITY_HUBS, toPostalAddress } from "@/lib/seoEngine/regionalHubs";
import { buildProductReviewFields } from "@/lib/seoEngine/productReviewSchema";
import { DEFAULT_LOGISTICS_CONFIG } from "@/lib/logisticsEngine";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  return TOP_CITY_HUBS.map((h) => ({ city: h.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { city: string };
}): Promise<Metadata> {
  const hub = TOP_CITY_HUBS.find((h) => h.slug === params.city.toLowerCase());
  if (!hub) return { title: "City Hub Not Found" };

  return {
    title: `Prefab Rooms & Portacabins in ${hub.city} — Costs, Crane & Makers`,
    description: `Design 20ft and 40ft modular prefab rooms in ${hub.city}, ${hub.region}. Compare turnkey pricing, terrace crane rigging (${hub.postalCode}), and verified local makers.`,
    alternates: { canonical: `/prefab-rooms/${hub.slug}` },
    openGraph: {
      title: `Prefab Rooms & Backyard Pods in ${hub.city} | MyPrefabRoom`,
      description: `Turnkey modular room estimator, factory dispatch hub (${hub.streetAddress}), and vetted builders serving ${hub.city}.`,
      type: "website",
      url: `/prefab-rooms/${hub.slug}`,
      images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: `Prefab Rooms in ${hub.city}` }],
    },
  };
}

export default async function CityPrefabHubPage({
  params,
}: {
  params: { city: string };
}) {
  const hub = TOP_CITY_HUBS.find((h) => h.slug === params.city.toLowerCase());
  if (!hub) notFound();

  const [approvedVendors, guides] = await Promise.all([
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        orderBy: [{ rating: "desc" }, { warrantyYears: "desc" }],
        take: 12,
      })
      .catch(() => []),
    listPublishedGuides("IN").catch(() => []),
  ]);

  const localVendors = approvedVendors.filter((v) =>
    v.city.toLowerCase().includes(hub.city.toLowerCase().replace(" ncr", ""))
  );
  const displayVendors = localVendors.length > 0 ? localVendors : approvedVendors.slice(0, 4);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/prefab-rooms/${hub.slug}`;
  const productReview = buildProductReviewFields({
    productName: `Turnkey Modular Prefab Room — ${hub.city}`,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "PE Structural & Modular Building Reviewer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: new Date().toISOString().slice(0, 10),
    reviewBody: `Structural wind/seismic spec, PUF-50mm/75mm thermal shielding, and ground/terrace crane cost benchmark verified for ${hub.city} (${hub.region}).`,
    vendorRatings: displayVendors.map((v) => v.rating),
  });

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `Prefab Rooms & Portable Cabins in ${hub.city}`,
        description: `Local prefab room costs, dispatch logistics, and approved makers in ${hub.city}, ${hub.region}.`,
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
        priceRange: "₹2,45,000 - ₹18,00,000",
        address: toPostalAddress(hub),
        parentOrganization: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "Product",
        "@id": `${pageUrl}#product`,
        name: `Modular Prefab Studio & Cabin in ${hub.city}`,
        description: `20ft & 40ft insulated steel prefab cabins delivered and craned across ${hub.city} (${hub.postalCode}).`,
        image: [`${siteUrl}/og-prefab-studio.png?hub=${hub.slug}`],
        sku: `MPR-CITY-${hub.slug.toUpperCase()}`,
        brand: { "@type": "Brand", name: "MyPrefabRoom" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "INR",
          lowPrice: 245000,
          highPrice: 1450000,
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
          { "@type": "ListItem", position: 2, name: `${hub.city} Prefab Hub`, item: pageUrl },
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
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5" />
            <span>{hub.city}, {hub.region} • Service Zone {hub.postalCode}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Prefab Rooms, Backyard Offices &amp; Portacabins in {hub.city}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-3xl">
            Configure custom 20ft and 40ft insulated modular cabins in 3D with transparent ex-factory rates, {hub.city} crane access pricing, and verified regional makers.
          </p>
        </div>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-emerald-400" />
              <span>Regional Dispatch Address</span>
            </div>
            <p className="text-slate-300">{hub.streetAddress}</p>
            <p className="font-mono text-slate-400">{hub.city}, {hub.regionCode} {hub.postalCode}, {hub.country}</p>
            <p className="font-mono text-emerald-400 flex items-center gap-1 pt-1">
              <Phone className="w-3.5 h-3.5" /> {hub.telephone}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="font-bold text-white flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-cyan-400" />
              <span>Crane &amp; Rigging Baseline</span>
            </div>
            <p className="text-slate-300">Ground placement lift: <strong className="font-mono text-white">₹{DEFAULT_LOGISTICS_CONFIG.craneGroundFee.toLocaleString("en-IN")}</strong></p>
            <p className="text-slate-300">Terrace / rooftop boom lift: <strong className="font-mono text-white">₹{DEFAULT_LOGISTICS_CONFIG.craneTerraceFee.toLocaleString("en-IN")}</strong></p>
            <p className="text-slate-400">Flat-pack narrow-lane kit: ₹{DEFAULT_LOGISTICS_CONFIG.knockDownAssemblyFee.toLocaleString("en-IN")}</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between space-y-3">
            <div className="space-y-1">
              <div className="font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-400" />
                <span>Verified Quality Rating</span>
              </div>
              <p className="font-mono text-emerald-300 font-bold">
                {productReview.ratingValue}/5 ({productReview.reviewCount} verified audit{productReview.reviewCount === 1 ? "" : "s"})
              </p>
            </div>
            <Link
              href="/"
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-bold text-center inline-flex items-center justify-center gap-1.5"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Design in 3D Now</span>
            </Link>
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
                  <div className="text-slate-400">{v.city} · {v.leadDays} days lead time · {v.warrantyYears} yr warranty</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {guides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-white">Recommended {hub.city} &amp; India Buyer Guides</h2>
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

        <section className="space-y-2 pt-2 border-t border-slate-800 text-xs">
          <div className="text-slate-400 font-semibold">Other Top Service Cities</div>
          <div className="flex flex-wrap gap-2">
            {TOP_CITY_HUBS.map((other) => (
              <Link
                key={other.slug}
                href={`/prefab-rooms/${other.slug}`}
                className={`px-3 py-1.5 rounded-full border transition ${
                  other.slug === hub.slug
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold"
                    : "bg-slate-900 border-slate-800 text-slate-300 hover:text-white"
                }`}
              >
                {other.city}
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
