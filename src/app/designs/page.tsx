import React from "react";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Box, Sparkles, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { DesignLiveCounters, DesignShareActions } from "@/components/ui/DesignShareActions";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";
import { resolveValidPreviewImage } from "@/lib/previewImageResolver";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams?: { sort?: string };
}): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const hasSort = Boolean(searchParams?.sort && searchParams.sort !== "popular");
  return {
    title: "Public 3D Prefab Room Designs & Floorplans",
    description:
      "Browse community and architect-designed 3D modular prefab rooms, inspect itemized BOM specs, and remix any layout in one click.",
    ...(hasSort ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: "/designs",
      languages: buildHreflangLanguages("/designs", { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: "Public 3D Prefab Room Designs Gallery | MyPrefabRoom",
      description:
        "Browse 3D modular cabins, backyard offices, and rooftop rooms with itemized BOM pricing and 1-click remix.",
      type: "website",
      url: "/designs",
      siteName: "MyPrefabRoom",
      images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: "MyPrefabRoom 3D Designs" }],
    },
  };
}

export default async function PublicDesignsGalleryPage({
  searchParams,
}: {
  searchParams?: { sort?: string };
}) {
  const sort = String(searchParams?.sort || "popular").toLowerCase();
  const orderBy =
    sort === "newest"
      ? [{ updatedAt: "desc" as const }]
      : sort === "remixed"
      ? [{ remixCount: "desc" as const }, { viewCount: "desc" as const }]
      : [{ viewCount: "desc" as const }, { updatedAt: "desc" as const }];

  const [designs, presets] = await Promise.all([
    prisma.design
      .findMany({
        where: { isPublic: true },
        orderBy,
        take: 36,
        include: {
          user: { select: { name: true } },
          versions: {
            take: 1,
            orderBy: { versionNumber: "desc" },
            select: { bomJson: true },
          },
        },
      })
      .catch(() => []),
    prisma.roomPreset
      .findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        take: 24,
      })
      .catch(() => []),
  ]);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const graph: Record<string, any>[] = [
    {
      "@type": "CollectionPage",
      "@id": `${siteUrl}/designs#collection`,
      url: `${siteUrl}/designs`,
      name: "MyPrefabRoom Public 3D Modular Room Gallery",
      description:
        "Interactive 3D modular cabin, office pod, and studio designs with itemized bills of materials.",
      publisher: { "@id": `${siteUrl}#organization` },
      inLanguage: "en",
      ...(designs.length >= 2 ? { mainEntity: { "@id": `${siteUrl}/designs#itemlist` } } : {}),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "3D Gallery", item: `${siteUrl}/designs` },
      ],
    },
  ];

  if (designs.length >= 2) {
    graph.push({
      "@type": "ItemList",
      "@id": `${siteUrl}/designs#itemlist`,
      name: "Public 3D Modular Prefab Room Blueprints",
      numberOfItems: designs.length,
      itemListElement: designs.map((d, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${siteUrl}/design/${d.slug}`,
      })),
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Interactive 3D Community &amp; Starter Blueprints</span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Public 3D Prefab Designs &amp; Floorplans
            </h1>
            <p className="text-sm text-slate-700">
              Inspect live 3D configurations, compare itemized fabrication schedules, or open any design directly in the Studio to customize.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            {[
              { id: "popular", label: "Most Viewed" },
              { id: "remixed", label: "Most Remixed" },
              { id: "newest", label: "Newest" },
            ].map((s) => (
              <Link title={`Sort community designs by ${s.label}`}
                key={s.id}
                href={`/designs?sort=${s.id}`}
                rel="nofollow"
                prefetch={false}
                className={`px-3.5 py-2 rounded-xl font-semibold border transition ${
                  sort === s.id
                    ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                    : "bg-white border-slate-200 text-slate-700 hover:text-slate-900"
                }`}
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>

        {/* Public User Designs */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Community 3D Specifications ({designs.length})</h2>
          {designs.length === 0 ? (
            <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-3">
              <Box className="w-8 h-8 text-emerald-800 mx-auto" />
              <p className="text-sm text-slate-700">No public user designs shared yet. Start from a template below or build from scratch!</p>
              <Link title="Design & Share First 3D Room"
                href="/"
                className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                <span>Design &amp; Share First Room</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {designs.map((d) => {
                let totalCost = 0;
                try {
                  totalCost = Number(JSON.parse(d.versions[0]?.bomJson || "{}")?.totalCost || 0);
                } catch {}
                return (
                  <article
                    key={d.id}
                    className="lazy-card-item rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-44 bg-slate-900 border-b border-slate-200 flex items-center justify-center overflow-hidden">
                        <Image
                          title={d.title}
                          src={resolveValidPreviewImage(
                            d.previewImage,
                            `/design/${encodeURIComponent(d.slug)}/opengraph-image`
                          )}
                          alt={d.title}
                          width={600}
                          height={315}
                          unoptimized
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-slate-900 text-sm line-clamp-1">{d.title}</h3>
                          {totalCost > 0 && (
                            <ConvertedPrice
                              amount={totalCost}
                              className="font-mono text-xs font-bold text-emerald-800 shrink-0"
                            />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {d.description || "Custom modular 3D cabin configuration"}
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                          <span>By {d.user.name || "Creator"}</span>
                          <DesignLiveCounters
                            slug={d.slug}
                            initialViews={d.viewCount}
                            initialShares={d.shareCount}
                            initialRemixes={d.remixCount}
                            initialQuotes={d.quoteCount}
                            compact
                          />
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                      <Link title={`Inspect specification & BOM for ${d.title}`}
                        href={`/design/${encodeURIComponent(d.slug)}`}
                        prefetch={false}
                        className="font-semibold text-cyan-800 hover:underline truncate"
                      >
                        View Spec &amp; BOM →
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <DesignShareActions slug={d.slug} title={d.title} variant="card" />
                        <Link title={`Open ${d.title} in 3D Configurator`}
                          href={`/?design=${encodeURIComponent(d.slug)}`}
                          prefetch={false}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
                        >
                          Open in 3D
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Official Starter Floorplans */}
        {presets.length > 0 && (
          <section className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Engineered Prefab Floorplans ({presets.length})</h2>
              <Link href="/floorplans" prefetch={false} className="text-xs font-bold text-emerald-800 hover:underline">
                View Full Blueprint Catalog →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {presets.map((p) => (
                <div key={p.code} className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-800">{p.sizeLabel}</div>
                    <h3 className="font-bold text-slate-900 text-sm">
                      <Link href={`/floorplans/${encodeURIComponent(p.code)}`} prefetch={false} className="hover:text-emerald-700">
                        {p.title}
                      </Link>
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{p.subtitle}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                    <Link
                      href={`/floorplans/${encodeURIComponent(p.code)}`}
                      prefetch={false}
                      className="font-semibold text-cyan-800 hover:underline inline-flex items-center gap-1"
                    >
                      <span>Spec</span>
                      <span className="text-slate-500">·</span>
                      <ConvertedPrice amount={Number(p.targetBudget || 350000)} compact className="font-mono text-emerald-800" />
                    </Link>
                    <Link title={`Load ${p.title} preset in 3D Configurator`}
                      href={`/?preset=${encodeURIComponent(p.code)}`}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold"
                    >
                      Load 3D
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
