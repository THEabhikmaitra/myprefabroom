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

function containsWholePhrasePadded(paddedHaystack: string, needleNorm: string): boolean {
  if (!needleNorm || needleNorm.length < 3 || GENERIC_GEO_TOKENS.has(needleNorm)) {
    return false;
  }
  return paddedHaystack.includes(` ${needleNorm} `);
}

interface PreparedGuideEntry<T extends GuideMatchCandidate> {
  idx: number;
  guide: T;
  paddedCombined: string;
  gGeo: string;
  ts: number;
}

export interface PreparedLocationGuideIndex<T extends GuideMatchCandidate> {
  entries: PreparedGuideEntry<T>[];
  byToken: Map<string, number[]>;
  byGeo: Map<string, number[]>;
}

const _preparedIndexCache = new WeakMap<GuideMatchCandidate[], PreparedLocationGuideIndex<GuideMatchCandidate>>();

function pickAnchorToken(needleNorm: string): string {
  let best = "";
  for (const part of needleNorm.split(" ")) {
    if (part.length > best.length) best = part;
  }
  return best;
}

/** Pre-normalize and invert-index guides once for O(1) city/state lookups across thousands of locations. */
export function prepareLocationGuideIndex<T extends GuideMatchCandidate>(
  guides: T[]
): PreparedLocationGuideIndex<T> {
  const cached = _preparedIndexCache.get(guides);
  if (cached) return cached as PreparedLocationGuideIndex<T>;

  const entries: PreparedGuideEntry<T>[] = [];
  const byToken = new Map<string, number[]>();
  const byGeo = new Map<string, number[]>();

  for (let idx = 0; idx < guides.length; idx++) {
    const guide = guides[idx];
    const combinedNorm = normalizeText(`${guide.slug} ${guide.title} ${guide.keyword}`);
    const paddedCombined = ` ${combinedNorm} `;
    const gGeo = String(guide.targetGeo || "GLOBAL").toUpperCase();
    const ts = new Date(guide.pushedLiveAt || guide.reviewedAt || 0).getTime();
    entries.push({ idx, guide, paddedCombined, gGeo, ts });

    const geoBucket = byGeo.get(gGeo);
    if (geoBucket) geoBucket.push(idx);
    else byGeo.set(gGeo, [idx]);

    if (combinedNorm) {
      const seenTokens = new Set(combinedNorm.split(" "));
      for (const tok of Array.from(seenTokens)) {
        if (!tok) continue;
        const bucket = byToken.get(tok);
        if (bucket) bucket.push(idx);
        else byToken.set(tok, [idx]);
      }
    }
  }

  const built: PreparedLocationGuideIndex<T> = { entries, byToken, byGeo };
  _preparedIndexCache.set(guides, built);
  return built;
}

function buildLocationMatchNeedles(loc: LocationMatchInput) {
  const cc = loc.countryCode.toUpperCase();
  const expectedTargetGeo = toSeoGeoTarget(cc);
  const countryNorm = normalizeText(loc.countryName);
  const stateNorm = normalizeText(loc.stateName);
  const stateSlugNorm = normalizeText(loc.stateSlug);
  const cityNorm = normalizeText(loc.cityName.replace(/\bncr\b/i, ""));
  const citySlugNorm = normalizeText(loc.citySlug);

  const cityAliases = Array.from(new Set([cityNorm, citySlugNorm].filter((s) => s.length >= 3)));
  if (citySlugNorm === "bengaluru" && !cityAliases.includes("bangalore")) cityAliases.push("bangalore");
  if (citySlugNorm === "delhi-ncr") {
    for (const extra of ["delhi", "new delhi", "ncr"]) {
      if (!cityAliases.includes(extra)) cityAliases.push(extra);
    }
  }

  const countryNeedles: string[] = [];
  if (countryNorm.length >= 4) countryNeedles.push(countryNorm);
  if (cc === "US") countryNeedles.push("united states", "usa");
  if (cc === "GB") countryNeedles.push("uk");

  return {
    cc,
    expectedTargetGeo,
    stateNorm,
    stateSlugNorm,
    cityAliases,
    countryNeedles,
  };
}

