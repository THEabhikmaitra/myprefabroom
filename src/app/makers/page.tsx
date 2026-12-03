import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, Building2, CheckCircle2, MapPin, ShieldCheck, Star } from "lucide-react";
import { listPublicMakers } from "@/lib/vendors/publicMakerReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {makers.map((m) => (
              <article
                key={m.id}
                className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-4 hover:border-emerald-400 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{m.isPartnerFeatured ? "Featured Partner Yard" : "Approved Manufacturer"}</span>
                      </div>
                      <h2 className="text-lg font-extrabold text-slate-900 mt-1">
                        <Link href={`/makers/${encodeURIComponent(m.slug)}`} prefetch={false} className="hover:text-emerald-700">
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
                      <div className="text-[11px] text-slate-500">20ft Base Shell</div>
                      <div className="font-mono font-bold text-emerald-800">
                        {m.cabin20RateInr ? (
                          <ConvertedPrice amount={m.cabin20RateInr} fromCurrency={m.currency} />
                        ) : (
                          "On Quote"
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-500">Production Lead / Warranty</div>
                      <div className="font-mono font-semibold text-slate-800">
                        {m.leadDays}d • {m.warrantyYears}yr
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {m.knockDownSupported && (
                      <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-900 font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Flat-Pack KD
                      </span>
                    )}
                    {m.sellsRefurbished && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-900 font-semibold">
                        Refurbished Stock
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
                    <span>Factory Profile</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    href={`/?vendor=${encodeURIComponent(m.id)}`}
                    prefetch={false}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                  >
                    Configure in 3D
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
