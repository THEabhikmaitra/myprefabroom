import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Globe2, MapPin, ArrowRight, Building2 } from "lucide-react";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";
import { getAllCountries } from "@/lib/geo/worldGeo";
import { GlobalLocationExplorer } from "@/components/geo/GlobalLocationExplorer";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Global Prefab Room Locations — All Countries, States, Cities & Localities",
  description:
    "Explore prefab room, backyard studio, ADU & portacabin service coverage across all ~250 countries, ~5,000 states/provinces, ~150,000 cities, neighborhoods, and localities worldwide.",
  alternates: { canonical: "/prefab-rooms" },
};

export default function GlobalPrefabLocationsPage({
  searchParams,
}: {
  searchParams?: { country?: string; q?: string };
}) {
  const activeCountry = (searchParams?.country || "ALL").toUpperCase();
  const q = (searchParams?.q || "").trim().toLowerCase();

  const allWorldCountries = getAllCountries();
  const initialCountries = allWorldCountries.map((c) => ({
    code: c.code,
    slug: c.slug,
    name: c.name,
    flag: c.flag,
    currency: c.currency,
  }));

  const allGroups = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const filteredGroups = allGroups
    .filter((g) => activeCountry === "ALL" || g.country === activeCountry)
    .map((g) => ({
      ...g,
      states: g.states
        .map((st) => ({
          ...st,
          cities: st.cities.filter((c) => {
            if (!q) return true;
            if (
              c.city.toLowerCase().includes(q) ||
              c.region.toLowerCase().includes(q) ||
              c.countryName.toLowerCase().includes(q) ||
              c.postalCode.toLowerCase().includes(q)
            ) {
              return true;
            }
            return c.zones.some(
              (z) =>
                z.name.toLowerCase().includes(q) ||
                z.localities.some((loc) => loc.toLowerCase().includes(q))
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
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
            <Globe2 className="w-3.5 h-3.5" />
            <span>
              {allWorldCountries.length} Countries · All Global States &amp; Cities · Live Neighborhood &amp; Locality Explorer
            </span>
          </div>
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
              <Link
                href="/prefab-rooms"
                className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                  activeCountry === "ALL"
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-white border-slate-300 text-slate-800 hover:border-emerald-600"
                }`}
              >
                All Featured ({allGroups.length})
              </Link>
              {allGroups.map((g) => (
                <Link
                  key={g.country}
                  href={`/prefab-rooms?country=${g.country}`}
                  className={`px-3 py-1.5 rounded-full border font-semibold transition ${
                    activeCountry === g.country
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-white border-slate-300 text-slate-800 hover:border-emerald-600"
                  }`}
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
                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/prefab-rooms/${group.country.toLowerCase()}`}
                      className="px-2.5 py-0.5 rounded bg-cyan-50 border border-cyan-200 font-mono text-xs font-bold text-cyan-800 hover:bg-cyan-100"
                    >
                      {group.country}
                    </Link>
                    <Link
                      href={`/prefab-rooms/${group.country.toLowerCase()}`}
                      className="text-xl font-extrabold text-slate-900 hover:text-emerald-700 transition"
                    >
                      {group.countryName}
                    </Link>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-700">
                    Currency: {group.currency}
                  </span>
                </div>

                <div className="space-y-5">
                  {group.states.map((st) => (
                    <div key={`${group.country}-${st.region}`} className="space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                        <span>
                          State / Region: <strong className="text-slate-900">{st.region}</strong> ({st.regionCode})
                        </span>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {st.cities.map((hub) => (
                          <article
                            key={hub.slug}
                            className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-500 transition shadow-sm space-y-3.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <Link
                                  href={`/prefab-rooms/${hub.slug}`}
                                  className="text-lg font-extrabold text-slate-900 hover:text-emerald-700 transition inline-flex items-center gap-1.5"
                                >
                                  <span>{hub.city}</span>
                                  <ArrowRight className="w-4 h-4 text-emerald-700" />
                                </Link>
                                <div className="text-xs text-slate-600 flex items-center gap-1 mt-0.5">
                                  <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                  <span>
                                    {hub.streetAddress} • {hub.postalCode}
                                  </span>
                                </div>
                              </div>
                              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 shrink-0">
                                {hub.currencySymbol}
                                {hub.lowPrice.toLocaleString("en-US")}+
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                              {hub.zones.map((z) => (
                                <div
                                  key={z.slug}
                                  className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                                >
                                  <Link
                                    href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}`}
                                    className="block text-xs font-extrabold text-slate-900 hover:text-emerald-700 transition"
                                  >
                                    {z.name}
                                  </Link>
                                  <div className="flex flex-wrap gap-1.5">
                                    {z.localities.map((loc) => (
                                      <Link
                                        key={loc}
                                        href={`/prefab-rooms/${hub.slug}?neighborhood=${encodeURIComponent(z.slug)}&locality=${encodeURIComponent(loc)}`}
                                        className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-800 hover:border-emerald-600 hover:text-emerald-800 transition"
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
              </div>
            ))}
          </div>
        </section>

        {/* Full World Country Index (~250 Countries) */}
        <section className="space-y-4 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              All {allWorldCountries.length} Countries &amp; Territories Worldwide
            </h2>
            <span className="text-xs text-slate-600">Select any country for states, cities &amp; localities</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 text-xs">
            {allWorldCountries.map((c) => (
              <Link
                key={c.code}
                href={`/prefab-rooms/${c.code.toLowerCase()}`}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 text-slate-800 font-medium flex items-center justify-between gap-2 transition"
              >
                <span className="truncate">
                  {c.flag ? `${c.flag} ` : ""}
                  {c.name}
                </span>
                <span className="font-mono text-[10px] text-slate-600 shrink-0">{c.code}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
