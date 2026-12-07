import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, BookOpen, ShieldCheck, Globe, Search } from "lucide-react";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { AdSenseSlot } from "@/components/seo/AdSenseSlot";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: { geo?: string; q?: string; intent?: string; page?: string };
}): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const hasQueryParams = Boolean(
    (searchParams?.geo && searchParams.geo.toUpperCase() !== "ALL") ||
      (searchParams?.intent && searchParams.intent.toUpperCase() !== "ALL") ||
      (searchParams?.q && searchParams.q.trim()) ||
      (searchParams?.page && Number(searchParams.page) > 1)
  );
  return {
    title: "Prefab Room Cost, Permits & Backyard Pod Guides",
    description:
      "In-depth, engineer-reviewed guides covering prefab ADUs, backyard office pods, UK garden rooms, rooftop portacabins, crane access, insulation & financing.",
    ...(hasQueryParams ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: "/guides",
      languages: buildHreflangLanguages("/guides", { detectedCountry, acceptLanguage }),
    },
    authors: [{ name: "Arjun Mehta" }],
    openGraph: {
      title: "Prefab Room Cost, Permits & Backyard Pod Guides | MyPrefabRoom",
      description:
        "In-depth, engineer-reviewed guides covering prefab ADUs, backyard office pods, UK garden rooms, rooftop portacabins, crane access, insulation & financing.",
      type: "website",
      url: "/guides",
      siteName: "MyPrefabRoom",
      images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: "MyPrefabRoom Prefab Room Guides" }],
    },
  };
}

