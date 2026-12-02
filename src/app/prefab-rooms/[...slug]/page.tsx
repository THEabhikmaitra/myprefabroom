import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, Globe2, MapPin, Search } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import { getCitiesForState, getStatesForCountry } from "@/lib/geo/worldGeo";
import { resolveGeoPathSegments } from "@/lib/geo/resolveGeoPath";
import { getNeighborhoodsForCity } from "@/lib/geo/zoneLookup";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { CityHubView, type CityVendorListing } from "@/components/geo/CityHubView";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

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
  const resolved = resolveGeoPathSegments(params.slug || []);
  if (!resolved) return { title: "Location Not Found" };

  const slugParam = encodeURIComponent((params.slug || []).map((s) => decodeURIComponent(s)).join("/"));
  const ogImg = `/api/og-image?kind=location&slug=${slugParam}`;

  if (resolved.kind === "country") {
    const raw = `Prefab Rooms & Studios in ${resolved.country.name}`;
    return {
      title: raw.length <= 48 ? raw : { absolute: `${raw} | MyPrefabRoom`.slice(0, 64) },
      description: `Compare prefab cabins, backyard offices & home builders across all states and cities in ${resolved.country.name} (${resolved.country.currency}).`,
      alternates: {
        canonical: resolved.canonicalPath,
        languages: buildHreflangLanguages(resolved.canonicalPath, { detectedCountry: resolved.country.code }),
      },
      openGraph: {
        title: `Prefab Rooms in ${resolved.country.name} | MyPrefabRoom`,
        type: "website",
        url: resolved.canonicalPath,
        images: [{ url: ogImg, width: 1200, height: 630, alt: `Prefab Rooms in ${resolved.country.name}` }],
      },
      other: {
        "geo.region": resolved.country.code,
        "geo.placename": resolved.country.name,
        ...(resolved.country.lat || resolved.country.lng
          ? {
              "geo.position": `${resolved.country.lat};${resolved.country.lng}`,
              ICBM: `${resolved.country.lat}, ${resolved.country.lng}`,
            }
          : {}),
      },
    };
  }

  if (resolved.kind === "state") {
    const raw = `Prefab Rooms in ${resolved.state.name}, ${resolved.country.code}`;
    return {
      title: raw.length <= 48 ? raw : { absolute: `${raw} | MyPrefabRoom`.slice(0, 64) },
      description: `Explore prefab room pricing, local builders & weather-ready cabin setups across every city in ${resolved.state.name}, ${resolved.country.name}.`,
      alternates: {
        canonical: resolved.canonicalPath,
        languages: buildHreflangLanguages(resolved.canonicalPath, { detectedCountry: resolved.country.code }),
      },
      openGraph: {
        title: `Prefab Rooms in ${resolved.state.name}, ${resolved.country.name}`,
        type: "website",
        url: resolved.canonicalPath,
        images: [{ url: ogImg, width: 1200, height: 630, alt: `Prefab Rooms in ${resolved.state.name}` }],
      },
      other: {
        "geo.region": `${resolved.country.code}-${resolved.state.code}`,
        "geo.placename": `${resolved.state.name}, ${resolved.country.name}`,
        ...(resolved.state.lat || resolved.state.lng
          ? {
              "geo.position": `${resolved.state.lat};${resolved.state.lng}`,
              ICBM: `${resolved.state.lat}, ${resolved.state.lng}`,
            }
          : {}),
      },
    };
  }

  const focusPlace = resolved.cityName;
  const otherMeta: Record<string, string> = {
    "geo.region": `${resolved.country.code}-${resolved.state.code}`,
    "geo.placename": `${focusPlace}, ${resolved.state.name}, ${resolved.country.name}`,
    "og:locality": focusPlace,
    "og:region": resolved.state.name,
    "og:country-name": resolved.country.name,
  };
  if (resolved.lat || resolved.lng) {
    otherMeta["geo.position"] = `${resolved.lat.toFixed(4)};${resolved.lng.toFixed(4)}`;
    otherMeta["ICBM"] = `${resolved.lat.toFixed(4)}, ${resolved.lng.toFixed(4)}`;
  }

  const conciseCityTitle = `Prefab Rooms in ${focusPlace}, ${resolved.state.code || resolved.country.code} | MyPrefabRoom`;
  const finalCityTitle: Metadata["title"] =
    conciseCityTitle.length <= 64
      ? { absolute: conciseCityTitle }
      : { absolute: `Prefab Rooms in ${focusPlace} | MyPrefabRoom`.slice(0, 64) };

  return {
    title: finalCityTitle,
    description: `Real local pricing, delivery street advice, weather care & verified builders for prefab rooms in ${focusPlace}, ${resolved.state.name} (${resolved.country.name}).`,
    alternates: {
      canonical: resolved.canonicalPath,
      languages: buildHreflangLanguages(resolved.canonicalPath, { detectedCountry: resolved.country.code }),
    },
    openGraph: {
      title: `Prefab Rooms & Local Builders in ${focusPlace} | MyPrefabRoom`,
      description: `Compare costs, crane vs walk-in kits & local makers serving ${focusPlace}, ${resolved.country.name}.`,
      type: "website",
      url: resolved.canonicalPath,
      images: [{ url: ogImg, width: 1200, height: 630, alt: `Prefab Rooms in ${focusPlace}` }],
    },
    other: otherMeta,
  };
}

