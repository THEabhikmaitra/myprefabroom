import { NextResponse } from "next/server";
import { State } from "country-state-city";
import { prisma } from "@/lib/prisma";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import {
  countLocationGuideMatches,
  doesVendorServeCityDirectly,
  isLocationIndexReady,
  prepareLocationGuideIndex,
  resolveCanonicalStateSlug,
} from "@/lib/seoEngine/locationBlogMatcher";
import { findCountry, toGeoSlug } from "@/lib/geo/worldGeo";

export const dynamic = "force-dynamic";

const SITEMAP_CACHE_TTL_MS = 5 * 60 * 1000;
let _cachedXml: { value: string; expiresAt: number } | null = null;
let _inFlightXml: Promise<string> | null = null;

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function buildLocationsSitemapXml(): Promise<string> {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl;
  const stableRevision = "2026-12-05";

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

  const guideIndex = prepareLocationGuideIndex(guideSummaries);
  const urlSet = new Set<string>();

  // Pre-index curated metro hubs & approved vendor states for O(1) membership lookups
  const curatedStateKeys = new Set<string>();
  const curatedCityKeys = new Set<string>();
  for (const hub of GLOBAL_CITY_HUBS) {
    const hcc = hub.country.toUpperCase();
    curatedStateKeys.add(`${hcc}:${hub.regionCode.toUpperCase()}`);
    curatedStateKeys.add(`${hcc}:${toGeoSlug(hub.region)}`);
    curatedCityKeys.add(`${hcc}:${hub.slug}`);
    curatedCityKeys.add(`${hcc}:${toGeoSlug(hub.city)}`);
    urlSet.add(`${baseUrl}/prefab-rooms/${hub.slug}`);
    for (const z of hub.zones || []) {
      if (z.slug) {
        urlSet.add(`${baseUrl}/prefab-rooms/${hub.slug}/${z.slug}`);
      }
    }
  }

  const vendorStateKeys = new Set<string>();
  for (const v of approvedVendors) {
    const vcc = String(v.countryCode || "").toUpperCase();
    const vsc = String(v.stateCode || "").toUpperCase();
    if (vcc && vsc) vendorStateKeys.add(`${vcc}:${vsc}`);
    for (const sa of v.serviceAreas || []) {
      const scc = String(sa.countryCode || "").toUpperCase();
      const ssc = String(sa.stateCode || "").toUpperCase();
      if (scc && ssc) vendorStateKeys.add(`${scc}:${ssc}`);
    }
  }

  const countryMemo = new Map<string, ReturnType<typeof findCountry>>();
  const getCountryMemo = (cc: string) => {
    if (!countryMemo.has(cc)) countryMemo.set(cc, findCountry(cc));
    return countryMemo.get(cc)!;
  };
  const stateMemo = new Map<string, ReturnType<typeof resolveCanonicalStateSlug>>();
  const getStateMemo = (cc: string, sc: string) => {
    const k = `${cc}:${sc}`;
    if (!stateMemo.has(k)) stateMemo.set(k, resolveCanonicalStateSlug(cc, sc));
    return stateMemo.get(k)!;
  };

  // 2. Index-ready states (using canonical state.slug — never numeric/raw stateCode)
  const allStates = State.getAllStates();
  for (const st of allStates) {
    const cc = st.countryCode.toUpperCase();
    const iso = st.isoCode.toUpperCase();
    const stateSlug = toGeoSlug(st.name);
    const hasCurated = curatedStateKeys.has(`${cc}:${iso}`) || curatedStateKeys.has(`${cc}:${stateSlug}`);
    const hasVendor = vendorStateKeys.has(`${cc}:${iso}`);

    let includeState = hasCurated || hasVendor;
    if (!includeState) {
      const country = getCountryMemo(cc);
      const counts = countLocationGuideMatches(
        {
          countryCode: cc,
          countryName: country?.name || cc,
          stateCode: st.isoCode,
          stateName: st.name,
          stateSlug,
          cityName: "",
          citySlug: "",
        },
        guideIndex
      );
      includeState = counts.cityOrStateMatchedCount > 0;
    }

    if (includeState) {
      urlSet.add(`${baseUrl}/prefab-rooms/${cc.toLowerCase()}/${stateSlug}`);
    }
    if (urlSet.size >= 25000) break;
  }

  // 3. Cached cities ONLY when index-ready (curated, >=1 direct vendor, or >=3 city blogs) using canonical state.slug
  for (const ct of cachedCities) {
    const cc = ct.countryCode.toUpperCase();
    const country = getCountryMemo(cc);
    const stateInfo = getStateMemo(cc, ct.stateCode);
    if (!country || !stateInfo) continue;

    const citySlug = toGeoSlug(ct.citySlug || ct.cityName);
    if (curatedCityKeys.has(`${cc}:${citySlug}`) || curatedCityKeys.has(`${cc}:${toGeoSlug(ct.cityName)}`)) {
      continue;
    }

    const directVendorCount = approvedVendors.filter((v) =>
      doesVendorServeCityDirectly(v, {
        countryCode: cc,
        stateCode: stateInfo.stateCode,
        stateName: stateInfo.stateName,
        citySlug,
        cityName: ct.cityName,
      })
    ).length;

    const counts = countLocationGuideMatches(
      {
        countryCode: cc,
        countryName: country.name,
        stateCode: stateInfo.stateCode,
        stateName: stateInfo.stateName,
        stateSlug: stateInfo.stateSlug,
        cityName: ct.cityName,
        citySlug,
      },
      guideIndex
    );

    if (
      isLocationIndexReady({
        isCuratedHub: false,
        directVendorCount,
        cityBlogCount: counts.cityMatchedCount,
      })
    ) {
      urlSet.add(`${baseUrl}/prefab-rooms/${cc.toLowerCase()}/${stateInfo.stateSlug}/${citySlug}`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Array.from(urlSet)
  .map(
    (u) => `  <url><loc>${escXml(u)}</loc><lastmod>${stableRevision}</lastmod><changefreq>weekly</changefreq><priority>0.65</priority></url>`
  )
  .join("\n")}
</urlset>`;
}

export async function GET() {
  const now = Date.now();
  let xml: string;
  if (_cachedXml && _cachedXml.expiresAt > now) {
    xml = _cachedXml.value;
  } else {
    if (!_inFlightXml) {
      _inFlightXml = buildLocationsSitemapXml().then((built) => {
        _cachedXml = { value: built, expiresAt: Date.now() + SITEMAP_CACHE_TTL_MS };
        return built;
      });
    }
    try {
      xml = await _inFlightXml;
    } finally {
      _inFlightXml = null;
    }
  }

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
