import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Globe2, MapPin, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import {
  findCityInState,
  findCountry,
  findState,
  getCitiesForState,
  getStatesForCountry,
  toGeoSlug,
} from "@/lib/geo/worldGeo";
import { getNeighborhoodsForCity } from "@/lib/geo/zoneLookup";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { CityHubView, estimateDefaultRangeByCurrency } from "@/components/geo/CityHubView";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 120;
export const dynamicParams = true;

export async function generateStaticParams() {
  const curated = GLOBAL_CITY_HUBS.map((h) => ({ slug: [h.slug] }));
  const countryCodes = Array.from(new Set(GLOBAL_CITY_HUBS.map((h) => h.country.toLowerCase()))).map((cc) => ({
    slug: [cc],
  }));
  return [...curated, ...countryCodes];
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string[] };
}): Promise<Metadata> {
  const segs = (params.slug || []).map((s) => decodeURIComponent(s).toLowerCase());

  if (segs.length === 1) {
    const curated = GLOBAL_CITY_HUBS.find((h) => h.slug === segs[0]);
    if (curated) {
      return {
        title: `Prefab Rooms & Modular Pods in ${curated.city}, ${curated.region} (${curated.countryName})`,
        description: `Design 20ft & 40ft modular prefab rooms, backyard offices & ADUs in ${curated.city}, ${curated.region} (${curated.countryName}). Compare pricing, neighborhood coverage & local makers.`,
        alternates: { canonical: `/prefab-rooms/${curated.slug}` },
      };
    }
    const country = findCountry(segs[0]);
    if (country) {
      return {
        title: `Prefab Rooms & Modular Studios in ${country.name} — States & Cities`,
        description: `Browse modular prefab cabins, backyard ADUs & office pods across all states and cities in ${country.name} (${country.currency}).`,
        alternates: { canonical: `/prefab-rooms/${country.code.toLowerCase()}` },
      };
    }
  }

  if (segs.length === 2) {
    const country = findCountry(segs[0]);
    const state = country ? findState(country.code, segs[1]) : null;
    if (country && state) {
      return {
        title: `Prefab Rooms & Modular Pods in ${state.name}, ${country.name}`,
        description: `Explore modular room delivery across every city and locality in ${state.name}, ${country.name}.`,
        alternates: { canonical: `/prefab-rooms/${country.code.toLowerCase()}/${state.slug}` },
      };
    }
  }

  if (segs.length >= 3) {
    const country = findCountry(segs[0]);
    const state = country ? findState(country.code, segs[1]) : null;
    const city = country && state ? findCityInState(country.code, state.code, segs[2]) : null;
    if (country && state && city) {
      return {
        title: `Prefab Rooms & Modular Pods in ${city.name}, ${state.name}, ${country.name}`,
        description: `Turnkey 3D prefab room configurator, pricing (${country.currency}), neighborhood & locality coverage in ${city.name}, ${state.name}, ${country.name}.`,
        alternates: {
          canonical: `/prefab-rooms/${country.code.toLowerCase()}/${state.slug}/${city.slug}`,
        },
      };
    }
  }

  return { title: "Location Not Found" };
}