function guideMentionsCountryPadded(paddedCombined: string, countryNeedles: string[]): boolean {
  for (const needle of countryNeedles) {
    if (containsWholePhrasePadded(paddedCombined, needle)) return true;
  }
  return false;
}

const AMBIGUOUS_STATE_AS_CITY_NAMES = new Set([
  "alabama",
  "alaska",
  "arizona",
  "arkansas",
  "california",
  "colorado",
  "delaware",
  "florida",
  "georgia",
  "hawaii",
  "idaho",
  "illinois",
  "indiana",
  "iowa",
  "kansas",
  "kentucky",
  "louisiana",
  "maine",
  "maryland",
  "massachusetts",
  "michigan",
  "minnesota",
  "mississippi",
  "missouri",
  "montana",
  "nebraska",
  "nevada",
  "new york",
  "ohio",
  "oklahoma",
  "oregon",
  "pennsylvania",
  "tennessee",
  "texas",
  "utah",
  "vermont",
  "virginia",
  "washington",
  "wisconsin",
  "wyoming",
  "ontario",
  "quebec",
  "alberta",
  "victoria",
  "queensland",
  "tasmania",
]);

function isGeoCompatibleForCity(
  gGeo: string,
  locCountryCode: string,
  expectedTargetGeo: SeoGeoTarget,
  aliasNorm: string,
  stateNorm: string,
  stateSlugNorm: string,
  paddedCombined: string,
  countryNeedles: string[]
): boolean {
  const mentionsCountry = guideMentionsCountryPadded(paddedCombined, countryNeedles);
  const countryCompatible =
    gGeo === locCountryCode ||
    (expectedTargetGeo !== "GLOBAL" && (gGeo === expectedTargetGeo || gGeo === "GLOBAL")) ||
    (expectedTargetGeo === "GLOBAL" && (gGeo === "GLOBAL" || mentionsCountry));

  if (!countryCompatible) return false;

  if (AMBIGUOUS_STATE_AS_CITY_NAMES.has(aliasNorm)) {
    // Prevent US/CA/AU state-named towns (e.g. "California" in Brazil, "Florida" in Honduras, "Alabama" in NY)
    // from hijacking foreign or other-state guides unless the guide explicitly names the actual state or country.
    if (aliasNorm !== stateNorm && aliasNorm !== stateSlugNorm) {
      const mentionsOwnState =
        containsWholePhrasePadded(paddedCombined, stateNorm) ||
        containsWholePhrasePadded(paddedCombined, stateSlugNorm);
      if (!mentionsOwnState && !mentionsCountry) return false;
    }
  }

  return true;
}

function isGeoCompatibleForState(
  gGeo: string,
  expectedTargetGeo: SeoGeoTarget,
  paddedCombined: string,
  countryNeedles: string[]
): boolean {
  if (gGeo === expectedTargetGeo) return true;
  const mentionsCountry = guideMentionsCountryPadded(paddedCombined, countryNeedles);
  if (expectedTargetGeo === "GLOBAL") return gGeo === "GLOBAL" || mentionsCountry;
  return gGeo === "GLOBAL" && mentionsCountry;
}

