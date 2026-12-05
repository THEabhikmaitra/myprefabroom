import { slugifySeo } from "./complianceScorer";
import { SeoClusterRole, SeoGeoTarget, SeoIntentType } from "./types";

export interface DiscoveredGoogleTopic {
  keyword: string;
  slug: string;
  targetGeo: SeoGeoTarget;
  intent: SeoIntentType;
  clusterRole: SeoClusterRole;
  parentPillarSlug: string | null;
  publishTier: number;
  priority: number;
  seedQuery: string;
  source: "google_suggest";
}

export interface DiscoverGoogleTopicsOptions {
  seedQuery?: string;
  targetGeo?: SeoGeoTarget;
  preferredIntent?: SeoIntentType | "AUTO";
  maxResults?: number;
  existingKeywords?: string[];
  existingSlugs?: string[];
  existingPillars?: Array<{ slug: string; keyword: string; targetGeo: string }>;
}

export interface DiscoverGoogleTopicsResult {
  source: "google_suggest" | "unavailable";
  targetGeo: SeoGeoTarget;
  queriesSent: string[];
  suggestions: DiscoveredGoogleTopic[];
  error?: string;
}

const GEO_GL_MAP: Record<SeoGeoTarget, string> = {
  GLOBAL: "us",
  US: "us",
  UK: "gb",
  AU: "au",
  IN: "in",
};

const GEO_DEFAULT_SEEDS: Record<SeoGeoTarget, string[]> = {
  GLOBAL: [
    "prefab room",
    "modular container home",
    "prefab office pod",
    "porta cabin price",
    "portable cabin manufacturers",
  ],
  IN: [
    "portacabin price india",
    "prefab room cost india",
    "terrace cabin india",
    "porta cabin manufacturer india",
    "portable site office cabin",
  ],
  US: [
    "prefab backyard office pod",
    "modular adu cost",
    "container guest house",
    "portable office cabin",
    "flat pack container cabin",
  ],
  UK: [
    "garden room uk cost",
    "garden office planning permission uk",
    "insulated garden pod",
    "portable cabin uk",
    "jackleg modular site cabin uk",
  ],
  AU: [
    "prefab granny flat australia",
    "backyard pod australia cost",
    "modular studio cabin",
    "portable site office australia",
    "demountable cabin australia",
  ],
};

const PREFAB_RELEVANCE_TERMS = [
  "prefab",
  "portacabin",
  "porta cabin",
  "porta home",
  "porta room",
  "porta office",
  "porta studio",
  "porta house",
  "porta container",
  "porta shop",
  "porta cafe",
  "porta clinic",
  "porta toilet",
  "porta washroom",
  "modular home",
  "modular house",
  "modular room",
  "modular office",
  "modular cabin",
  "modular studio",
  "modular building",
  "shipping container",
  "container home",
  "container house",
  "container office",
  "container cabin",
  "container cafe",
  "container kiosk",
  "container shop",
  "container shelter",
  "office pod",
  "clinic pod",
  "medical pod",
  "toilet block",
  "garden room",
  "garden pod",
  "garden office",
  "granny flat",
  "backyard pod",
  "backyard studio",
  "backyard office",
  "adu",
  "bunkhouse",
  "bunk cabin",
  "bunkhouse cabin",
  "guard cabin",
  "security cabin",
  "ablution cabin",
  "terrace room",
  "terrace cabin",
  "rooftop cabin",
  "rooftop room",
  "tiny home",
  "tiny house",
  "site office",
  "site cabin",
  "portable cabin",
  "portable room",
  "portable office",
  "portable house",
  "portable home",
  "portable studio",
  "portable site",
  "portable building",
  "portable bunkhouse",
  "portable washroom",
  "portable toilet cabin",
  "portable ablution",
  "portable classroom",
  "portable clinic",
  "flat pack cabin",
  "flat-pack cabin",
  "flat pack container",
  "knock down cabin",
  "knock-down cabin",
  "demountable",
  "jackleg",
  "frp cabin",
  "ms portacabin",
  "barndominium",
  "kit home",
  "home kit",
  "a-frame",
  "a frame",
  "quonset",
  "geodesic dome",
];

const IRRELEVANT_BLOCKLIST_RE =
  /\b(pizza|frozen|urban pie|raos|rao's|di fara|fl studio|portamento|synthesizer|porta dock|boat dock|porta potty|portable toilet(?!\s*(?:cabin|block|container|unit))|toilet truck|toilet seat|interior door|porta doors|porta nigra|wine|restaurant|recipe|pokopia|pokemon|minecraft|roblox|sims\s*4?|fortnite|starfield|subnautica|valheim|no\s*man'?s\s*sky|animal\s*crossing|countertops?|bathtubs?|showers?|fireplaces?|chimney|garage\s+door)\b/i;

