import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, Building2, CheckCircle2, MapPin, ShieldCheck, Star } from "lucide-react";
import { listPublicMakers } from "@/lib/vendors/publicMakerReader";
import { MakersDirectoryClient } from "@/components/makers/MakersDirectoryClient";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Verified Prefab & Portacabin Manufacturers Directory",
    description:
      "Compare approved portacabin builders, container home fabricators, and flat-pack modular manufacturers with transparent base rate cards, lead times, and 3D configurators.",
    alternates: {
      canonical: "/makers",
      languages: buildHreflangLanguages("/makers", { detectedCountry, acceptLanguage }),
    },
  };
}

export default async function MakersDirectoryPage() {
  const makers = await listPublicMakers(80);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/makers#collection`,
        url: `${siteUrl}/makers`,
        name: "MyPrefabRoom Verified Prefab & Portacabin Manufacturers Directory",
        description:
          "Directory of approved modular room & portacabin fabricators with lead days, warranty coverage, and interactive 3D configurator integration.",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Makers Directory", item: `${siteUrl}/makers` },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-900 text-xs font-semibold">
              <Building2 className="w-3.5 h-3.5" />
              <span>Verified Prefab &amp; Portacabin Fabricators</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Verified Prefab Room Makers &amp; Yards
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed">
              Inspect verified factory rate cards, production lead times, structural warranty coverage, and service cities — or customize a 3D blueprint directly with any maker.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/vendor"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-emerald-500 text-slate-900 text-xs font-bold transition"
            >
              List Your Factory Free
            </Link>
            <Link
              href="/partners"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
            >
              Join Prefab &amp; Porta Partners →
            </Link>
          </div>
        </div>

        {makers.length === 0 ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-white border border-slate-200 text-center space-y-4">
            <Building2 className="w-10 h-10 text-emerald-700 mx-auto" />
            <h2 className="text-xl font-bold text-slate-900">First Wave of Regional Cabin Yards Onboarding</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              Verified manufacturers publish live rate cards for 20ft/40ft shells, knock-down kits, and city delivery routes here. Meanwhile, explore all 18 blueprints or enroll your factory in the Partner Launchpack.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/vendor"
                prefetch={false}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
              >
                Register Your Cabin Yard
              </Link>
              <Link
                href="/partners"
                prefetch={false}
                className="px-5 py-2.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs"
              >
                Explore Partner Growth Plans
              </Link>
              <Link
                href="/floorplans"
                prefetch={false}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs border border-slate-300"
              >
                Browse 18 Floorplans
              </Link>
            </div>
          </div>
        ) : (
          <MakersDirectoryClient makers={makers} />
        )}

        {/* SSR Verification Criteria, Standard Portacabin Specs & Global Dispatch Hubs */}
        <section aria-labelledby="makers-std-heading" className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-6">
          <div className="space-y-1.5 max-w-3xl">
            <h2 id="makers-std-heading" className="text-lg sm:text-xl font-extrabold text-slate-900">
              Fabricator Verification &amp; Porta Cabin Build Standards
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Every regional manufacturer approved on MyPrefabRoom quotes directly against standardized steel frame, polyurethane foam (PUF) core insulation, and ISO 1161 lifting-corner specifications so buyers compare apples-to-apples delivered pricing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700 leading-relaxed">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900 text-sm">Structural Chassis &amp; Welds</h3>
              <p>
                Verified yards fabricate with minimum 2.0mm to 3.2mm RHS/SHS tubular columns, 16-gauge corrugated Corten or GI side skins, certified lifting lugs/corner castings, and moisture-resistant cement fiberboard subfloors.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900 text-sm">Thermal PUF &amp; MEP Readiness</h3>
              <p>
                Audited builds specify 50mm (moderate climates) or 75mm high-density 40±2 kg/m³ PUF sandwich panels, concealed PVC electrical conduits, MCB distribution boxes, and waterproof plumbing bulkheads for washroom pods.
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <h3 className="font-bold text-slate-900 text-sm">Turnkey Crane vs Flat-Pack Kits</h3>
              <p>
                Yards list separate ex-works cabin pricing alongside Hydra mobile-crane rigging rates and bolted knock-down flat-pack transport options for narrow urban lanes and rooftop terraces.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="text-xs font-bold text-slate-800">Explore Regional Portacabin Delivery &amp; Cost Hubs</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
              {GLOBAL_CITY_HUBS.slice(0, 12).map((hub) => (
                <Link
                  key={hub.slug}
                  href={`/prefab-rooms/${hub.slug}`}
                  prefetch={false}
                  className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 text-slate-800 hover:text-emerald-800 font-semibold truncate"
                >
                  {hub.city}, {hub.country}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs font-bold pt-1">
            <Link href="/marketplace" prefetch={false} className="text-emerald-800 hover:underline">
              Browse Readymade &amp; Used Cabins →
            </Link>
            <Link href="/calculators/prefab-cost" prefetch={false} className="text-cyan-800 hover:underline">
              Estimate Modular Cost Online →
            </Link>
            <Link href="/guides" prefetch={false} className="text-slate-700 hover:underline">
              Read Factory Comparison Guides →
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
