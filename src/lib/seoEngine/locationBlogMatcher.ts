import { findCountry, findState, toGeoSlug } from "@/lib/geo/worldGeo";
import { GLOBAL_CITY_HUBS } from "./regionalHubs";
import { slugifySeo } from "./complianceScorer";
import type { SeoGeoTarget, SeoIntentType } from "./types";

export interface LocationMatchInput {
  countryCode: string;
  countryName: string;
  stateCode?: string;
  stateName: string;
  stateSlug: string;
  cityName: string;
  citySlug: string;
}

export interface GuideMatchCandidate {
  slug: string;
  title: string;
  keyword: string;
  targetGeo?: string | null;
  metaDesc?: string;
  pushedLiveAt?: string | null;
  reviewedAt?: string | null;
}

export type GuideMatchScope = "city" | "state" | "country" | "global";

export interface RankedLocationGuide<T extends GuideMatchCandidate> {
  guide: T;
  scope: GuideMatchScope;
  score: number;
}

export interface MatchedLocationGuidesResult<T extends GuideMatchCandidate> {
  ranked: RankedLocationGuide<T>[];
  cityMatchedCount: number;
  cityOrStateMatchedCount: number;
  countryMatchedCount: number;
}

export interface RecommendedLocationTopic {
  keyword: string;
  slug: string;
  targetGeo: SeoGeoTarget;
  intent: SeoIntentType;
  clusterRole: "SPOKE_LOCAL";
  publishTier: number;
  priority: number;
  notes: string;
}

export interface LocationGapEntry {
  key: string;
  canonicalPath: string;
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string;
  stateSlug: string;
  cityName: string;
  citySlug: string;
  isCurated: boolean;
  zoneSource: string;
  directVendorCount: number;
  cityBlogCount: number;
  regionalBlogCount: number;
  queuedBlogCount: number;
  missingBlogsNeeded: number;
  indexReady: boolean;
  priorityScore: number;
  recommendedTopics: RecommendedLocationTopic[];
}

export const CORE_SEO_COUNTRIES = new Set(["IN", "US", "GB", "AU", "CA", "AE", "SG", "NZ", "DE", "FR"]);

const GENERIC_GEO_TOKENS = new Set([
  "city",
  "town",
  "county",
  "district",
  "region",
  "state",
  "province",
  "north",
  "south",
  "east",
  "west",
  "central",
  "new",
]);

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsWholePhrase(haystackNorm: string, needleNorm: string): boolean {
  if (!needleNorm || needleNorm.length < 3 || GENERIC_GEO_TOKENS.has(needleNorm)) {
    return false;
  }
  const re = new RegExp(`(?:^|\\s)${escapeRegExp(needleNorm)}(?:$|\\s)`);
  return re.test(haystackNorm);
}

/** Resolve SeoGeoTarget bucket supported by the SEO pipeline for a country code. */
export function toSeoGeoTarget(countryCode: string): SeoGeoTarget {
  const cc = countryCode.toUpperCase();
  if (cc === "GB" || cc === "UK") return "UK";
  if (cc === "IN") return "IN";
  if (cc === "US") return "US";
  if (cc === "AU") return "AU";
  return "GLOBAL";
}