export function isValidPrefabTopicKeyword(rawKeyword: string): boolean {
  const kw = String(rawKeyword || "").toLowerCase().trim();
  if (!kw || IRRELEVANT_BLOCKLIST_RE.test(kw)) return false;
  // Require housing/building/room/porta noun if keyword contains generic "prefab" without clear term
  if (kw.includes("prefab") && !/\b(home|homes|house|houses|housing|room|rooms|cabin|cabins|portacabin|portacabins|porta|pod|pods|adu|adus|office|studio|cottage|villa|bungalow|chalet|barndominium|barndo|duplex|ranch|tiny|modular|container|demountable|jackleg|bunkhouse|ablution|washroom|classroom|clinic|guard|toll|shelter|frp|flat[\s-]?pack|knock[\s-]?down|kit|kits|builder|builders|shell|garage|shed|dome|quonset|a-frame|farmhouse|manufactured)\b/i.test(kw)) {
    return false;
  }
  return PREFAB_RELEVANCE_TERMS.some((term) => kw.includes(term));
}

function normalizeKeyword(raw: string): string {
  return String(raw || "")
    .replace(/[_/|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function inferSeoIntent(keyword: string, preferred?: SeoIntentType | "AUTO"): SeoIntentType {
  if (preferred && preferred !== "AUTO") return preferred;
  const kw = keyword.toLowerCase();
  if (/\b(vs|versus|compare|comparison|difference|alternative|second hand|used|refurbished)\b/.test(kw)) {
    return "COMPARISON";
  }
  if (/\b(permit|permission|approval|zoning|regulation|rules|bylaw|legal|load|code|noc)\b/.test(kw)) {
    return "PERMIT";
  }
  if (/\b(loan|finance|financing|emi|roi|tax|subsidy|resale|insurance|mortgage)\b/.test(kw)) {
    return "FINANCE";
  }
  if (/\b(cost|price|rates|rate|budget|quote|manufacturer|manufacturers|supplier|dealers|for sale|buy)\b/.test(kw)) {
    return "COST";
  }
  return "GUIDE";
}

function inferClusterRole(keyword: string, intent: SeoIntentType): SeoClusterRole {
  const kw = keyword.toLowerCase();
  if (intent === "COMPARISON") return "SPOKE_VS";
  if (/\b(india|mumbai|delhi|pune|bangalore|bengaluru|hyderabad|chennai|kolkata|ahmedabad|uk|london|manchester|usa|texas|austin|california|los angeles|seattle|washington|miami|florida|new york|brooklyn|australia|sydney|melbourne|canada|toronto|vancouver|uae|dubai|singapore|germany|berlin|whitefield|indiranagar|bandra|gurugram|noida|venice|stratford)\b/.test(kw)) {
    return "SPOKE_LOCAL";
  }
  const wordCount = kw.split(/\s+/).filter(Boolean).length;
  if (wordCount <= 4 && (intent === "COST" || intent === "GUIDE")) return "PILLAR";
  if (intent === "COST" || intent === "FINANCE") return "SPOKE_COST";
  return "SPOKE_GUIDE";
}

function scoreCommercialPriority(keyword: string, intent: SeoIntentType): number {
  let score = 68;
  const words = keyword.split(/\s+/).filter(Boolean).length;
  if (words >= 4 && words <= 8) score += 10;
  else if (words >= 3 && words <= 10) score += 5;

  if (intent === "COST" || intent === "COMPARISON") score += 8;
  else if (intent === "PERMIT" || intent === "FINANCE") score += 7;

  if (/\b(price|cost|manufacturer|permit|permission|rooftop|terrace|insulation|solar|toilet|bathroom|20ft|40ft|portacabin|porta|portable|container|demountable|jackleg|bunkhouse|ablution|flat[\s-]?pack|knock[\s-]?down|2026|2027)\b/.test(keyword)) {
    score += 7;
  }
  return Math.min(98, Math.max(55, score));
}

function pickBestParentPillar(
  keyword: string,
  targetGeo: SeoGeoTarget,
  clusterRole: SeoClusterRole,
  pillars: Array<{ slug: string; keyword: string; targetGeo: string }>
): string | null {
  if (clusterRole === "PILLAR" || pillars.length === 0) return null;
  const kwTokens = new Set(keyword.split(/\s+/).filter((t) => t.length > 2));
  let bestSlug = pillars[0].slug;
  let bestScore = -1;

  for (const p of pillars) {
    let score = p.targetGeo === targetGeo ? 5 : p.targetGeo === "GLOBAL" ? 2 : 0;
    for (const token of p.keyword.toLowerCase().split(/\s+/)) {
      if (token.length > 2 && kwTokens.has(token)) score += 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSlug = p.slug;
    }
  }
  return bestSlug;
}

function buildSearchQueries(seedQuery: string | undefined, targetGeo: SeoGeoTarget): string[] {
  const cleanedSeed = normalizeKeyword(seedQuery || "");
  if (cleanedSeed) {
    const geoSuffix = targetGeo !== "GLOBAL" && !cleanedSeed.includes(targetGeo.toLowerCase())
      ? ` ${targetGeo.toLowerCase()}`
      : "";
    return Array.from(
      new Set([
        cleanedSeed,
        `${cleanedSeed} cost${geoSuffix}`.trim(),
        `${cleanedSeed} price${geoSuffix}`.trim(),
        `${cleanedSeed} permit${geoSuffix}`.trim(),
        `${cleanedSeed} manufacturers${geoSuffix}`.trim(),
        `${cleanedSeed} vs`.trim(),
        `${cleanedSeed} size insulation`.trim(),
        `best ${cleanedSeed}`.trim(),
      ])
    ).slice(0, 8);
  }

  const baseSeeds = GEO_DEFAULT_SEEDS[targetGeo] || GEO_DEFAULT_SEEDS.GLOBAL;
  const queries: string[] = [];
  for (const seed of baseSeeds) {
    queries.push(seed, `${seed} cost`, `${seed} vs`);
  }
  return Array.from(new Set(queries)).slice(0, 9);
}

async function fetchGoogleAutocomplete(query: string, gl: string): Promise<string[]> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const url = `https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=${encodeURIComponent(gl)}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[1])) return [];
    return data[1].map((item: unknown) => normalizeKeyword(String(item || ""))).filter(Boolean);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export async function discoverGoogleSearchTopics(
  opts: DiscoverGoogleTopicsOptions
): Promise<DiscoverGoogleTopicsResult> {
  const targetGeo: SeoGeoTarget = opts.targetGeo || "GLOBAL";
  const gl = GEO_GL_MAP[targetGeo] || "us";
  const maxResults = Math.min(30, Math.max(3, Number(opts.maxResults) || 15));
  const queriesSent = buildSearchQueries(opts.seedQuery, targetGeo);

  const seenSlugs = new Set<string>(
    [...(opts.existingSlugs || []), ...(opts.existingKeywords || []).map((k) => slugifySeo(k))].filter(Boolean)
  );
  const seenKeywords = new Set<string>((opts.existingKeywords || []).map(normalizeKeyword).filter(Boolean));
  const pillars = opts.existingPillars || [];

  const results = await Promise.all(
    queriesSent.map(async (q) => ({
      seedQuery: q,
      items: await fetchGoogleAutocomplete(q, gl),
    }))
  );

  const succeededBatches = results.filter((r) => r.items.length > 0).length;
  if (succeededBatches === 0) {
    return {
      source: "unavailable",
      targetGeo,
      queriesSent,
      suggestions: [],
      error: "Google Search Suggest returned no results or is unreachable.",
    };
  }

  const discovered: DiscoveredGoogleTopic[] = [];
  for (const batch of results) {
    for (const rawSuggestion of batch.items) {
      const keyword = normalizeKeyword(rawSuggestion);
      if (keyword.length < 12 || keyword.length > 96) continue;
      const words = keyword.split(/\s+/).filter(Boolean);
      if (words.length < 3) continue;
      if (!isValidPrefabTopicKeyword(keyword)) continue;

      const slug = slugifySeo(keyword);
      if (!slug || seenSlugs.has(slug) || seenKeywords.has(keyword)) continue;
      seenSlugs.add(slug);
      seenKeywords.add(keyword);

      const intent = inferSeoIntent(keyword, opts.preferredIntent);
      const clusterRole = inferClusterRole(keyword, intent);
      const priority = scoreCommercialPriority(keyword, intent);
      const publishTier = priority >= 85 ? 1 : priority >= 74 ? 2 : 3;

      discovered.push({
        keyword,
        slug,
        targetGeo,
        intent,
        clusterRole,
        parentPillarSlug: pickBestParentPillar(keyword, targetGeo, clusterRole, pillars),
        publishTier,
        priority,
        seedQuery: batch.seedQuery,
        source: "google_suggest",
      });
    }
  }

  discovered.sort((a, b) => b.priority - a.priority || a.keyword.localeCompare(b.keyword));

  return {
    source: "google_suggest",
    targetGeo,
    queriesSent,
    suggestions: discovered.slice(0, maxResults),
  };
}
