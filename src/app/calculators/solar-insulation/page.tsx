import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { SolarInsulationCalculatorClient } from "@/components/calculators/SolarInsulationCalculatorClient";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab Solar kW, AC Tonnage & PUF R-Value Calculator",
    description:
      "Size off-grid solar arrays, LiFePO4 battery storage, inverter AC tonnage, and compare 50mm/75mm PUF vs Rockwool insulation for modular cabins.",
    alternates: {
      canonical: "/calculators/solar-insulation",
      languages: buildHreflangLanguages("/calculators/solar-insulation", { detectedCountry, acceptLanguage }),
    },
  };
}

export default function SolarInsulationCalculatorPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/calculators/solar-insulation`;

  const faqs = [
    {
      q: "Why does PUF vs Rockwool vs Canopy roof reduce AC sizing in steel cabins?",
      a: "Bare or thinly lined steel roofs radiate intense solar heat gain above 42°C ambient. Upgrading from 50mm EPS to 75mm high-density PUF with an air-gapped fly-roof canopy raises wall/roof insulation above R-20 and trims cooling load by 15%–30%.",
    },
    {
      q: "Can a 20x8 ft portacabin roof fit enough solar panels to run an inverter AC?",
      a: "Yes. A 20ft container roof provides roughly 160 sq ft (14.8 m²), fitting 5 to 6 high-efficiency 540W monocrystalline panels (~2.7–3.2 kW) which handle daytime 1.0–1.5 Ton DC-inverter AC loads alongside workstation electronics.",
    },
    {
      q: "When is Rockwool preferred over PUF panels?",
      a: "Choose 75mm Rockwool core when municipal fire codes require Euroclass A1 non-combustible walls (factories, hospital clinics, multi-story G+1 stacks) or high acoustic attenuation (38+ dB class/studio partitions).",
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${pageUrl}#app`,
        name: "MyPrefabRoom Solar & Thermal Insulation Sizing Calculator",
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
          { "@type": "ListItem", position: 3, name: "Solar & Insulation", item: pageUrl },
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
            Off-Grid Solar, AC BTU &amp; PUF R-Value Calculator
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            Right-size solar rooftop capacity, LiFePO4 battery autonomy, split AC tonnage, and sandwich panel insulation thickness for year-round comfort inside steel &amp; modular cabins.
          </p>
        </div>

        <SolarInsulationCalculatorClient />

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Solar &amp; Envelope Insulation FAQs</h2>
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
