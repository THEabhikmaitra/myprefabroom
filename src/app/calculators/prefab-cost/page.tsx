import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { PrefabCostCalculatorClient } from "@/components/calculators/PrefabCostCalculatorClient";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab Room & Portacabin Cost Calculator (2026 BOM)",
    description:
      "Calculate exact turnkey cost for 20ft & 40ft portacabins, modular offices, rooftop studios, washrooms, PUF insulation, and crane transport.",
    alternates: {
      canonical: "/calculators/prefab-cost",
      languages: buildHreflangLanguages("/calculators/prefab-cost", { detectedCountry, acceptLanguage }),
    },
  };
}

export default function PrefabCostCalculatorPage({
  searchParams,
}: {
  searchParams?: { preset?: string };
}) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/calculators/prefab-cost`;

  const faqs = [
    {
      q: "What is included in a turnkey portacabin or prefab room estimate?",
      a: "A complete turnkey estimate covers the galvanized structural frame, wall/roof insulation panels (50mm–75mm PUF or Rockwool), glazed doors & windows, internal LED/AC wiring, washroom plumbing pods, transport freight, crane rigging or knock-down assembly, foundation steel skids, and applicable regional GST/VAT.",
    },
    {
      q: "How much cheaper is a refurbished container vs brand new build?",
      a: "ISO 2nd-hand refurbished portacabins typically reduce base shell fabrication cost by ~35%–40% after rust conversion, epoxy primer, re-wiring, and acoustic lining, while raw wind-and-watertight (WWT) used shells discount ~55% before fit-out.",
    },
    {
      q: "When does Knock-Down flat-pack save money over ready-built cabins?",
      a: "When the destination is >250 km from the factory OR lacks 14ft crane access/clear overhead wires, flat-pack panels pack up to 3–4 units per truck and bolt together on-site without a 20T–30T mobile crane.",
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${pageUrl}#app`,
        name: "MyPrefabRoom Turnkey Cost & BOM Calculator",
        url: pageUrl,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Calculators", item: `${siteUrl}/calculators` },
          { "@type": "ListItem", position: 3, name: "Cost Calculator", item: pageUrl },
        ],
      },
    ],
  };

  const benchmarkRows = ROOM_PRESETS.slice(0, 6).map((p) => ({
    code: p.id,
    title: p.title,
    sizeLabel: p.sizeLabel,
    sector: p.specs?.sector || "Modular",
    bom: computePrefabBom({ cabins: p.cabins, equipment: p.equipment }),
  }));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
        <div className="space-y-2 max-w-3xl">
          <Link
            href="/calculators"
            prefetch={false}
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-800 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Prefab Calculators</span>
          </Link>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Prefab Room &amp; Portacabin Cost Calculator
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            Configure dimensions, PUF heat shielding, split AC, solar PV, washroom pods, and freight distance to benchmark realistic factory-to-site turnkey pricing in your local currency.
          </p>
        </div>

        <PrefabCostCalculatorClient initialPresetCode={searchParams?.preset} />

        <section className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
          <h2 id="bench-tbl" className="text-lg font-bold text-slate-900">
            Standard Turnkey Prefab Cost Benchmarks (2026)
          </h2>
          <div tabIndex={0} role="region" aria-labelledby="bench-tbl" className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th scope="col" className="py-3 px-2">Blueprint Model</th>
                  <th scope="col" className="py-3 px-2">Footprint</th>
                  <th scope="col" className="py-3 px-2">Sector</th>
                  <th scope="col" className="py-3 px-2 text-right">Factory + MEP</th>
                  <th scope="col" className="py-3 px-2 text-right">Est. Turnkey Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {benchmarkRows.map((row) => (
                  <tr key={row.code} className="hover:bg-slate-50">
                    <td className="py-3 px-2 font-bold text-cyan-900">
                      <Link href={`/floorplans/${encodeURIComponent(row.code)}`} prefetch={false} className="hover:underline">
                        {row.title}
                      </Link>
                    </td>
                    <td className="py-3 px-2 font-mono">{row.sizeLabel}</td>
                    <td className="py-3 px-2 text-slate-600">{row.sector}</td>
                    <td className="py-3 px-2 text-right font-mono">
                      <ConvertedPrice amount={row.bom.subtotal} />
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-emerald-800">
                      <ConvertedPrice amount={row.bom.totalCost} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Cost Estimation FAQs</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {faqs.map((f, i) => (
              <div key={i} className="p-5 rounded-2xl bg-white border border-slate-200 space-y-2">
                <h3 className="font-bold text-sm text-slate-900">{f.q}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
