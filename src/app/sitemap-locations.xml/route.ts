import { NextResponse } from "next/server";
import { State } from "country-state-city";
import { prisma } from "@/lib/prisma";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import {
  CORE_SEO_COUNTRIES,
  doesVendorServeCityDirectly,
  isLocationIndexReady,
  matchLocationGuides,
  resolveCanonicalStateSlug,
} from "@/lib/seoEngine/locationBlogMatcher";
import { findCountry, toGeoSlug } from "@/lib/geo/worldGeo";

export const dynamic = "force-dynamic";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl;
  const today = new Date().toISOString().split("T")[0];

  const [cachedCities, approvedVendors, guideSummaries] = await Promise.all([
    prisma.geoZoneCache
      .findMany({
        select: { countryCode: true, stateCode: true, citySlug: true, cityName: true },
        take: 15000,
      })
      .catch(() => []),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        select: {
          countryCode: true,
          stateCode: true,
          city: true,
          serviceAreas: { select: { countryCode: true, stateCode: true, citySlug: true, cityName: true } },
        },
        take: 200,
      })
      .catch(() => []),
    listPublishedGuideSummaries().catch(() => []),
  ]);

  const urlSet = new Set<string>();

  // 1. All curated Tier-1 metro hubs
  for (const hub of GLOBAL_CITY_HUBS) {
    urlSet.add(`${baseUrl}/prefab-rooms/${hub.slug}`);
  }

  // 2. Index-ready states (using canonical state.slug — never numeric/raw stateCode)
  const allStates = State.getAllStates();
  for (const st of allStates) {
    const cc = st.countryCode.toUpperCase();
    const stateSlug = toGeoSlug(st.name);
    const hasCurated = GLOBAL_CITY_HUBS.some(
      (h) =>
        h.country.toUpperCase() === cc &&
        (h.regionCode.toUpperCase() === st.isoCode.toUpperCase() || toGeoSlug(h.region) === stateSlug)
    );
    const hasVendor = approvedVendors.some(
      (v) =>
        String(v.countryCode || "").toUpperCase() === cc &&
        (String(v.stateCode || "").toUpperCase() === st.isoCode.toUpperCase() ||
          (v.serviceAreas || []).some(
            (sa) =>
              String(sa.countryCode || "").toUpperCase() === cc &&
              String(sa.stateCode || "").toUpperCase() === st.isoCode.toUpperCase()
          ))
    );
    const country = findCountry(cc);
    const stateBlogs =
      !CORE_SEO_COUNTRIES.has(cc) && !hasCurated && !hasVendor
        ? matchLocationGuides(
            {
              countryCode: cc,
              countryName: country?.name || cc,
              stateCode: st.isoCode,
              stateName: st.name,
              stateSlug,
              cityName: "",
              citySlug: "",
            },
            guideSummaries
          ).cityOrStateMatchedCount
        : 0;

    if (CORE_SEO_COUNTRIES.has(cc) || hasCurated || hasVendor || stateBlogs > 0) {
      urlSet.add(`${baseUrl}/prefab-rooms/${cc.toLowerCase()}/${stateSlug}`);
    }
    if (urlSet.size >= 25000) break;
  }

  // 3. Cached cities ONLY when index-ready (curated, >=1 direct vendor, or >=3 city blogs) using canonical state.slug
  for (const ct of cachedCities) {
    const cc = ct.countryCode.toUpperCase();
    const country = findCountry(cc);
    const stateInfo = resolveCanonicalStateSlug(cc, ct.stateCode);
    if (!country || !stateInfo) continue;

    const citySlug = toGeoSlug(ct.citySlug || ct.cityName);
    const isCuratedHub = GLOBAL_CITY_HUBS.some(
      (h) => h.country.toUpperCase() === cc && (h.slug === citySlug || toGeoSlug(h.city) === citySlug)
    );
    if (isCuratedHub) continue;

    const directVendorCount = approvedVendors.filter((v) =>
      doesVendorServeCityDirectly(v, {
        countryCode: cc,
        stateCode: stateInfo.stateCode,
        stateName: stateInfo.stateName,
        citySlug,
        cityName: ct.cityName,
      })
    ).length;

    const matched = matchLocationGuides(
      {
        countryCode: cc,
        countryName: country.name,
        stateCode: stateInfo.stateCode,
        stateName: stateInfo.stateName,
        stateSlug: stateInfo.stateSlug,
        cityName: ct.cityName,
        citySlug,
      },
      guideSummaries
    );

    if (
      isLocationIndexReady({
        isCuratedHub: false,
        directVendorCount,
        cityBlogCount: matched.cityMatchedCount,
      })
    ) {
      urlSet.add(`${baseUrl}/prefab-rooms/${cc.toLowerCase()}/${stateInfo.stateSlug}/${citySlug}`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(urlSet)
  .map(
    (u) => `  <url><loc>${escXml(u)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.65</priority></url>`
  )
  .join("\n")}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