export default async function GlobalGeoCatchAllPage({
  params,
  searchParams,
}: {
  params: { slug: string[] };
  searchParams?: { neighborhood?: string; locality?: string; q?: string };
}) {
  const resolved = resolveGeoPathSegments(params.slug || []);
  if (!resolved) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");

  if (resolved.kind === "country") {
    const { country } = resolved;
    const states = getStatesForCountry(country.code);
    const featured = GLOBAL_CITY_HUBS.filter((h) => h.country === country.code);
    const pageUrl = `${siteUrl}${resolved.canonicalPath}`;

    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: `Prefab Rooms & Modular Studios in ${country.name}`,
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
            <Link title="Global Prefab Locations Directory" href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
              Global Locations
            </Link>
            <span>/</span>
            <span className="font-bold text-slate-900">{country.name}</span>
          </nav>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <Globe2 className="w-3.5 h-3.5" />
              <span>
                {country.flag} {country.name} ({country.code}) • Currency: {country.currency} • +{country.phonecode}
              </span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Prefab Rooms &amp; Modular Studios in {country.name}
            </h1>
            <p className="text-sm text-slate-700 max-w-2xl">
              Select any State or Province below to view local pricing, street access tips, weather care checklists, and builders across {country.name}.
            </p>
          </div>

          {featured.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">Featured Regional Hubs</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {featured.map((hub) => (
                  <Link title={`Prefab Rooms & Builders in ${hub.city}`}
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
                <Link title={`Prefab Rooms in ${st.name}, ${country.name}`}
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

  if (resolved.kind === "state") {
    const { country, state } = resolved;
    const q = (searchParams?.q || "").trim().toLowerCase();
    const allCities = getCitiesForState(country.code, state.code);
    const filteredCities = (q
      ? allCities.filter((c) => c.name.toLowerCase().includes(q))
      : allCities
    ).slice(0, 300);

    const pageUrl = `${siteUrl}${resolved.canonicalPath}`;
    const schema = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebPage",
          "@id": `${pageUrl}#webpage`,
          url: pageUrl,
          name: `Prefab Rooms & Cabins in ${state.name}, ${country.name}`,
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
            <Link title="Global Prefab Locations Directory" href="/prefab-rooms" className="hover:text-emerald-700 font-semibold">
              Global Locations
            </Link>
            <span>/</span>
            <Link title={`Prefab Rooms in ${country.name}`} href={`/prefab-rooms/${country.code.toLowerCase()}`} className="hover:text-emerald-700 font-semibold">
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
              Pick any city or town in {state.name} for neighborhood delivery advice, local weather care tips, and regional prefab builders.
            </p>
          </div>

          <form
            action={resolved.canonicalPath}
            method="get"
            toolname="filter_region_prefab_cities"
            tooldescription={`Filter supported prefab delivery and pricing cities within ${state.name}.`}
            toolautosubmit=""
            className="flex flex-wrap gap-2 bg-white border border-slate-200 rounded-2xl p-3"
          >
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                name="q"
                defaultValue={searchParams?.q || ""}
                placeholder={`Filter cities in ${state.name}...`}
                aria-label={`Filter cities in ${state.name}`}
                toolparamdescription={`City or locality search query inside ${state.name}.`}
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs text-slate-900 placeholder-slate-500"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold">
              Filter Cities
            </button>
          </form>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 text-xs">
            {filteredCities.map((ct) => (
              <Link title={`Prefab Rooms in ${ct.name}`}
                key={`${ct.slug}-${ct.lat}`}
                href={`${resolved.canonicalPath}/${ct.slug}`}
                className="p-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50 flex items-center justify-between gap-2 transition"
              >
                <span className="font-bold text-slate-900 truncate">{ct.name}</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              </Link>
            ))}
          </div>
          {allCities.length > 300 && !q && (
            <p className="text-xs text-slate-600">
              Showing first 300 of {allCities.length} cities. Use the search box above to jump to any city in {state.name}.
            </p>
          )}
        </main>
        <SiteFooter />
      </div>
    );
  }

  // City / Neighborhood / Locality Hub
  const targetGuideGeo = resolved.country.code === "GB" ? "UK" : resolved.country.code;
  const activeNeighborhoodSlug =
    (resolved.kind === "city" ? resolved.neighborhoodSeg : undefined) || searchParams?.neighborhood;
  const activeLocality =
    (resolved.kind === "city" ? resolved.localitySeg : undefined) || searchParams?.locality;

  const [zoneRes, approvedVendors, geoGuides, globalGuides] = await Promise.all([
    getNeighborhoodsForCity({
      countryCode: resolved.country.code,
      stateCode: resolved.state.code,
      citySlug: resolved.citySlug,
      cityName: resolved.cityName,
      lat: resolved.lat,
      lng: resolved.lng,
    }),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        include: { serviceAreas: true },
        orderBy: [{ isSponsored: "desc" }, { rating: "desc" }, { warrantyYears: "desc" }],
        take: 40,
      })
      .catch(() => []),
    listPublishedGuides(targetGuideGeo).catch(() => []),
    listPublishedGuides("GLOBAL").catch(() => []),
  ]);

  const guides = [
    ...geoGuides,
    ...globalGuides.filter((g) => !geoGuides.some((x) => x.slug === g.slug)),
  ];

  const cityNeedle = resolved.cityName.toLowerCase().replace(" ncr", "");
  const stateNeedle = resolved.state.name.toLowerCase();
  const countryNeedle = resolved.country.name.toLowerCase();

  // Match vendors explicitly serving this city via VendorServiceArea OR matching HQ city/state/country
  const directVendors = approvedVendors.filter((v) => {
    const areaMatch = (v.serviceAreas || []).some(
      (sa) =>
        sa.countryCode.toUpperCase() === resolved.country.code &&
        (sa.citySlug === resolved.citySlug || sa.cityName.toLowerCase().includes(cityNeedle))
    );
    if (areaMatch) return true;
    const hqCity = v.city.toLowerCase();
    return (
      hqCity.includes(cityNeedle) ||
      v.countryCode?.toUpperCase() === resolved.country.code ||
      hqCity.includes(stateNeedle) ||
      hqCity.includes(countryNeedle)
    );
  });

  const displayVendors: CityVendorListing[] = (directVendors.length > 0 ? directVendors : []).map((v) => ({
    id: v.id,
    companyName: v.companyName,
    logoUrl: v.logoUrl || null,
    city: v.city,
    countryCode: v.countryCode,
    stateCode: v.stateCode,
    streetAddress: v.streetAddress,
    postalCode: v.postalCode,
    phone: v.phone,
    websiteUrl: v.websiteUrl,
    tagline: v.tagline,
    gstin: v.gstin,
    rating: v.rating,
    leadDays: v.leadDays,
    warrantyYears: v.warrantyYears,
    serviceAreas: v.serviceAreas?.map((sa) => ({
      cityName: sa.cityName,
      neighborhood: sa.neighborhood,
      locality: sa.locality,
    })),
  }));

  const nearbyCities = getCitiesForState(resolved.country.code, resolved.state.code)
    .filter((c) => c.slug !== resolved.citySlug)
    .slice(0, 12)
    .map((c) => ({ name: c.name, slug: c.slug }));

  return (
    <CityHubView
      model={{
        countryCode: resolved.country.code,
        countryName: resolved.country.name,
        stateCode: resolved.state.code,
        stateName: resolved.state.name,
        stateSlug: resolved.state.slug,
        cityName: resolved.cityName,
        citySlug: resolved.citySlug,
        postalCode: resolved.postalCode,
        streetAddress: resolved.streetAddress,
        telephone: resolved.telephone,
        currency: resolved.currency,
        lowPrice: resolved.lowPrice,
        highPrice: resolved.highPrice,
        lat: resolved.lat,
        lng: resolved.lng,
        zones: zoneRes.zones,
        zoneSource: zoneRes.source,
        activeNeighborhoodSlug,
        activeLocality,
        canonicalPath: resolved.canonicalPath,
        vendors: displayVendors,
        nearbyCities,
        guides: guides.map((g) => ({ slug: g.slug, title: g.title })),
      }}
    />
  );
}