export default async function GlobalGeoCatchAllPage({
  params,
  searchParams,
}: {
  params: { slug: string[] };
  searchParams?: { neighborhood?: string; locality?: string; q?: string };
}) {
  const segs = (params.slug || []).map((s) => decodeURIComponent(s).toLowerCase());
  if (segs.length === 0) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");

  // 1) Legacy/Curated Metro City Hub: /prefab-rooms/mumbai, /prefab-rooms/austin, ...
  if (segs.length === 1) {
    const curated = GLOBAL_CITY_HUBS.find((h) => h.slug === segs[0]);
    if (curated) {
      return renderCityPage({
        countryCode: curated.country,
        countryName: curated.countryName,
        stateCode: curated.regionCode,
        stateName: curated.region,
        stateSlug: toGeoSlug(curated.region),
        cityName: curated.city,
        citySlug: curated.slug,
        postalCode: curated.postalCode,
        streetAddress: curated.streetAddress,
        telephone: curated.telephone,
        currency: curated.currency,
        lowPrice: curated.lowPrice,
        highPrice: curated.highPrice,
        lat: 0,
        lng: 0,
        activeNeighborhoodSlug: searchParams?.neighborhood,
        activeLocality: searchParams?.locality,
        canonicalPath: `/prefab-rooms/${curated.slug}`,
      });
    }

    // Country Hub: /prefab-rooms/us, /prefab-rooms/in, /prefab-rooms/united-kingdom ...
    const country = findCountry(segs[0]);
    if (!country) notFound();

    const states = getStatesForCountry(country.code);
    const featured = GLOBAL_CITY_HUBS.filter((h) => h.country === country.code);
    const pageUrl = `${siteUrl}/prefab-rooms/${country.code.toLowerCase()}`;

    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: `Prefab Rooms & Modular Cabins in ${country.name}`,
          isPartOf: { "@id": `${siteUrl}#website` },
          breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${pageUrl}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
            { "@type": "ListItem", position: 2, name: "Global Locations", item: `${siteUrl}/prefab-rooms` },
            { "@type": "ListItem", position: 3, name: country.name, item: pageUrl },
          ],
        },
      ],
    };

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
        <SiteHeader />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-600 flex items-center gap-1.5">
            <Link href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
              Global Locations
            </Link>
            <span>/</span>
            <span className="font-bold text-slate-900">{country.name}</span>
          </nav>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Globe2 className="w-3.5 h-3.5" />
              <span>
                {country.flag} {country.name} ({country.code}) • Currency: {country.currency} • Phone +{country.phonecode}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Prefab Rooms &amp; Modular Studios in {country.name}
            </h1>
            <p className="text-sm text-slate-700 max-w-2xl">
              Select any State or Province below to view all covered cities, neighborhoods, and localities across {country.name}.
            </p>
          </div>

          {featured.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Featured Regional Engineering Hubs</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {featured.map((hub) => (
                  <Link
                    key={hub.slug}
                    href={`/prefab-rooms/${hub.slug}`}
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-600 flex items-center justify-between transition shadow-sm"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900">{hub.city}</div>
                      <div className="text-xs text-slate-600">
                        {hub.region} • {hub.zones.length} neighborhoods
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-emerald-700 shrink-0" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-base font-extrabold text-slate-900">
              All {states.length} States / Regions in {country.name}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 text-xs">
              {states.map((st) => (
                <Link
                  key={`${st.code}-${st.slug}`}
                  href={`/prefab-rooms/${country.code.toLowerCase()}/${st.slug}`}
                  className="p-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 flex items-center justify-between gap-2 transition"
                >
                  <span className="font-bold text-slate-900 truncate">{st.name}</span>
                  <span className="font-mono text-[10px] text-slate-600 shrink-0">{st.code}</span>
                </Link>
              ))}
            </div>
          </section>
        </main>
        <SiteFooter />
      </div>
    );
  }

  // 2) State/Region Hub: /prefab-rooms/us/texas (or /prefab-rooms/in/maharashtra)
  if (segs.length === 2) {
    const country = findCountry(segs[0]);
    const state = country ? findState(country.code, segs[1]) : null;
    if (!country || !state) notFound();

    const q = (searchParams?.q || "").trim().toLowerCase();
    const allCities = getCitiesForState(country.code, state.code);
    const filteredCities = (q
      ? allCities.filter((c) => c.name.toLowerCase().includes(q))
      : allCities
    ).slice(0, 300);

    const pageUrl = `${siteUrl}/prefab-rooms/${country.code.toLowerCase()}/${state.slug}`;
    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: `Prefab Rooms & Modular Cabins in ${state.name}, ${country.name}`,
          isPartOf: { "@id": `${siteUrl}#website` },
          breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
        },
        {
          "@type": "BreadcrumbList",
          "@id": `${pageUrl}#breadcrumb`,
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
            { "@type": "ListItem", position: 2, name: "Global Locations", item: `${siteUrl}/prefab-rooms` },
            { "@type": "ListItem", position: 3, name: country.name, item: `${siteUrl}/prefab-rooms/${country.code.toLowerCase()}` },
            { "@type": "ListItem", position: 4, name: state.name, item: pageUrl },
          ],
        },
      ],
    };

    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
        <SiteHeader />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-6">
          <nav aria-label="Breadcrumb" className="text-xs text-slate-600 flex items-center gap-1.5">
            <Link href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
              Global Locations
            </Link>
            <span>/</span>
            <Link href={`/prefab-rooms/${country.code.toLowerCase()}`} className="hover:text-emerald-700 font-semibold">
              {country.name}
            </Link>
            <span>/</span>
            <span className="font-bold text-slate-900">{state.name}</span>
          </nav>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 text-xs font-bold">
              <MapPin className="w-3.5 h-3.5 text-cyan-700" />
              <span>
                {state.name} ({state.code}), {country.name} • {allCities.length} Cities &amp; Towns
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Prefab Rooms Across {state.name}, {country.name}
            </h1>
            <p className="text-sm text-slate-700">
              Select any city or town in {state.name} to view neighborhood dispatch zones, localities, and 3D room cost estimates.
            </p>
          </div>

          <form
            action={`/prefab-rooms/${country.code.toLowerCase()}/${state.slug}`}
            method="get"
            className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-3"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                name="q"
                defaultValue={searchParams?.q || ""}
                placeholder={`Filter cities in ${state.name}...`}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 placeholder-slate-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              Filter Cities
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 text-xs">
            {filteredCities.map((ct) => (
              <Link
                key={`${ct.slug}-${ct.lat}`}
                href={`/prefab-rooms/${country.code.toLowerCase()}/${state.slug}/${ct.slug}`}
                className="p-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 flex items-center justify-between gap-2 transition"
              >
                <span className="font-bold text-slate-900 truncate">{ct.name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              </Link>
            ))}
          </div>
          {allCities.length > 300 && !q && (
            <p className="text-xs text-slate-600">
              Showing first 300 cities out of {allCities.length}. Use the filter box above to jump directly to any city in {state.name}.
            </p>
          )}
        </main>
        <SiteFooter />
      </div>
    );
  }

  // 3) Full City / Neighborhood / Locality Hub: /prefab-rooms/[country]/[state]/[city](/[neighborhood](/[locality]))
  const country = findCountry(segs[0]);
  const state = country ? findState(country.code, segs[1]) : null;
  if (!country || !state) notFound();

  const city = findCityInState(country.code, state.code, segs[2]);
  const curatedMatch = GLOBAL_CITY_HUBS.find(
    (h) => h.country === country.code && (h.slug === segs[2] || toGeoSlug(h.city) === segs[2])
  );
  if (!city && !curatedMatch) notFound();

  const resolvedName = curatedMatch?.city || city?.name || segs[2];
  const resolvedSlug = curatedMatch?.slug || city?.slug || segs[2];
  const pricing = curatedMatch
    ? { lowPrice: curatedMatch.lowPrice, highPrice: curatedMatch.highPrice }
    : estimateDefaultRangeByCurrency(country.currency);

  return renderCityPage({
    countryCode: country.code,
    countryName: country.name,
    stateCode: curatedMatch?.regionCode || state.code,
    stateName: curatedMatch?.region || state.name,
    stateSlug: state.slug,
    cityName: resolvedName,
    citySlug: resolvedSlug,
    postalCode: curatedMatch?.postalCode || `${country.code}-${state.code}`,
    streetAddress:
      curatedMatch?.streetAddress || `${resolvedName} Regional Modular Dispatch Zone, ${state.name}`,
    telephone: curatedMatch?.telephone || `+${country.phonecode || "1"}-800-PREFAB`,
    currency: curatedMatch?.currency || country.currency || "USD",
    lowPrice: pricing.lowPrice,
    highPrice: pricing.highPrice,
    lat: city?.lat || state.lat || country.lat,
    lng: city?.lng || state.lng || country.lng,
    activeNeighborhoodSlug: segs[3] || searchParams?.neighborhood,
    activeLocality: segs[4] || searchParams?.locality,
    canonicalPath: `/prefab-rooms/${country.code.toLowerCase()}/${state.slug}/${resolvedSlug}`,
  });
}

