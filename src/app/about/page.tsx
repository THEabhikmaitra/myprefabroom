import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

import { getAuthorUrl } from "@/lib/seoEngine/authorsCatalog";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com";
const PAGE_URL = `${SITE_URL}/about`;
const DATE_CREATED = "2024-01-15";
const DATE_MODIFIED = "2026-12-05";

export const metadata: Metadata = {
  title: "About MyPrefabRoom & Editorial Standards",
  description: "How MyPrefabRoom builds 3D cost estimates, delivery & crane guidance, insulation comparisons, and engineer-reviewed buyer guides.",
  alternates: { canonical: "/about", languages: buildHreflangLanguages("/about") },
  authors: [{ name: "Arjun Mehta", url: PAGE_URL }],
  openGraph: {
    title: "About & E-E-A-T Verification Methodology | MyPrefabRoom",
    description: "How MyPrefabRoom grounds 3D cost estimates, crane logistics, insulation physics, and human engineer reviews.",
    type: "article",
    url: "/about",
    publishedTime: DATE_CREATED,
    modifiedTime: DATE_MODIFIED,
    authors: [`${SITE_URL}/about`],
    siteName: "MyPrefabRoom",
    images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: "About MyPrefabRoom" }],
  },
};

const aboutSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "AboutPage",
      "@id": `${SITE_URL}/about#page`,
      url: PAGE_URL,
      name: "About MyPrefabRoom & E-E-A-T Verification Methodology",
      description: "How MyPrefabRoom grounds 3D cost estimates, crane logistics, insulation physics, and human engineer reviews.",
      dateCreated: DATE_CREATED,
      dateModified: DATE_MODIFIED,
      datePublished: DATE_CREATED,
      primaryImageOfPage: { "@id": `${SITE_URL}/about#primaryimage` },
      author: {
        "@type": "Person",
        "@id": `${SITE_URL}#author-arjun-mehta`,
        name: "Arjun Mehta",
        jobTitle: "Modular Construction Specialist & 3D Design Lead",
        url: getAuthorUrl("Arjun Mehta", SITE_URL),
      },
      reviewedBy: {
        "@type": "Person",
        "@id": `${SITE_URL}#reviewer-dr-priya-nair`,
        name: "Dr. Priya Nair",
        jobTitle: "Licensed Structural & Modular Building Reviewer (PE)",
        url: getAuthorUrl("Dr. Priya Nair", SITE_URL),
      },
      publisher: { "@id": `${SITE_URL}#organization` },
      inLanguage: "en",
      breadcrumb: { "@id": `${SITE_URL}/about#breadcrumb` },
      mentions: [
        { "@id": `${SITE_URL}#author-arjun-mehta` },
        { "@id": `${SITE_URL}#reviewer-dr-priya-nair` },
      ],
    },
    {
      "@type": "ImageObject",
      "@id": `${SITE_URL}/about#primaryimage`,
      url: `${SITE_URL}/og-prefab-studio.png`,
      width: 1200,
      height: 630,
      caption: "About MyPrefabRoom & E-E-A-T Verification Methodology",
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${SITE_URL}/about#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "About", item: PAGE_URL },
      ],
    },
  ],
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(aboutSchema) }}
      />
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-extrabold text-slate-900">About MyPrefabRoom</h1>
        <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-600">
          <span>Author: <strong className="text-slate-800">Arjun Mehta</strong></span>
          <span>·</span>
          <span>Reviewed by: <strong className="text-emerald-800">Dr. Priya Nair, PE</strong></span>
          <span>·</span>
          <time dateTime={DATE_MODIFIED}>Updated {DATE_MODIFIED}</time>
        </div>
        <p className="text-sm leading-7 text-slate-700">
          MyPrefabRoom helps homeowners, remote professionals, and small business owners plan prefabricated studios, ADUs, garden rooms, and rooftop cabins interactively in 3D before speaking with manufacturers.
        </p>
        <section id="editorial-methodology" className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
          <h2 className="text-base font-bold text-slate-900">How Content, Pricing &amp; AI Verification Work</h2>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            MyPrefabRoom guides combine structured cost rate-cards from our database, regional crane/freight engineering formulas, and public building code citations (IS 800, IRC Appendix AQ, UK Class E, ABCB NCC). Where AI drafting assistance is used to format regional comparisons or buyer checklists, every benchmark is anchored to underlying catalog tables, inspected for unit/geo accuracy, and clearly labeled.
          </p>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            AI-generated or AI-composite visuals uploaded through studio tooling are tagged with IPTC <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">TrainedAlgorithmicMedia</code> metadata, and benchmark market tiers are separated from individually verified factory profiles. Always consult licensed local civil engineers and municipal authorities prior to site execution.
          </p>
          <div className="pt-1 flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/authors" className="text-emerald-800 hover:underline">
              Meet Our Authors &amp; Engineering Desk →
            </Link>
          </div>
        </section>
        <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Our Editorial &amp; Engineering Team</h2>
          <div className="space-y-3">
            <div className="flex items-start space-x-3">
              <img
                src="/authors/arjun-mehta.svg"
                alt="Arjun Mehta"
                title="Arjun Mehta — Lead Modular Architect"
                loading="lazy"
                width={40}
                height={40}
                className="w-10 h-10 rounded-full border border-emerald-300 object-cover shrink-0"
              />
              <div>
                <Link href="/authors/arjun-mehta" className="font-semibold text-slate-900 hover:text-emerald-800 hover:underline text-sm">
                  Arjun Mehta
                </Link>
                <div className="text-[11px] text-slate-600">Modular Construction Specialist &amp; 3D Design Lead • Content Author</div>
                <div className="text-[11px] text-slate-600 mt-0.5">8 years designing prefab ADUs, rooftop portacabins, and steel-frame backyard studios across India, UK &amp; UAE markets.</div>
              </div>
            </div>
            <div className="flex items-start space-x-3">
              <img
                src="/authors/priya-nair.svg"
                alt="Dr. Priya Nair, PE"
                title="Dr. Priya Nair, PE — Structural & Thermal Engineering"
                loading="lazy"
                width={40}
                height={40}
                className="w-10 h-10 rounded-full border border-cyan-300 object-cover shrink-0"
              />
              <div>
                <Link href="/authors/priya-nair" className="font-semibold text-slate-900 hover:text-emerald-800 hover:underline text-sm">
                  Dr. Priya Nair, PE
                </Link>
                <div className="text-[11px] text-slate-600">Licensed Structural &amp; Modular Building Advisor • Technical Methodology</div>
                <div className="text-[11px] text-slate-600 mt-0.5">Structural engineering consultant with 14 years of review practice across IS 800, Eurocode 3, and AISC prefabricated steel systems.</div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
