import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { MarketplaceClient } from "@/components/marketplace/MarketplaceClient";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Porta Cabin & Prefab Container Marketplace | Readymade, Used & Pre-Design",
    description:
      "Buy ready-made new porta cabins, 2nd hand refurbished containers, or compare quotes from verified manufacturers on interactive 3D pre-designed cabins.",
    alternates: {
      canonical: "/marketplace",
      languages: buildHreflangLanguages("/marketplace", { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: "Porta Cabin & Prefab Marketplace | MyPrefabRoom",
      description:
        "Browse ready-made porta cabins, used shipping containers, and pre-designed 3D modular layouts with live vendor quote requests.",
      type: "website",
      url: "/marketplace",
      siteName: "MyPrefabRoom",
    },
  };
}

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams?: { type?: string; post?: string };
}) {
  const rawListings = await prisma.marketplaceListing
    .findMany({
      where: { status: "ACTIVE" },
      include: {
        seller: { select: { id: true, name: true, role: true } },
        vendor: {
          select: {
            id: true,
            companyName: true,
            slug: true,
            city: true,
            countryCode: true,
            currency: true,
            rating: true,
            leadDays: true,
            warrantyYears: true,
            kycVerified: true,
            approvalStatus: true,
          },
        },
        design: {
          select: {
            id: true,
            slug: true,
            title: true,
            previewImage: true,
            viewCount: true,
            shareCount: true,
            remixCount: true,
            quoteCount: true,
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              select: { bomJson: true, sceneJson: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
    .catch(() => []);

  const visibleListings = rawListings
    .filter(
      (it) =>
        it.listingType !== "READYMADE" || !it.vendor || it.vendor.approvalStatus === "APPROVED"
    )
    .map((it) => ({
      ...it,
      createdAt: it.createdAt.toISOString(),
    }));

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "MyPrefabRoom Porta Cabin & Prefab Container Marketplace",
    url: `${siteUrl}/marketplace`,
    description:
      "Readymade new porta cabins, 2nd hand used prefab containers, and 3D pre-designed units open for vendor quotes.",
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
        <MarketplaceClient
          initialListings={visibleListings}
          initialType={String(searchParams?.type || "ALL").toUpperCase()}
          initialOpenPost={searchParams?.post === "1"}
        />

        {/* SSR Reference Catalog & Technical Buying Guide so search crawlers index deep cabin specs even with 0 active dealer posts */}
        <section aria-labelledby="mkt-blueprints-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="mkt-blueprints-heading" className="text-xl sm:text-2xl font-extrabold text-slate-900">
                Pre-Designed 3D Porta Cabin &amp; Container Blueprints Ready to Quote
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Inspect structural BOM, 50mm/75mm PUF insulation, and crane delivery rules or customize any blueprint in 3D before sending a multi-maker RFQ.
              </p>
            </div>
            <Link
              href="/floorplans"
              prefetch={false}
              className="text-xs font-bold text-emerald-800 hover:underline"
            >
              Browse All {ROOM_PRESETS.length} Blueprints →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {ROOM_PRESETS.slice(0, 6).map((preset) => (
              <div
                key={preset.id}
                className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-emerald-800">
                    <span>{preset.sizeLabel}</span>
                    <span>{preset.badge}</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{preset.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{preset.subtitle}</p>
                  {preset.specs && (
                    <div className="pt-1 text-[11px] text-slate-700 space-y-0.5">
                      <div>Insulation: <strong>{preset.specs.wallInsulation}</strong></div>
                      <div>Frame: <strong>{preset.specs.frameSteelSpec}</strong></div>
                      <div>Dispatch: {preset.specs.transportMode}</div>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold">
                  <Link
                    href={`/floorplans/${encodeURIComponent(preset.id)}`}
                    prefetch={false}
                    className="text-emerald-800 hover:underline"
                  >
                    Inspect Spec Sheet →
                  </Link>
                  <Link
                    href={`/?preset=${encodeURIComponent(preset.id)}`}
                    rel="nofollow"
                    prefetch={false}
                    className="text-cyan-800 hover:underline"
                  >
                    Open 3D Configurator
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="mkt-compare-heading" className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <h2 id="mkt-compare-heading" className="text-lg sm:text-xl font-extrabold text-slate-900">
              How Readymade, Used 2nd-Hand &amp; Pre-Design Quotes Compare
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              MyPrefabRoom exclusively lists portable cabins and ISO shipping-container conversions built for rapid site deployment, rooftop additions, clinics, guard booths, and modular work studios.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700 leading-relaxed">
            <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
              <h3 className="font-bold text-slate-900 text-sm">1. Readymade New Porta Cabins</h3>
              <p>
                Factory-built 10x10, 20x8, and 40x8 ft modules from KYC-verified fabricators. Built with RHS steel frames, CNC wall cutouts, waterproof 18mm cement fiberboard flooring, and concealed electrical conduits ready for single-day crane placement.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2">
              <h3 className="font-bold text-slate-900 text-sm">2. Used &amp; Refurbished Containers</h3>
              <p>
                Pre-owned Wind &amp; Watertight (WWT) or Cargo-Worthy (CWO) cabins resold directly by contractors and fleet yards. Buyers can inspect age, corner-casting weld integrity, forklift pocket spacing, and submit direct counter-offers.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-cyan-50/60 border border-cyan-200 space-y-2">
              <h3 className="font-bold text-slate-900 text-sm">3. Custom 3D Pre-Design RFQs</h3>
              <p>
                Configure your exact door/window cutouts, split HVAC tonnage, 50mm or 75mm PUF thermal roof canopy, and solar battery sizing in 3D, then broadcast one itemized bill of materials to multiple regional makers for side-by-side bids.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2 border-t border-slate-100">
            <Link href="/calculators/prefab-cost" prefetch={false} className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-semibold text-slate-800">
              Instant Turnkey Cost Calculator →
            </Link>
            <Link href="/calculators/crane-delivery" prefetch={false} className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-semibold text-slate-800">
              Crane &amp; Flat-Pack Access Check →
            </Link>
            <Link href="/vendor" prefetch={false} className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-semibold text-slate-800">
              List Your Inventory as a Maker →
            </Link>
            <Link href="/guides" prefetch={false} className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-semibold text-slate-800">
              Read Structural &amp; Permit Guides →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 text-[11px] text-slate-600">
            <span className="font-bold text-slate-800">Active Dispatch Hubs:</span>
            {GLOBAL_CITY_HUBS.slice(0, 10).map((hub) => (
              <Link
                key={hub.slug}
                href={`/prefab-rooms/${hub.slug}`}
                prefetch={false}
                className="px-2.5 py-0.5 rounded-full bg-slate-100 hover:bg-emerald-50 border border-slate-200 text-slate-700 hover:text-emerald-800"
              >
                {hub.city}
              </Link>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
