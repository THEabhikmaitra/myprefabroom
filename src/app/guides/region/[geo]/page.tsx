import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, ArrowRight, Globe, ShieldCheck } from "lucide-react";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

const REGION_META: Record<string, { code: string; label: string; desc: string }> = {
  global: {
    code: "GLOBAL",
    label: "Global & Multi-Region Prefab Guides",
    desc: "Cross-market modular portacabin structural standards, container engineering, flat-pack export specs, and ROI benchmarks.",
  },
  in: {
    code: "IN",
    label: "India Portacabin, Rooftop & Cost Guides",
    desc: "Indian city portacabin prices, municipal rooftop NOC rules, summer 75mm PUF insulation, GST rates, and flat-pack crane guides.",
  },
  us: {
    code: "US",
    label: "USA & Canada ADU, Backyard Pod & Zoning Guides",
    desc: "US/Canada prefab backyard studios, IBC/IRC structural permits, snow/wind loads, off-grid solar electricals, and contractor financing.",
  },
  uk: {
    code: "UK",
    label: "UK & Europe Garden Room & Permitted Development Guides",
    desc: "UK Class E permitted development height limits, Part P electrics, insulated composite panel U-values, and planning guides.",
  },
  au: {
    code: "AU",
    label: "Australia & NZ Granny Flat, NCC & Cyclone-Rated Pod Guides",
    desc: "Australian NCC Class 1a standards, BAL bushfire ratings, cyclonic steel engineering, and backyard pod turnkey prices.",
  },
};

export async function generateMetadata({
  params,
}: {
  params: { geo: string };
}): Promise<Metadata> {
  const key = String(params.geo || "").toLowerCase();
  const meta = REGION_META[key];
  if (!meta) return { title: "Region Guides Not Found" };

  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const urlPath = `/guides/region/${key}`;
  return {
    title: `${meta.label} | MyPrefabRoom`,
    description: meta.desc,
    alternates: {
      canonical: urlPath,
      languages: buildHreflangLanguages(urlPath, { detectedCountry, acceptLanguage }),
    },
  };
}

export default async function GuidesRegionHubPage({
  params,
}: {
  params: { geo: string };
}) {
  const key = String(params.geo || "").toLowerCase();
  const meta = REGION_META[key];
  if (!meta) notFound();

  const guides = await listPublishedGuideSummaries(meta.code);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/guides/region/${key}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        url: pageUrl,
        name: meta.label,
        description: meta.desc,
        publisher: { "@id": `${siteUrl}#organization` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${siteUrl}/guides` },
          { "@type": "ListItem", position: 3, name: meta.code, item: pageUrl },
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
        <div className="space-y-3 max-w-3xl">
          <Link
            href="/guides"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-800 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Engineering &amp; Cost Guides</span>
          </Link>
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{meta.code} Verified Guide Hub ({guides.length})</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            {meta.label}
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">{meta.desc}</p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(REGION_META).map(([rKey, rVal]) => (
            <Link
              key={rKey}
              href={`/guides/region/${rKey}`}
              prefetch={false}
              className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                rKey === key
                  ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                  : "bg-white border-slate-200 text-slate-700 hover:border-emerald-300"
              }`}
            >
              {rVal.code} Guides
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {guides.map((g) => (
            <Link
              key={g.slug}
              href={`/guides/${g.slug}`}
              prefetch={false}
              className="group p-6 rounded-3xl bg-white border border-slate-200 hover:border-emerald-500/50 transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-800 inline-flex items-center gap-1">
                    <Globe className="w-3 h-3" />
                    <span>{g.targetGeo} • {g.intent}</span>
                  </span>
                  <span className="font-mono text-emerald-800">
                    {g.wordCount.toLocaleString()} words • {g.readingMinutes}m read
                  </span>
                </div>
                <h2 className="text-lg font-bold text-slate-900 group-hover:text-emerald-800 transition">
                  {g.title}
                </h2>
                <p className="text-xs sm:text-sm text-slate-700 line-clamp-3 leading-relaxed">
                  {g.tldrAnswer}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-600">
                  Reviewed by <strong className="text-slate-800">{g.reviewerName || g.authorName}</strong>
                </span>
                <span className="text-emerald-800 font-bold inline-flex items-center gap-1">
                  <span>Read Guide</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
