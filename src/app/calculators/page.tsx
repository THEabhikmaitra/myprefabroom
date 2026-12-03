import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, Box, Calculator, Sun, Truck } from "lucide-react";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab & Portacabin Engineering Calculators",
    description:
      "Free engineering calculators exclusively for prefab rooms and portacabins: turnkey cost estimator, crane & flat-pack access checker, and solar + PUF thermal sizing.",
    alternates: {
      canonical: "/calculators",
      languages: buildHreflangLanguages("/calculators", { detectedCountry, acceptLanguage }),
    },
  };
}

export default function CalculatorsHubPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/calculators#collection`,
        url: `${siteUrl}/calculators`,
        name: "MyPrefabRoom Engineering Calculators",
        description:
          "Standalone cost, crane rigging, flat-pack access, and solar thermal R-value calculators built specifically for prefabricated cabins.",
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Calculators", item: `${siteUrl}/calculators` },
        ],
      },
    ],
  };

  const tools = [
    {
      href: "/calculators/prefab-cost",
      title: "Prefab & Portacabin Turnkey Cost Calculator",
      desc: "Estimate 20ft/40ft container shell, G+1 duplex, washroom, AC, solar, PUF canopy, crane freight, and local tax across 150+ currencies.",
      icon: Calculator,
      badge: "BOM + Local Currency",
      color: "emerald",
    },
    {
      href: "/calculators/crane-delivery",
      title: "Crane Tonnage & Flat-Pack Route Checker",
      desc: "Check approach road width, gate openings, overhead electric cables, crane capacity (14T–50T), and flat-pack knock-down cost savings.",
      icon: Truck,
      badge: "Rigging & Freight",
      color: "cyan",
    },
    {
      href: "/calculators/solar-insulation",
      title: "Off-Grid Solar, AC BTU & PUF R-Value Calculator",
      desc: "Size rooftop solar panels (kW), LiFePO4 battery bank (kWh), split AC tonnage, and 50mm/75mm PUF vs Rockwool insulation for extreme summers or winters.",
      icon: Sun,
      badge: "Solar & Thermal MEP",
      color: "amber",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="space-y-3 max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
            <Calculator className="w-3.5 h-3.5" />
            <span>100% Prefab &amp; Portacabin Planning Suite</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Prefab Room Cost, Crane &amp; Solar Calculators
          </h1>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            Run instant engineering feasibility checks for site offices, rooftop studios, classrooms, and container villas — then jump straight into 3D or compare verified makers.
          </p>
        </div>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {tools.map((t) => {
            const Icon = t.icon;
            return (
              <article
                key={t.href}
                className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-5 hover:border-emerald-400 transition"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700">
                      {t.badge}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900 leading-snug">{t.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{t.desc}</p>
                </div>

                <Link
                  href={t.href}
                  prefetch={false}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <span>Open Calculator</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </article>
            );
          })}
        </section>

        <section className="p-6 sm:p-8 rounded-3xl bg-gradient-to-r from-emerald-50 to-cyan-50 border border-emerald-200 text-slate-900 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl font-bold text-slate-900">Ready to Visualize Walls, Glazing &amp; Roof Loads in 3D?</h2>
            <p className="text-xs text-slate-700 leading-relaxed">
              Every calculator shares live manufacturing pricing and site-logistics constraints with our browser 3D studio and verified factory network.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/floorplans"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs inline-flex items-center gap-1.5"
            >
              <span>Browse 18 Blueprints</span>
            </Link>
            <Link
              href="/"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs inline-flex items-center gap-1.5"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Open 3D Configurator</span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
