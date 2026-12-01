import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Globe2, MapPin, Search, ArrowRight, Building2 } from "lucide-react";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Global Prefab Room Locations — Countries, States, Cities & Localities",
  description:
    "Explore verified prefab room, backyard studio, ADU & portacabin service hubs across India, USA, UK, Australia, Canada, UAE, Singapore & Germany by state, city, neighborhood, and locality.",
  alternates: { canonical: "/prefab-rooms" },
};

export default function GlobalPrefabLocationsPage({
  searchParams,
}: {
  searchParams?: { country?: string; q?: string };
}) {
  const activeCountry = (searchParams?.country || "ALL").toUpperCase();
  const q = (searchParams?.q || "").trim();
  const qLower = q.toLowerCase();

  const allGroups = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const filteredGroups = allGroups
    .filter((g) => activeCountry === "ALL" || g.country === activeCountry)
    .map((g) => ({
      ...g,
      states: g.states
        .map((st) => ({
          ...st,
          cities: st.cities.filter((c) => {
            if (!qLower) return true;
            if (
              c.city.toLowerCase().includes(qLower) ||
              c.region.toLowerCase().includes(qLower) ||
              c.countryName.toLowerCase().includes(qLower) ||
              c.postalCode.toLowerCase().includes(qLower)
            ) {
              return true;
            }
            return c.zones.some(
              (z) =>
                z.name.toLowerCase().includes(qLower) ||
                z.localities.some((loc) => loc.toLowerCase().includes(qLower))
            );
          }),
        }))
        .filter((st) => st.cities.length > 0),
    }))
    .filter((g) => g.states.length > 0);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/prefab-rooms`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["WebPage", "CollectionPage"],
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: "Global Prefab Room Service Locations — Countries, States, Cities, Neighborhoods & Localities",
        description: metadata.description,
        isPartOf: { "@id": `${siteUrl}#website` },
        breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      },
      {
        "@type": "ItemList",
        "@id": `${pageUrl}#cities`,
        name: "Global Modular Prefab Service Metro Hubs",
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
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <Globe2 className="w-3.5 h-3.5" />
            <span>8 Countries · 22 Metro Cities · Neighborhood &amp; Locality Dispatch Coverage</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Global Prefab Room Service Locations
          </h1>
          <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
            Browse verified modular cabin, backyard pod, ADU, and rooftop studio coverage organized by Country, State/Region, City, Neighborhood, and Locality.
          </p>
        </div>

        {/* Search & Country Filter */}
        <div className="space-y-3 bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
          <form action="/prefab-rooms" method="get" className="flex flex-wrap gap-2">
            {activeCountry !== "ALL" && <input type="hidden" name="country" value={activeCountry} />}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Search country, state, city, neighborhood, or locality (e.g. Whitefield, Venice, Al Quoz)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
            >
              Find Zone
            </button>
            {q && (
              <Link
                href={activeCountry === "ALL" ? "/prefab-rooms" : `/prefab-rooms?country=${activeCountry}`}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
              >
                Clear
              </Link>
            )}
          </form>

          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href={q ? `/prefab-rooms?q=${encodeURIComponent(q)}` : "/prefab-rooms"}
              className={`px-3 py-1.5 rounded-full border transition ${
                activeCountry === "ALL"
                  ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold"
                  : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              All Countries ({allGroups.length})
            </Link>
            {allGroups.map((g) => (
              <Link
                key={g.country}
                href={`/prefab-rooms?country=${g.country}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
                className={`px-3 py-1.5 rounded-full border transition ${
                  activeCountry === g.country
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {g.countryName} ({g.country})
              </Link>
            ))}
          </div>
        </div>

        {/* Hierarchical Directory: Country -> State -> City -> Neighborhoods -> Localities */}
        {filteredGroups.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-sm text-slate-400">
            No matching country, state, city, neighborhood, or locality found for &ldquo;{q}&rdquo;.
          </div>
        ) : (
          <div className="space-y-10">
            {filteredGroups.map((group) => (
              <section key={group.country} className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 font-mono text-[11px] font-bold text-cyan-300">
                      {group.country}
                    </span>
                    <h2 className="text-xl font-extrabold text-white">{group.countryName}</h2>
                  </div>
                  <span className="text-xs font-mono text-slate-400">Currency: {group.currency}</span>
                </div>

                <div className="space-y-6">
                  {group.states.map((st) => (
                    <div key={`${group.country}-${st.region}`} className="space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          State / Region: <span className="text-slate-200">{st.region}</span> ({st.regionCode})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {st.cities.map((hub) => (
                          <article
                            key={hub.slug}
                            className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-emerald-500/40 transition space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <Link
                                  href={`/prefab-rooms/${hub.slug}`}
                                  className="text-lg font-extrabold text-white hover:text-emerald-300 transition inline-flex items-center gap-1.5"
                                >
                                  <span>{hub.city}</span>
                                  <ArrowRight className="w-4 h-4 text-emerald-400" />
                                </Link>
                                <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                  <Building2 className="w-3 h-3 text-slate-500" />
                                  <span>{hub.streetAddress} • {hub.postalCode}</span>
                                </div>
                              </div>
                              <span className="font-mono text-[11px] px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-emerald-300 shrink-0">
                                {hub.currencySymbol}
                                {hub.lowPrice.toLocaleString("en-US")}+
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                              {hub.zones.map((z) => (
                                <div
                                  key={z.slug}
                                  className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-1.5"
                                >
                                  <Link
                                    href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}`}
                                    className="block text-[11px] font-bold text-cyan-300 hover:text-cyan-200 transition"
                                  >
                                    {z.name}
                                  </Link>
                                  <div className="flex flex-wrap gap-1">
                                    {z.localities.map((loc) => (
                                      <Link
                                        key={loc}
                                        href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}&locality=${encodeURIComponent(loc)}`}
                                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:border-emerald-500/40 hover:text-white transition"
                                      >
                                        {loc}
                                      </Link>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