/** Rank published guides by city, state, country, and global relevance for a location page. */
export function matchLocationGuides<T extends GuideMatchCandidate>(
  loc: LocationMatchInput,
  guides: T[]
): MatchedLocationGuidesResult<T> {
  const cc = loc.countryCode.toUpperCase();
  const expectedTargetGeo = toSeoGeoTarget(cc);
  const countryNorm = normalizeText(loc.countryName);
  const stateNorm = normalizeText(loc.stateName);
  const stateSlugNorm = normalizeText(loc.stateSlug);
  const cityNorm = normalizeText(loc.cityName.replace(/\bncr\b/i, ""));
  const citySlugNorm = normalizeText(loc.citySlug);

  // Alternate city aliases where common naming differs from official slug
  const cityAliases = new Set([cityNorm, citySlugNorm].filter((s) => s.length >= 3));
  if (citySlugNorm === "bengaluru") cityAliases.add("bangalore");
  if (citySlugNorm === "delhi-ncr") {
    cityAliases.add("delhi");
    cityAliases.add("new delhi");
    cityAliases.add("ncr");
  }

  let cityMatchedCount = 0;
  let cityOrStateMatchedCount = 0;
  let countryMatchedCount = 0;

  const ranked: RankedLocationGuide<T>[] = guides.map((guide) => {
    const slugNorm = normalizeText(guide.slug);
    const titleKeyNorm = normalizeText(`${guide.title} ${guide.keyword}`);
    const combinedNorm = `${slugNorm} ${titleKeyNorm}`.trim();
    const gGeo = String(guide.targetGeo || "GLOBAL").toUpperCase();

    const cityMatches = Array.from(cityAliases).some((alias) => containsWholePhrase(combinedNorm, alias));
    const guideMentionsCountry =
      (countryNorm.length >= 4 && containsWholePhrase(combinedNorm, countryNorm)) ||
      (cc === "US" && containsWholePhrase(combinedNorm, "united states")) ||
      (cc === "US" && containsWholePhrase(combinedNorm, "usa")) ||
      (cc === "GB" && containsWholePhrase(combinedNorm, "uk"));

    const compatibleGeo =
      gGeo === expectedTargetGeo ||
      (expectedTargetGeo === "GLOBAL" && (gGeo === "GLOBAL" || guideMentionsCountry)) ||
      (gGeo === "GLOBAL" && guideMentionsCountry);

    const stateMatches =
      compatibleGeo &&
      (containsWholePhrase(combinedNorm, stateNorm) || containsWholePhrase(combinedNorm, stateSlugNorm));

    const countryMatches =
      (expectedTargetGeo !== "GLOBAL" && gGeo === expectedTargetGeo) || guideMentionsCountry;

    let scope: GuideMatchScope = "global";
    let score = gGeo === "GLOBAL" ? 2 : 0;

    if (cityMatches) {
      scope = "city";
      score = 100 + (compatibleGeo ? 10 : 0);
      cityMatchedCount += 1;
      cityOrStateMatchedCount += 1;
      countryMatchedCount += 1;
    } else if (stateMatches) {
      scope = "state";
      score = 45;
      cityOrStateMatchedCount += 1;
      countryMatchedCount += 1;
    } else if (countryMatches) {
      scope = "country";
      score = 18;
      countryMatchedCount += 1;
    }

    return { guide, scope, score };
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const da = new Date(a.guide.pushedLiveAt || a.guide.reviewedAt || 0).getTime();
    const db = new Date(b.guide.pushedLiveAt || b.guide.reviewedAt || 0).getTime();
    return db - da;
  });

  return {
    ranked,
    cityMatchedCount,
    cityOrStateMatchedCount,
    countryMatchedCount,
  };
}

/** Check whether a city hub has earned indexability via curated status, direct vendors, or >=3 local blogs. */
export function isLocationIndexReady(input: {
  isCuratedHub: boolean;
  directVendorCount: number;
  cityBlogCount: number;
}): boolean {
  return Boolean(input.isCuratedHub || input.directVendorCount > 0 || input.cityBlogCount >= 3);
}

/** Build 3 localized blog topic briefs guaranteed to pass topic validation and match back to this city. */
export function buildRecommendedTopicsForLocation(loc: {
  countryCode: string;
  countryName: string;
  stateName: string;
  cityName: string;
  citySlug: string;
  isCurated?: boolean;
}): RecommendedLocationTopic[] {
  const cc = loc.countryCode.toLowerCase();
  const targetGeo = toSeoGeoTarget(loc.countryCode);
  const place = `${loc.cityName}, ${loc.stateName}, ${loc.countryName}`;
  const basePriority = loc.isCurated ? 95 : 85;
  const specs: Array<{ intent: SeoIntentType; suffix: string; keyword: string; priority: number }> = [
    {
      intent: "COST",
      suffix: "cost-price",
      keyword: `prefab room cost and turnkey price in ${loc.cityName} ${loc.stateName} ${loc.countryName}`,
      priority: basePriority,
    },
    {
      intent: "PERMIT",
      suffix: "permits-zoning",
      keyword: `prefab backyard room permits and zoning rules in ${loc.cityName} ${loc.stateName}`,
      priority: basePriority - 1,
    },
    {
      intent: "GUIDE",
      suffix: "delivery-weather-guide",
      keyword: `prefab cabin crane delivery and weather guide in ${loc.cityName} ${loc.countryName}`,
      priority: basePriority - 2,
    },
  ];

  return specs.map((s) => ({
    keyword: s.keyword,
    slug: slugifySeo(`prefab-room-${cc}-${loc.citySlug}-${s.suffix}`),
    targetGeo,
    intent: s.intent,
    clusterRole: "SPOKE_LOCAL",
    publishTier: 2,
    priority: s.priority,
    notes: `location-gap:${loc.countryCode.toUpperCase()}:${loc.citySlug} (${place})`,
  }));
}

