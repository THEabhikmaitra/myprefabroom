import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";
import { getAllCountries } from "@/lib/geo/worldGeo";
import { GlobalLocationExplorer } from "@/components/geo/GlobalLocationExplorer";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

const PRIORITY_MARKET_CODES = new Set([
  "IN", "US", "GB", "AU", "AE", "CA", "DE", "FR", "SG", "SA",
  "QA", "NZ", "IE", "NL", "ES", "IT", "JP", "KR", "BR", "MX",
  "ZA", "KE", "NG", "MY", "ID", "PH", "TH", "VN", "CH", "SE",
  "NO", "DK",
]);

export const revalidate = 120;

export const metadata: Metadata = {
  title: { absolute: "Global Prefab Room Locations Worldwide | MyPrefabRoom" },
  description:
    "Explore modular prefab rooms, backyard ADUs, and portable cabin coverage across 250+ countries, states, and cities worldwide.",
  alternates: { canonical: "/prefab-rooms", languages: buildHreflangLanguages("/prefab-rooms") },
};

export default function GlobalPrefabLocationsPage() {
  const allWorldCountries = getAllCountries();
  const initialCountries = allWorldCountries.map((c) => ({
    code: c.code,
    slug: c.slug,
    name: c.name,
    flag: c.flag,
    currency: c.currency,
  }));

  const filteredGroups = groupHubsByCountry(GLOBAL_CITY_HUBS);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/prefab-rooms`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["WebPage", "CollectionPage"],
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: "Global Prefab Room Service Locations — All Countries, States, Cities, Neighborhoods & Localities",
        description: metadata.description,
        isPartOf: { "@id": `${siteUrl}#website` },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#cities`,
        name: "Priority Global Modular Prefab Metro Hubs",
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        numberOfItems: GLOBAL_CITY_HUBS.length,
        itemListElement: GLOBAL_CITY_HUBS.map((hub, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          url: `${siteUrl}/prefab-rooms/${hub.slug}`,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${pageUrl}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Global Service Locations", item: pageUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
        <div className="space-y-3">
          <p className="inline-block px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            {allWorldCountries.length} Countries · All Global States &amp; Cities · Live Locality Explorer
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Global Prefab Room Locations
          </h1>
          <p className="text-sm text-slate-700 max-w-3xl leading-relaxed">
            Explore modular studio, backyard ADU, and portacabin dispatch coverage across every Country, State/Province, City, Neighborhood, and Locality worldwide.
          </p>
        </div>

        {/* Full Global Interactive Drilldown + Autocomplete */}
        <GlobalLocationExplorer initialCountries={initialCountries} />

        {/* Curated Metro Hub Highlights (High-Contrast Light Cards) */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold text-slate-900">
              Featured Tier-1 Prefab Engineering Hubs
            </h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link title="View All Featured Prefab Countries"
                href="/prefab-rooms"
                className="px-3 py-1.5 rounded-full border font-semibold transition bg-emerald-700 border-emerald-700 text-white"
              >
                All Featured ({filteredGroups.length})
              </Link>
              {filteredGroups.map((g) => (
                <Link title={`Explore featured prefab cities in ${g.countryName}`}
                  key={g.country}
                  href={`/prefab-rooms/${g.country.toLowerCase()}`}
                  className="px-3 py-1.5 rounded-full border font-semibold transition bg-white border-slate-300 text-slate-800 hover:border-emerald-700"
                >
                  {g.countryName}
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-8">
            {filteredGroups.map((group) => (
              <div key={group.country} className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <Link title={`Explore ${group.countryName} Prefab Directory`}
                    href={`/prefab-rooms/${group.country.toLowerCase()}`}
                    prefetch={false}
                    className="inline-flex items-center gap-2.5 text-xl font-extrabold text-slate-900 hover:text-emerald-700 transition"
                  >
                    <span className="px-2.5 py-0.5 rounded bg-cyan-50 border border-cyan-200 font-mono text-xs font-bold text-cyan-800">
                      {group.country}
                    </span>
                    {group.countryName}
                  </Link>
                  <span className="text-xs font-mono font-semibold text-slate-700">
                    Currency: {group.currency}
                  </span>
                </div>

                <div className="space-y-5">
                  {group.states.map((st) => (
                    <div key={`${group.country}-${st.region}`} className="space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        State / Region: <strong className="text-slate-900">{st.region}</strong> ({st.regionCode})
                      </p>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {st.cities.map((hub) => (
                          <article
                            key={hub.slug}
                            className="lazy-card-item p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 transition shadow-sm space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <Link
                                  title={`Prefab Room Pricing & Builders in ${hub.city}`}
                                  href={`/prefab-rooms/${hub.slug}`}
                                  prefetch={false}
                                  className="text-lg font-extrabold text-slate-900 hover:text-emerald-700 transition inline-block"
                                >
                                  {hub.city} →
                                </Link>
                                <p className="text-xs text-slate-600 mt-0.5">
                                  {hub.streetAddress} • {hub.postalCode}
                                </p>
                              </div>
                              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 shrink-0">
                                {hub.currencySymbol}
                                {hub.lowPrice.toLocaleString("en-US")}+
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {hub.zones.slice(0, 3).map((z) => (
                                <Link
                                  title={`Prefab Builders in ${z.name}, ${hub.city}`}
                                  key={z.slug}
                                  href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}`}
                                  prefetch={false}
                                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-300 text-slate-800 hover:border-emerald-700 hover:text-emerald-800 transition"
                                >
                                  {z.name} ({z.localities.length})
                                </Link>
                              ))}
                              {hub.zones.length > 3 && (
                                <Link
                                  title={`View all ${hub.zones.length} areas in ${hub.city}`}
                                  href={`/prefab-rooms/${hub.slug}`}
                                  prefetch={false}
                                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 hover:border-emerald-700 transition"
                                >
                                  +{hub.zones.length - 3} more areas →
                                </Link>
                              )}
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Priority Global Country & Territory Index (250+ countries searchable in Explorer above) */}
        <section className="space-y-4 pt-4 border-t border-slate-200">
          <h2 className="text-lg font-extrabold text-slate-900">
            Priority Global Prefab Markets ({allWorldCountries.length} Countries in Explorer Above)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 text-xs">
            {allWorldCountries
              .filter((c) => PRIORITY_MARKET_CODES.has(c.code))
              .map((c) => (
                <Link
                  title={`Prefab Rooms in ${c.name} (${c.code})`}
                  key={c.code}
                  href={`/prefab-rooms/${c.code.toLowerCase()}`}
                  prefetch={false}
                  className="lazy-grid-item px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-700 hover:bg-emerald-50 text-slate-800 font-medium truncate transition"
                >
                  {c.flag ? `${c.flag} ` : ""}
                  {c.name} ({c.code})
                </Link>
              ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