async function renderCityPage(input: {
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string;
  stateSlug: string;
  cityName: string;
  citySlug: string;
  postalCode: string;
  streetAddress: string;
  telephone: string;
  currency: string;
  lowPrice: number;
  highPrice: number;
  lat: number;
  lng: number;
  activeNeighborhoodSlug?: string;
  activeLocality?: string;
  canonicalPath: string;
}) {
  const targetGuideGeo = input.countryCode === "GB" ? "UK" : input.countryCode;

  const [zoneRes, approvedVendors, geoGuides, globalGuides] = await Promise.all([
    getNeighborhoodsForCity({
      countryCode: input.countryCode,
      stateCode: input.stateCode,
      citySlug: input.citySlug,
      cityName: input.cityName,
      lat: input.lat,
      lng: input.lng,
    }),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        orderBy: [{ rating: "desc" }, { warrantyYears: "desc" }],
        take: 16,
      })
      .catch(() => []),
    listPublishedGuides(targetGuideGeo).catch(() => []),
    listPublishedGuides("GLOBAL").catch(() => []),
  ]);

  const guides = [
    ...geoGuides,
    ...globalGuides.filter((g) => !geoGuides.some((x) => x.slug === g.slug)),
  ];

  const cityNeedle = input.cityName.toLowerCase().replace(" ncr", "");
  const regionNeedle = input.stateName.toLowerCase();
  const countryNeedle = input.countryName.toLowerCase();
  const localVendors = approvedVendors.filter((v) => {
    const c = v.city.toLowerCase();
    return c.includes(cityNeedle) || c.includes(regionNeedle) || c.includes(countryNeedle);
  });
  const vendors = (localVendors.length > 0 ? localVendors : approvedVendors.slice(0, 4)).map((v) => ({
    id: v.id,
    companyName: v.companyName,
    city: v.city,
    rating: v.rating,
    leadDays: v.leadDays,
    warrantyYears: v.warrantyYears,
  }));

  return (
    <CityHubView
      model={{
        countryCode: input.countryCode,
        countryName: input.countryName,
        stateCode: input.stateCode,
        stateName: input.stateName,
        stateSlug: input.stateSlug,
        cityName: input.cityName,
        citySlug: input.citySlug,
        postalCode: input.postalCode,
        streetAddress: input.streetAddress,
        telephone: input.telephone,
        currency: input.currency,
        lowPrice: input.lowPrice,
        highPrice: input.highPrice,
        zones: zoneRes.zones,
        zoneSource: zoneRes.source,
        activeNeighborhoodSlug: input.activeNeighborhoodSlug,
        activeLocality: input.activeLocality,
        canonicalPath: input.canonicalPath,
        vendors,
        guides: guides.map((g) => ({ slug: g.slug, title: g.title })),
      }}
    />
  );
}
