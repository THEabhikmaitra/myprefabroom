import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { CraneDeliveryCalculatorClient } from "@/components/calculators/CraneDeliveryCalculatorClient";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab Crane Tonnage & Flat-Pack Route Calculator",
    description:
      "Determine 20ft vs 40ft container delivery access, gate width requirements, overhead power line risk, required crane tonnage (14T–50T), or Knock-Down savings.",
    alternates: {
      canonical: "/calculators/crane-delivery",
      languages: buildHreflangLanguages("/calculators/crane-delivery", { detectedCountry, acceptLanguage }),
    },
  };
}

export default function CraneDeliveryCalculatorPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/calculators/crane-delivery`;

  const faqs = [
    {
      q: "What minimum street width does a 20ft or 40ft portacabin trailer need?",
      a: "A rigid 20ft container truck typically needs a minimum 14 ft clear straight road width and 11+ ft gate opening. A 40ft High-Cube semi-trailer requires ~50 ft corner turning radius. Under 12 ft lanes require Knock-Down flat-pack delivery.",
    },
    {
      q: "What crane tonnage is needed to lift a prefab room onto a rooftop terrace?",
      a: "Lifting a 2,200 kg 20ft welded cabin up to a 3rd–4th floor terrace requires a 25–30 Ton telescopic hydraulic crane with outrigger cribbing pads, whereas a 40ft unit requires 45–50 Ton capacity depending on boom radius.",
    },
    {
      q: "Can a knock-down flat-pack cabin be carried up residential stairs?",
      a: "Yes. Knock-down PUF sandwich wall panels weigh roughly 55% less overall and break down into 1.2m × 2.5m panels and bolt-together C-channel frames that fit through lifts or staircases with zero crane cost.",
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        "@id": `${pageUrl}#app`,
        name: "MyPrefabRoom Crane Rigging & Flat-Pack Access Checker",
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
          { "@type": "ListItem", position: 3, name: "Crane & Delivery Checker", item: pageUrl },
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
            Crane Rigging &amp; Flat-Pack Access Calculator
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            Avoid delivery-day truck turnarounds: check gate width, electric wire clearances, hydracrane vs telescopic crane requirements, and flat-pack knock-down cost deltas before booking fabrication.
          </p>
        </div>

        <CraneDeliveryCalculatorClient />

        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Site Rigging &amp; Freight FAQs</h2>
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
