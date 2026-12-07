import React from "react";
import Link from "next/link";
import { Globe, ShieldCheck, Users, ArrowRight } from "lucide-react";
import type { SeoProfileRoleType } from "@/lib/seoEngine/countryDeskGenerator";
import type { DirectoryArchiveProfileItem } from "@/lib/seoEngine/authorProfileStore";
import { AuthorReviewerDirectoryClient } from "./AuthorReviewerDirectoryClient";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const AuthorReviewerArchivePageView: React.FC<{
  mode: SeoProfileRoleType;
  items: DirectoryArchiveProfileItem[];
  siteUrl: string;
}> = ({ mode, items, siteUrl }) => {
  const isReviewer = mode === "REVIEWER";
  const basePath = isReviewer ? "/reviewers" : "/authors";
  const pageUrl = `${siteUrl}${basePath}`;
  const otherPath = isReviewer ? "/authors" : "/reviewers";

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        url: pageUrl,
        name: isReviewer
          ? "Country Structural & Technical Reviewers Archive"
          : "Global Country Modular & Porta Cabin Authors Archive",
        description: isReviewer
          ? "Country-specific engineering & building-code reviewers verifying wind, thermal envelope, foundation pier, and YMYL safety standards across 250+ markets."
          : "Country-specific modular construction writers & cost analysts covering regional porta cabin pricing, freight, crane delivery, and permits across 250+ markets.",
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((p, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: `${p.name} (${p.countryName})`,
            url: `${siteUrl}${basePath}/${p.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          {
            "@type": "ListItem",
            position: 2,
            name: isReviewer ? "Technical Reviewers" : "Authors",
            item: pageUrl,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionJsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link href="/about" className="font-semibold text-emerald-800 hover:underline">
                ← Editorial &amp; Engineering Standards
              </Link>
              <span className="text-slate-300">|</span>
              <Link
                href={otherPath}
                className="font-bold text-cyan-800 hover:underline inline-flex items-center gap-1"
              >
                <span>
                  {isReviewer
                    ? "Switch to Country Authors Directory →"
                    : "Switch to Technical Reviewers Directory →"}
                </span>
              </Link>
            </div>

            <div className="flex items-center gap-2">
              {isReviewer ? (
                <ShieldCheck className="w-7 h-7 text-cyan-700 shrink-0" />
              ) : (
                <Users className="w-7 h-7 text-emerald-700 shrink-0" />
              )}
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {isReviewer
                  ? `Technical & Building-Code Reviewers (${items.length} Markets)`
                  : `Country Authors & Cost Research Desk (${items.length} Markets)`}
              </h1>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {isReviewer
                ? "Every regional market on MyPrefabRoom pairs dedicated building-code reviewers checking local wind uplift, snow loads, foundation piers, thermal R-values, and electrical safety compliance for porta cabins and prefab containers."
                : "Every market on MyPrefabRoom attributes a country-specialized contributor tracking local portacabin fabrication rates, currency pricing, container crane reach vs flat-pack transport, and regional zoning rules."}
            </p>
          </div>

          <Link
            href={otherPath}
            className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm"
          >
            {isReviewer ? <Users className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            <span>{isReviewer ? "Authors Archive" : "Reviewers Archive"}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Interactive Client Filterable Archive */}
        <AuthorReviewerDirectoryClient mode={mode} items={items} />

        {/* Server-Rendered All-Country Crawl Index for Search Engines */}
        <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-700">
            <Globe className="w-4 h-4 text-emerald-700" />
            <span>Complete {items.length}-Country {isReviewer ? "Reviewers" : "Authors"} Directory Index</span>
          </div>
          <nav aria-label={`All ${items.length} Country Profiles`} className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-1.5 text-[11px]">
            {items.map((p) => (
              <Link
                key={`idx-${p.countryCode}-${p.slug}`}
                href={`${basePath}/${p.slug}`}
                prefetch={false}
                className="px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 transition truncate"
              >
                <span className="font-mono font-bold text-emerald-800 mr-1">{p.countryCode}</span>
                <span className="font-semibold">{p.name}</span>
              </Link>
            ))}
          </nav>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};