/** Resolve canonical state slug from a countryCode and stateCode/stateName string. */
export function resolveCanonicalStateSlug(countryCode: string, stateCodeOrName: string): {
  stateCode: string;
  stateName: string;
  stateSlug: string;
} | null {
  const state = findState(countryCode, stateCodeOrName);
  if (!state) return null;
  return { stateCode: state.code, stateName: state.name, stateSlug: state.slug };
}

/** Check whether an approved vendor directly serves or operates in a given city/state. */
export function doesVendorServeCityDirectly(
  vendor: {
    countryCode?: string | null;
    stateCode?: string | null;
    city?: string | null;
    serviceAreas?: Array<{ countryCode?: string | null; stateCode?: string | null; citySlug?: string | null; cityName?: string | null }>;
  },
  loc: { countryCode: string; stateCode: string; stateName: string; citySlug: string; cityName: string }
): boolean {
  const cc = loc.countryCode.toUpperCase();
  const cityNeedle = loc.cityName.toLowerCase().replace(" ncr", "").trim();
  const areaMatch = (vendor.serviceAreas || []).some(
    (sa) =>
      String(sa.countryCode || "").toUpperCase() === cc &&
      (toGeoSlug(String(sa.citySlug || "")) === loc.citySlug ||
        String(sa.cityName || "").toLowerCase().includes(cityNeedle))
  );
  if (areaMatch) return true;

  if (String(vendor.countryCode || "").toUpperCase() === cc) {
    const hq = String(vendor.city || "").toLowerCase();
    if (hq.includes(cityNeedle)) return true;
  }
  return false;
}

