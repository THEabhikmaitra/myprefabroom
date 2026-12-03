import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight, Box, Calculator, Layers, ShieldCheck, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { ROOM_PRESETS, type RoomPreset } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import { PresetSchematicThumb } from "@/components/floorplans/PresetSchematicCard";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab & Portacabin Floorplans — 18+ Modular Blueprints",
    description:
      "Browse 18+ engineered prefab room, site office, security guard pod, modular classroom, clinic, and container villa blueprints with itemized BOM & 3D specs.",
    alternates: {
      canonical: "/floorplans",
      languages: buildHreflangLanguages("/floorplans", { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: "Prefab & Portacabin Floorplan Catalog | MyPrefabRoom",
      description:
        "Commercial site offices, terrace studios, classrooms, glamping pods & 40ft container blueprints with instant BOM pricing.",
      type: "website",
      url: "/floorplans",
      siteName: "MyPrefabRoom",
      images: [{ url: "/og-prefab-studio.png", width: 1200, height: 630, alt: "MyPrefabRoom Prefab Floorplans" }],
    },
  };
}

export default async function FloorplansCatalogPage() {
  const [dbPresets, dbDefaults] = await Promise.all([
    prisma.roomPreset
      .findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      })
      .catch(() => []),
    prisma.logisticsDefaults.findUnique({ where: { id: "singleton" } }).catch(() => null),
  ]);

  // Merge DB rows with full structural specs from ROOM_PRESETS
  const specLookup = new Map<string, RoomPreset>(ROOM_PRESETS.map((p) => [p.id, p]));
  const combined =
    dbPresets.length > 0
      ? dbPresets.map((row) => {
          const base = specLookup.get(row.code);
          let parsedScene = base ? { cabins: base.cabins, equipment: base.equipment } : { cabins: [], equipment: [] };
          try {
            const s = JSON.parse(row.sceneJson || "{}");
            if (Array.isArray(s.cabins)) parsedScene = s;
          } catch {}
          const bom = computePrefabBom({
            cabins: parsedScene.cabins,
            equipment: parsedScene.equipment,
            catalogLogisticsDefaults: dbDefaults ?? undefined,
          });
          return {
            code: row.code,
            title: row.title,
            subtitle: row.subtitle,
            sizeLabel: row.sizeLabel,
            approxPriceLabel: row.approxPriceLabel,
            badge: row.badge || base?.badge || "Modular Blueprint",
            specs: base?.specs,
            cabinsCount: parsedScene.cabins.length,
            hasSolar: parsedScene.equipment.some((e: any) => e.type === "SOLAR_ARRAY_ROOF"),
            hasWashroom: parsedScene.equipment.some((e: any) => e.type === "WASHROOM_POD"),
            totalInr: bom.totalCost,
            itemsCount: bom.items.length,
          };
        })
      : ROOM_PRESETS.map((p) => {
          const bom = computePrefabBom({
            cabins: p.cabins,
            equipment: p.equipment,
            catalogLogisticsDefaults: dbDefaults ?? undefined,
          });
          return {
            code: p.id,
            title: p.title,
            subtitle: p.subtitle,
            sizeLabel: p.sizeLabel,
            approxPriceLabel: p.approxPriceLabel,
            badge: p.badge,
            specs: p.specs,
            cabinsCount: p.cabins.length,
            hasSolar: p.equipment.some((e) => e.type === "SOLAR_ARRAY_ROOF"),
            hasWashroom: p.equipment.some((e) => e.type === "WASHROOM_POD"),
            totalInr: bom.totalCost,
            itemsCount: bom.items.length,
          };
        });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/floorplans#collection`,
        url: `${siteUrl}/floorplans`,
        name: "MyPrefabRoom Engineered Prefab & Portacabin Floorplan Catalog",
        description:
          "Verified modular room, portacabin site office, clinic, classroom, and off-grid container floorplan blueprints with itemized schedules.",
        publisher: { "@id": `${siteUrl}#organization` },
        mainEntity: { "@id": `${siteUrl}/floorplans#itemlist` },
      },
      {
        "@type": "ItemList",
        "@id": `${siteUrl}/floorplans#itemlist`,
        numberOfItems: combined.length,
        itemListElement: combined.map((fp, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: fp.title,
          url: `${siteUrl}/floorplans/${fp.code}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Floorplans", item: `${siteUrl}/floorplans` },
        ],
      },
    ],
  };

  const sectors = ["All", "Commercial", "Industrial", "Institutional", "Hospitality", "Residential"] as const;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
              <Layers className="w-3.5 h-3.5" />
              <span>{combined.length} Turnkey Prefab &amp; Portacabin Blueprints</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Modular Cabin &amp; Prefab Room Floorplans
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed">
              Every floorplan includes steel gauge specifications, wall insulation R-values, itemized bills of materials (BOM), and crane/flat-pack delivery estimates ready to customize in 3D.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/calculators/prefab-cost"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:border-emerald-400 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-700" />
              <span>Estimate Custom Size</span>
            </Link>
            <Link
              href="/partners"
              prefetch={false}
              className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
            >
              <span>Prefab Maker? Sell These Floorplans →</span>
            </Link>
          </div>
        </div>

        {/* Sector Jump Anchors (clean semantic links without crawl query params) */}
        <div className="flex flex-wrap gap-2 text-xs">
          {sectors.map((sec) => (
            <a
              key={sec}
              href={sec === "All" ? "#all-blueprints" : `#sector-${sec.toLowerCase()}`}
              className="px-3 py-1.5 rounded-full bg-white border border-slate-200 hover:border-emerald-400 text-slate-700 font-semibold transition"
            >
              {sec}
            </a>
          ))}
        </div>

        <section id="all-blueprints" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {combined.map((fp, idx) => {
            const sectorSlug = (fp.specs?.sector || "Residential").toLowerCase();
            return (
              <article
                id={idx === combined.findIndex((c) => (c.specs?.sector || "Residential").toLowerCase() === sectorSlug) ? `sector-${sectorSlug}` : undefined}
                key={fp.code}
                className="lazy-card-item rounded-2xl bg-white border border-slate-200 overflow-hidden flex flex-col justify-between shadow-sm hover:border-emerald-300 transition"
              >
                <div>
                  <Link href={`/floorplans/${encodeURIComponent(fp.code)}`} prefetch={false} className="block">
                    <PresetSchematicThumb
                      title={fp.title}
                      sizeLabel={fp.sizeLabel}
                      sector={fp.specs?.sector}
                      cabinsCount={fp.cabinsCount}
                      stories={fp.specs?.stories}
                      hasSolar={fp.hasSolar}
                      hasWashroom={fp.hasWashroom}
                    />
                  </Link>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="px-2 py-0.5 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-semibold">
                        {fp.specs?.sector || "Modular"} • {fp.badge}
                      </span>
                      <span className="font-mono text-slate-600">{fp.sizeLabel}</span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-bold text-slate-900 text-base leading-snug">
                        <Link href={`/floorplans/${encodeURIComponent(fp.code)}`} prefetch={false} className="hover:text-emerald-700">
                          {fp.title}
                        </Link>
                      </h2>
                      <ConvertedPrice
                        amount={fp.totalInr}
                        className="font-mono text-xs font-bold text-emerald-800 shrink-0"
                      />
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-2">{fp.subtitle}</p>

                    <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                      <div className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        <span className="truncate">{fp.specs?.wallInsulation || "50mm PUF Insulated"}</span>
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
                        <span className="truncate">{fp.itemsCount} BOM line items</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <Link
                    href={`/floorplans/${encodeURIComponent(fp.code)}`}
                    prefetch={false}
                    className="font-semibold text-cyan-800 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Spec &amp; BOM</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <Link
                    href={`/?preset=${encodeURIComponent(fp.code)}`}
                    prefetch={false}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1"
                  >
                    <Box className="w-3 h-3" />
                    <span>Open in 3D</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