export default async function GuidesIndexPage({
  searchParams,
}: {
  searchParams?: { geo?: string; q?: string; intent?: string; page?: string };
}) {
  const PAGE_SIZE = 24;
  const activeGeo = (searchParams?.geo || "ALL").toUpperCase();
  const activeIntent = (searchParams?.intent || "ALL").toUpperCase();
  const searchQuery = String(searchParams?.q || "").trim();
  const allGeoGuides = await listPublishedGuideSummaries(activeGeo);
  const guides = allGeoGuides.filter((g) => {
    if (activeIntent !== "ALL" && g.intent !== activeIntent) return false;
    if (searchQuery) {
      const needle = searchQuery.toLowerCase();
      const hay = `${g.title} ${g.keyword} ${g.tldrAnswer} ${g.metaDesc}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(guides.length / PAGE_SIZE));
  const parsedPage = Number(searchParams?.page || "1");
  const currentPage = Math.min(totalPages, Math.max(1, Number.isFinite(parsedPage) ? Math.floor(parsedPage) : 1));
  const pagedGuides = guides.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");

  const pageModified = guides[0]?.pushedLiveAt || new Date().toISOString().split("T")[0] + "T00:00:00Z";

  const collectionSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/guides#collection`,
        url: `${siteUrl}/guides`,
        name: "MyPrefabRoom Engineering & Cost Guide Library",
        description: "Engineer-reviewed modular room buyer guides, zoning permits, crane logistics, and turnkey cost calculators.",
        dateCreated: "2024-01-15",
        dateModified: pageModified,
        datePublished: "2024-01-15",
        primaryImageOfPage: { "@id": `${siteUrl}/guides#primaryimage` },
        author: {
          "@type": "Person",
          "@id": `${siteUrl}#author-arjun-mehta`,
          name: "Arjun Mehta",
          jobTitle: "Modular Construction Specialist",
        },
        reviewedBy: {
          "@type": "Person",
          "@id": `${siteUrl}#reviewer-dr-priya-nair`,
          name: "Dr. Priya Nair",
          jobTitle: "Licensed Structural & Modular Building Reviewer (PE)",
        },
        publisher: { "@id": `${siteUrl}#organization` },
        inLanguage: "en",
        mainEntity: { "@id": `${siteUrl}/guides#itemlist` },
      },
      {
        "@type": "ImageObject",
        "@id": `${siteUrl}/guides#primaryimage`,
        url: `${siteUrl}/og-prefab-studio.png`,
        width: 1200,
        height: 630,
        caption: "MyPrefabRoom Engineering & Cost Guide Library",
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/guides#itemlist`,
        name: "Prefabricated Room Engineering & Cost Guides",
        itemListOrder: "https://schema.org/ItemListOrderDescending",
        numberOfItems: guides.length,
        itemListElement: pagedGuides.map((g, idx) => ({
          "@type": "ListItem",
          position: (currentPage - 1) * PAGE_SIZE + idx + 1,
          url: `${siteUrl}/guides/${g.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Guides", item: `${siteUrl}/guides` },
        ],
      },
    ],
  };

  const geos = [
    { id: "ALL", label: "All Regions" },
    { id: "GLOBAL", label: "Global" },
    { id: "US", label: "USA & Canada" },
    { id: "UK", label: "UK & Europe" },
    { id: "AU", label: "Australia & NZ" },
    { id: "IN", label: "India" },
  ];

  const intents = [
    { id: "ALL", label: "All Topics" },
    { id: "COST", label: "Pricing & BOM" },
    { id: "PERMIT", label: "Permits" },
    { id: "FINANCE", label: "Financing" },
    { id: "GUIDE", label: "Engineering" },
    { id: "COMPARISON", label: "Comparisons" },
  ];

  const buildFilterHref = (nextGeo: string, nextIntent: string, qVal = searchQuery, pageNum = 1) => {
    const sp = new URLSearchParams();
    if (nextGeo !== "ALL") sp.set("geo", nextGeo);
    if (nextIntent !== "ALL") sp.set("intent", nextIntent);
    if (qVal) sp.set("q", qVal);
    if (pageNum > 1) sp.set("page", String(pageNum));
    const qs = sp.toString();
    return qs ? `/guides?${qs}` : "/guides";
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionSchema) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-3 max-w-3xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Engineer-Reviewed Cost &amp; Planning Guides</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Modular Room Cost, Permit &amp; Buyer Guides
          </h1>
          <p className="text-sm sm:text-base text-slate-700">
            Independent buyer guides grounded in real manufacturer pricing, structural load limits, delivery access, and local permit rules.
          </p>
        </div>

        {/* Search + Regional + Intent Filter Controls (wires up SearchAction /guides?q=...) */}
        <div className="space-y-3 p-4 rounded-2xl bg-white border border-slate-200">
          <form
            action="/guides"
            method="get"
            toolname="search_prefab_guides_form"
            tooldescription="Search and filter MyPrefabRoom buyer guides by topic, cost, PUF insulation, crane rules, or ADU permits."
            toolautosubmit=""
            className="flex flex-wrap gap-2"
          >
            {activeGeo !== "ALL" && <input type="hidden" name="geo" value={activeGeo} />}
            {activeIntent !== "ALL" && <input type="hidden" name="intent" value={activeIntent} />}
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                name="q"
                defaultValue={searchQuery}
                placeholder="Search cost, terrace crane, PUF insulation, permit, ADU..."
                aria-label="Search prefab guides"
                toolparamdescription="Topic, keyword, or location to filter prefab room buyer guides."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
            >
              Search Guides
            </button>
            {searchQuery && (
              <Link title="Clear search filter"
                href={buildFilterHref(activeGeo, activeIntent, "")}
                className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center"
              >
                Clear
              </Link>
            )}
          </form>

          <div className="flex flex-wrap gap-2">
            {geos.map((g) => (
              <Link title={`Browse ${g.label} guides`}
                key={g.id}
                href={g.id === "ALL" ? "/guides" : `/guides/region/${g.id.toLowerCase()}`}
                prefetch={false}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  activeGeo === g.id
                    ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900"
                }`}
              >
                {g.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {intents.map((it) => (
              <Link title={`Filter guides by ${it.label}`}
                key={it.id}
                href={buildFilterHref(activeGeo, it.id)}
                rel="nofollow"
                prefetch={false}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition ${
                  activeIntent === it.id
                    ? "bg-cyan-50 border-cyan-400 text-cyan-800"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900"
                }`}
              >
                {it.label}
              </Link>
            ))}
          </div>
        </div>

        <AdSenseSlot label="Sponsored Guides Banner" />

        {guides.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-emerald-800 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">Guides Library Preparing</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              First batch of 5,000+ word engineer-reviewed guides is currently going through verification. Meanwhile, design your room in 3D for instant manufacturer quotes.
            </p>
            <Link title="Launch 3D Prefab Designer"
              href="/"
              className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
            >
              <span>Launch 3D Prefab Designer</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing{" "}
                <strong className="text-slate-800">
                  {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, guides.length)}
                </strong>{" "}
                of <strong className="text-emerald-800">{guides.length.toLocaleString()}</strong> verified guide(s)
              </span>
              {totalPages > 1 && (
                <span>
                  Page <strong className="text-slate-800">{currentPage}</strong> of {totalPages}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {pagedGuides.map((g, idx) => (
                <Link title={g.title}
                  key={g.slug}
                  href={`/guides/${g.slug}`}
                  prefetch={false}
                  className={`${idx >= 4 ? "lazy-card-item " : ""}group p-6 rounded-3xl bg-white border border-slate-200 hover:border-emerald-500/50 transition flex flex-col justify-between space-y-4`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-800 inline-flex items-center space-x-1">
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
                    <span className="text-emerald-800 font-bold inline-flex items-center space-x-1 group-hover:translate-x-1 transition">
                      <span>Read Guide</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>

            {totalPages > 1 && (
              <nav aria-label="Guides archive pagination" className="flex flex-wrap items-center justify-center gap-1.5 pt-4">
                {currentPage > 1 && (
                  <Link
                    title="Previous Guides Page"
                    href={buildFilterHref(activeGeo, activeIntent, searchQuery, currentPage - 1)}
                    prefetch={false}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-500/50 text-xs font-bold text-slate-900"
                  >
                    Previous
                  </Link>
                )}
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <Link
                    key={pageNum}
                    title={`Guides Page ${pageNum}`}
                    href={buildFilterHref(activeGeo, activeIntent, searchQuery, pageNum)}
                    prefetch={false}
                    aria-current={pageNum === currentPage ? "page" : undefined}
                    className={`min-w-[32px] px-2.5 py-1.5 rounded-lg text-center font-mono text-xs font-semibold border transition ${
                      pageNum === currentPage
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-white border-slate-200 text-slate-700 hover:border-emerald-500/50 hover:text-emerald-800"
                    }`}
                  >
                    {pageNum}
                  </Link>
                ))}
                {currentPage < totalPages && (
                  <Link
                    title="Next Guides Page"
                    href={buildFilterHref(activeGeo, activeIntent, searchQuery, currentPage + 1)}
                    prefetch={false}
                    className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                  >
                    Next Page
                  </Link>
                )}
              </nav>
            )}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