/** Compute sorted Location Content Gaps combining curated hubs, GeoZoneCache visits, vendors, blogs, and queue items. */
export function computeLocationContentGaps(input: {
  cachedCities: Array<{
    countryCode: string;
    stateCode: string;
    citySlug: string;
    cityName: string;
    source: string;
  }>;
  approvedVendors: Array<{
    countryCode?: string | null;
    stateCode?: string | null;
    city?: string | null;
    serviceAreas?: Array<{ countryCode?: string | null; stateCode?: string | null; citySlug?: string | null; cityName?: string | null }>;
  }>;
  publishedGuides: GuideMatchCandidate[];
  queuedTopics: Array<{ keyword: string; slug: string; status: string; notes?: string | null }>;
}): LocationGapEntry[] {
  const locMap = new Map<
    string,
    {
      canonicalPath: string;
      countryCode: string;
      countryName: string;
      stateCode: string;
      stateName: string;
      stateSlug: string;
      cityName: string;
      citySlug: string;
      isCurated: boolean;
      zoneSource: string;
    }
  >();

  // 1. Seed all curated primary metro hubs
  for (const hub of GLOBAL_CITY_HUBS) {
    const cc = hub.country.toUpperCase();
    const state = findState(cc, hub.region) || findState(cc, hub.regionCode);
    const stateSlug = state?.slug || toGeoSlug(hub.region);
    const key = `${cc}:${stateSlug}:${hub.slug}`;
    locMap.set(key, {
      canonicalPath: `/prefab-rooms/${hub.slug}`,
      countryCode: cc,
      countryName: hub.countryName,
      stateCode: state?.code || hub.regionCode,
      stateName: state?.name || hub.region,
      stateSlug,
      cityName: hub.city,
      citySlug: hub.slug,
      isCurated: true,
      zoneSource: "curated",
    });
  }

  // 2. Merge crawled/visited locations cached in GeoZoneCache
  for (const row of input.cachedCities) {
    const cc = row.countryCode.toUpperCase();
    const country = findCountry(cc);
    if (!country) continue;
    const stateInfo = resolveCanonicalStateSlug(cc, row.stateCode);
    const stateSlug = stateInfo?.stateSlug || toGeoSlug(row.stateCode);
    const citySlug = toGeoSlug(row.citySlug || row.cityName);
    const key = `${cc}:${stateSlug}:${citySlug}`;
    const existing = locMap.get(key);
    if (existing) {
      if (row.source === "osm" && existing.zoneSource === "baseline") {
        existing.zoneSource = "osm";
      }
      continue;
    }
    const curatedSameCity = GLOBAL_CITY_HUBS.find(
      (h) => h.country.toUpperCase() === cc && (h.slug === citySlug || toGeoSlug(h.city) === citySlug)
    );
    if (curatedSameCity) continue;

    locMap.set(key, {
      canonicalPath: `/prefab-rooms/${cc.toLowerCase()}/${stateSlug}/${citySlug}`,
      countryCode: cc,
      countryName: country.name,
      stateCode: stateInfo?.stateCode || row.stateCode,
      stateName: stateInfo?.stateName || row.stateCode,
      stateSlug,
      cityName: row.cityName,
      citySlug,
      isCurated: false,
      zoneSource: row.source || "baseline",
    });
  }

  const activeQueue = input.queuedTopics.filter(
    (q) => q.status === "QUEUED" || q.status === "GENERATING"
  );

  const gaps: LocationGapEntry[] = [];
  for (const [key, loc] of Array.from(locMap.entries())) {
    const directVendorCount = input.approvedVendors.filter((v) =>
      doesVendorServeCityDirectly(v, loc)
    ).length;

    const match = matchLocationGuides(loc, input.publishedGuides);
    const cityBlogCount = match.cityMatchedCount;
    const regionalBlogCount = match.countryMatchedCount;

    const cityNeedle = normalizeText(loc.cityName.replace(/\bncr\b/i, ""));
    const queuedBlogCount = activeQueue.filter((q) => {
      const n = normalizeText(`${q.keyword} ${q.slug} ${q.notes || ""}`);
      return (
        String(q.notes || "").includes(`location-gap:${loc.countryCode}:${loc.citySlug}`) ||
        containsWholePhrase(n, cityNeedle) ||
        containsWholePhrase(n, normalizeText(loc.citySlug))
      );
    }).length;

    const missingBlogsNeeded = directVendorCount > 0 ? 0 : Math.max(0, 3 - cityBlogCount);
    const indexReady = isLocationIndexReady({
      isCuratedHub: loc.isCurated,
      directVendorCount,
      cityBlogCount,
    });

    const priorityScore =
      (loc.isCurated ? 1000 : 0) +
      (directVendorCount > 0 ? 500 : 0) +
      (CORE_SEO_COUNTRIES.has(loc.countryCode) ? 200 : 0) +
      (loc.zoneSource === "osm" ? 80 : 10) +
      Math.max(0, 3 - cityBlogCount) * 30;

    gaps.push({
      ...loc,
      key,
      directVendorCount,
      cityBlogCount,
      regionalBlogCount,
      queuedBlogCount,
      missingBlogsNeeded,
      indexReady,
      priorityScore,
      recommendedTopics: buildRecommendedTopicsForLocation(loc),
    });
  }

  gaps.sort((a, b) => {
    if ((b.missingBlogsNeeded > 0 ? 1 : 0) !== (a.missingBlogsNeeded > 0 ? 1 : 0)) {
      return (b.missingBlogsNeeded > 0 ? 1 : 0) - (a.missingBlogsNeeded > 0 ? 1 : 0);
    }
    return b.priorityScore - a.priorityScore;
  });

  return gaps;
}