/** O(1)-indexed location match counters (equivalent to matchLocationGuides counts without sorting all guides). */
export function countLocationGuideMatches<T extends GuideMatchCandidate>(
  loc: LocationMatchInput,
  indexOrGuides: PreparedLocationGuideIndex<T> | T[]
): { cityMatchedCount: number; cityOrStateMatchedCount: number; countryMatchedCount: number } {
  const index = Array.isArray(indexOrGuides)
    ? prepareLocationGuideIndex(indexOrGuides)
    : indexOrGuides;
  const n = buildLocationMatchNeedles(loc);

  const cityMatchedIndices = new Set<number>();
  for (const alias of n.cityAliases) {
    if (GENERIC_GEO_TOKENS.has(alias)) continue;
    const candidates = index.byToken.get(pickAnchorToken(alias));
    if (!candidates) continue;
    for (const idx of candidates) {
      if (cityMatchedIndices.has(idx)) continue;
      const entry = index.entries[idx];
      if (
        containsWholePhrasePadded(entry.paddedCombined, alias) &&
        isGeoCompatibleForCity(
          entry.gGeo,
          n.cc,
          n.expectedTargetGeo,
          alias,
          n.stateNorm,
          n.stateSlugNorm,
          entry.paddedCombined,
          n.countryNeedles
        )
      ) {
        cityMatchedIndices.add(idx);
      }
    }
  }

  const stateMatchedIndices = new Set<number>();
  for (const stNeedle of [n.stateNorm, n.stateSlugNorm]) {
    if (!stNeedle || stNeedle.length < 3 || GENERIC_GEO_TOKENS.has(stNeedle)) continue;
    const candidates = index.byToken.get(pickAnchorToken(stNeedle));
    if (!candidates) continue;
    for (const idx of candidates) {
      if (cityMatchedIndices.has(idx) || stateMatchedIndices.has(idx)) continue;
      const entry = index.entries[idx];
      if (
        isGeoCompatibleForState(entry.gGeo, n.expectedTargetGeo, entry.paddedCombined, n.countryNeedles) &&
        containsWholePhrasePadded(entry.paddedCombined, stNeedle)
      ) {
        stateMatchedIndices.add(idx);
      }
    }
  }

  const countryMatchedIndices = new Set<number>(cityMatchedIndices);
  stateMatchedIndices.forEach((idx) => countryMatchedIndices.add(idx));
  if (n.expectedTargetGeo !== "GLOBAL") {
    for (const idx of index.byGeo.get(n.expectedTargetGeo) || []) {
      countryMatchedIndices.add(idx);
    }
  }
  for (const cNeedle of n.countryNeedles) {
    const candidates = index.byToken.get(pickAnchorToken(cNeedle));
    if (!candidates) continue;
    for (const idx of candidates) {
      if (!countryMatchedIndices.has(idx) && containsWholePhrasePadded(index.entries[idx].paddedCombined, cNeedle)) {
        countryMatchedIndices.add(idx);
      }
    }
  }

  return {
    cityMatchedCount: cityMatchedIndices.size,
    cityOrStateMatchedCount: cityMatchedIndices.size + stateMatchedIndices.size,
    countryMatchedCount: countryMatchedIndices.size,
  };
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
  const index = prepareLocationGuideIndex(guides);
  const n = buildLocationMatchNeedles(loc);

  let cityMatchedCount = 0;
  let cityOrStateMatchedCount = 0;
  let countryMatchedCount = 0;

  const ranked: Array<{ guide: T; scope: GuideMatchScope; score: number; ts: number }> =
    index.entries.map((entry) => {
      const { guide, paddedCombined, gGeo, ts } = entry;

      let cityMatches = false;
      for (const alias of n.cityAliases) {
        if (
          containsWholePhrasePadded(paddedCombined, alias) &&
          isGeoCompatibleForCity(
            gGeo,
            n.cc,
            n.expectedTargetGeo,
            alias,
            n.stateNorm,
            n.stateSlugNorm,
            paddedCombined,
            n.countryNeedles
          )
        ) {
          cityMatches = true;
          break;
        }
      }

      const mentionsCountry = guideMentionsCountryPadded(paddedCombined, n.countryNeedles);
      const compatibleGeo =
        gGeo === n.expectedTargetGeo ||
        (n.expectedTargetGeo === "GLOBAL" && (gGeo === "GLOBAL" || mentionsCountry)) ||
        (gGeo === "GLOBAL" && mentionsCountry);

      const stateMatches =
        compatibleGeo &&
        (containsWholePhrasePadded(paddedCombined, n.stateNorm) ||
          containsWholePhrasePadded(paddedCombined, n.stateSlugNorm));

      const countryMatches =
        (n.expectedTargetGeo !== "GLOBAL" && gGeo === n.expectedTargetGeo) || mentionsCountry;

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

      return { guide, scope, score, ts };
    });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.ts - a.ts;
  });

  return {
    ranked: ranked.map(({ guide, scope, score }) => ({ guide, scope, score })),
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

/**
 * Determine whether a neighborhood or locality slash URL merits self-canonicalization + search indexing.
 * Synthetic baseline zones (e.g. "Outer Metro Ring") remain noindex + canonical-to-city to prevent thin doorway bloat.
 */
export function isNeighborhoodIndexReady(input: {
  cityIndexReady: boolean;
  zoneSource: string;
  matchedZoneSlug?: string | null;
  matchedZoneName?: string | null;
  matchedLocalityName?: string | null;
  vendors: Array<{
    serviceAreas?: Array<{
      neighborhood?: string | null;
      locality?: string | null;
    }>;
  }>;
  guides: Array<{
    slug: string;
    title: string;
    keyword: string;
    metaDesc?: string;
  }>;
}): boolean {
  if (!input.cityIndexReady || !input.matchedZoneSlug) return false;
  if (input.zoneSource === "baseline") return false;

  // Curated metro zone hubs (/prefab-rooms/mumbai/andheri-powai) represent flagship demand corridors
  if (input.zoneSource === "curated" && !input.matchedLocalityName) {
    return true;
  }

  const needles = [input.matchedLocalityName, !input.matchedLocalityName ? input.matchedZoneName : null]
    .map((v) => normalizeText(String(v || "")))
    .filter((v) => v.length >= 3 && !GENERIC_GEO_TOKENS.has(v));
  if (needles.length === 0) return false;

  const hasVendorAreaMatch = (input.vendors || []).some((v) =>
    (v.serviceAreas || []).some((sa) => {
      const nNorm = normalizeText(String(sa.neighborhood || ""));
      const lNorm = normalizeText(String(sa.locality || ""));
      return needles.some(
        (needle) =>
          (nNorm && (nNorm === needle || nNorm.includes(needle))) ||
          (lNorm && (lNorm === needle || lNorm.includes(needle)))
      );
    })
  );
  if (hasVendorAreaMatch) return true;

  const hasGuideMention = (input.guides || []).some((g) => {
    const hay = ` ${normalizeText(`${g.title} ${g.keyword} ${g.slug} ${g.metaDesc || ""}`)} `;
    return needles.some((needle) => containsWholePhrasePadded(hay, needle));
  });
  return hasGuideMention;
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

  const activeQueue = input.queuedTopics
    .filter((q) => q.status === "QUEUED" || q.status === "GENERATING")
    .map((q) => ({
      notes: String(q.notes || ""),
      paddedNorm: ` ${normalizeText(`${q.keyword} ${q.slug} ${q.notes || ""}`)} `,
    }));
  const guideIndex = prepareLocationGuideIndex(input.publishedGuides);

  const gaps: LocationGapEntry[] = [];
  for (const [key, loc] of Array.from(locMap.entries())) {
    const directVendorCount = input.approvedVendors.filter((v) =>
      doesVendorServeCityDirectly(v, loc)
    ).length;

    const counts = countLocationGuideMatches(loc, guideIndex);
    const cityBlogCount = counts.cityMatchedCount;
    const regionalBlogCount = counts.countryMatchedCount;

    const cityNeedle = normalizeText(loc.cityName.replace(/\bncr\b/i, ""));
    const citySlugNorm = normalizeText(loc.citySlug);
    const queuedBlogCount = activeQueue.filter((q) => {
      return (
        q.notes.includes(`location-gap:${loc.countryCode}:${loc.citySlug}`) ||
        containsWholePhrasePadded(q.paddedNorm, cityNeedle) ||
        containsWholePhrasePadded(q.paddedNorm, citySlugNorm)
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
