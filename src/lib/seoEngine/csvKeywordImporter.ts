import { slugifySeo } from "./complianceScorer";
import { inferSeoIntent, isValidPrefabTopicKeyword } from "./googleTopicDiscovery";
import { extractKeywordProfile } from "./keywordProfile";
import { SeoClusterRole, SeoGeoTarget, SeoIntentType } from "./types";

export interface RawCsvKeywordRow {
  keyword: string;
  csvIntent?: string;
  volume: number;
  kd: number;
  cpcUsd: number;
  serpFeatures?: string;
}

export interface ConsolidatedTopicImportItem {
  keyword: string;
  slug: string;
  targetGeo: SeoGeoTarget;
  intent: SeoIntentType;
  clusterRole: SeoClusterRole;
  parentPillarSlug: string | null;
  publishTier: number;
  priority: number;
  linkedPresetCode: string;
  notes: string;
  volume: number;
  kd: number;
  cpcUsd: number;
  secondaryKeywords: string[];
  mergedCount: number;
}

export interface CsvImportParseResult {
  totalLines: number;
  parsedRows: number;
  validRows: number;
  offTopicRejected: Array<{ keyword: string; reason: string }>;
  uniqueTopicsCount: number;
  consolidatedCount: number;
  topics: ConsolidatedTopicImportItem[];
}

export interface TopicNotesMetadata {
  preset: string;
  secondaryKeywords?: string[];
  volume?: number;
  kd?: number;
  cpcUsd?: number;
}

/** Safely parses SeoTopicQueue.notes whether it holds legacy preset string ("terrace-room") or JSON metadata. */
export function parseTopicNotesMetadata(rawNotes: string | null | undefined): TopicNotesMetadata {
  const txt = String(rawNotes || "").trim();
  if (!txt) return { preset: "terrace-room" };
  if (txt.startsWith("{")) {
    try {
      const parsed = JSON.parse(txt);
      return {
        preset: String(parsed?.preset || "terrace-room"),
        secondaryKeywords: Array.isArray(parsed?.secondaryKeywords)
          ? parsed.secondaryKeywords.map(String)
          : undefined,
        volume: typeof parsed?.volume === "number" ? parsed.volume : undefined,
        kd: typeof parsed?.kd === "number" ? parsed.kd : undefined,
        cpcUsd: typeof parsed?.cpcUsd === "number" ? parsed.cpcUsd : undefined,
      };
    } catch {
      return { preset: "terrace-room" };
    }
  }
  return { preset: txt };
}

/** Minimal RFC-4180 CSV line splitter handling quoted commas and escaped double quotes. */
function splitCsvRow(line: string, delimiter: "," | "\t"): string[] {
  if (delimiter === "\t") {
    return line.split("\t").map((cell) => cell.trim().replace(/^"(.*)"$/, "$1"));
  }
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

const CANON_STOPWORDS = new Set([
  "in",
  "the",
  "a",
  "an",
  "for",
  "of",
  "to",
  "at",
  "on",
  "with",
  "and",
  "or",
  "from",
  "by",
  "how",
  "much",
  "does",
  "do",
  "it",
  "what",
  "is",
  "are",
  "can",
  "you",
  "get",
  "near",
  "me",
  "that",
  "are",
]);

const CANON_EQUIV: Record<string, string> = {
  homes: "home",
  houses: "house",
  cabins: "cabin",
  pods: "pod",
  rooms: "room",
  adus: "adu",
  kits: "kit",
  builders: "builder",
  companies: "company",
  manufacturers: "manufacturer",
  distributors: "distributor",
  suppliers: "supplier",
  dealers: "dealer",
  prices: "price",
  pricing: "price",
  costs: "cost",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  one: "1",
  versus: "vs",
  differences: "difference",
  md: "maryland",
  pa: "pennsylvania",
  tx: "texas",
  ca: "california",
  fl: "florida",
  oh: "ohio",
  mi: "michigan",
  co: "colorado",
  wi: "wisconsin",
  ok: "oklahoma",
  la: "louisiana",
  wa: "washington",
  or: "oregon",
  az: "arizona",
  nm: "new mexico",
  tn: "tennessee",
  il: "illinois",
  vt: "vermont",
  ma: "massachusetts",
  mn: "minnesota",
  mo: "missouri",
  id: "idaho",
  nc: "north carolina",
  ny: "new york",
  ga: "georgia",
  va: "virginia",
  al: "alabama",
};

/**
 * Generates an order-independent, singular/plural & abbreviation canonical fingerprint
 * so "prefab homes ohio", "ohio prefab homes", and "prefab homes in ohio" collapse into 1 canonical topic
 * while keeping distinct modifiers ("ohio" vs "colorado", "$50k" vs "$100k", "2 bedroom" vs "3 bedroom") separate.
 */
export function buildCanonicalTopicKey(rawKeyword: string): string {
  const cleaned = String(rawKeyword || "")
    .toLowerCase()
    .replace(/\bturn[\s-]+key\b/g, "turnkey")
    .replace(/\ba[\s-]+frame\b/g, "aframe")
    .replace(/\blow[\s-]+cost\b/g, "lowcost")
    .replace(/\benergy[\s-]+efficient\b/g, "energyefficient")
    .replace(/\bhurricane[\s-]+proof\b/g, "hurricaneproof")
    .replace(/\bpre[\s-]*built\b/g, "prefab")
    .replace(/\bhow\s+much\b/g, "price")
    .replace(/\$(\d+)\s*k\b/g, "$1k")
    .replace(/(\d+)\s+k\b/g, "$1k")
    .replace(/sq\.?\s*ft/g, "sqft")
    .replace(/\b(?:difference\s+between)\b/g, "vs")
    .replace(/[$,.'"/()&+_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const mappedTokens: string[] = [];
  for (const tok of cleaned.split(" ")) {
    if (!tok || CANON_STOPWORDS.has(tok)) continue;
    const norm = CANON_EQUIV[tok] || tok;
    for (const sub of norm.split(" ")) {
      if (sub && !CANON_STOPWORDS.has(sub)) mappedTokens.push(sub);
    }
  }

  return Array.from(new Set(mappedTokens)).sort().join("|");
}

function computePriorityAndTier(row: RawCsvKeywordRow, intent: SeoIntentType): {
  priority: number;
  publishTier: number;
} {
  let score = 56;
  if (row.volume > 0) {
    score += Math.min(28, Math.round(Math.log10(row.volume + 1) * 7.5));
  } else {
    score += 12;
  }
  if (row.cpcUsd > 0) {
    score += Math.min(10, Math.round(row.cpcUsd * 4));
  }
  if (row.kd > 0 && row.kd <= 15) score += 6;
  else if (row.kd >= 35) score -= 4;

  if (intent === "COST" || intent === "COMPARISON") score += 4;
  else if (intent === "PERMIT" || intent === "FINANCE") score += 3;

  const priority = Math.max(45, Math.min(99, score));
  const publishTier =
    row.volume >= 390 || priority >= 84
      ? 1
      : row.volume >= 110 || priority >= 72
      ? 2
      : 3;

  return { priority, publishTier };
}

export function parseAndClusterKeywordCsv(
  rawInput: string,
  options?: {
    consolidateSynonyms?: boolean;
    defaultGeo?: SeoGeoTarget;
    existingSlugs?: string[];
  }
): CsvImportParseResult {
  const consolidate = options?.consolidateSynonyms !== false;
  const lines = String(rawInput || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return {
      totalLines: 0,
      parsedRows: 0,
      validRows: 0,
      offTopicRejected: [],
      uniqueTopicsCount: 0,
      consolidatedCount: 0,
      topics: [],
    };
  }

  const firstLine = lines[0];
  const delimiter: "," | "\t" = firstLine.includes("\t") ? "\t" : ",";
  const firstCols = splitCsvRow(firstLine, delimiter).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c === "keyword" || c === "keywords" || c === "query" || c === "term") ||
    (firstCols.length >= 3 && firstCols.some((c) => c.includes("volume") || c.includes("intent")));

  let kwIdx = 0;
  let intentIdx = -1;
  let volIdx = -1;
  let kdIdx = -1;
  let cpcIdx = -1;
  let serpIdx = -1;

  if (hasHeader) {
    firstCols.forEach((col, idx) => {
      if (col === "keyword" || col === "keywords" || col === "query" || col === "term") kwIdx = idx;
      else if (col.includes("intent")) intentIdx = idx;
      else if (col === "volume" || col.includes("search volume") || col === "vol") volIdx = idx;
      else if (col === "kd" || col.includes("difficulty")) kdIdx = idx;
      else if (col.includes("cpc")) cpcIdx = idx;
      else if (col.includes("serp")) serpIdx = idx;
    });
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const parsedRows: RawCsvKeywordRow[] = [];
  const offTopicRejected: Array<{ keyword: string; reason: string }> = [];

  for (const line of dataLines) {
    const cells = hasHeader || line.includes(",") || line.includes("\t")
      ? splitCsvRow(line, delimiter)
      : [line];
    const rawKw = String(cells[kwIdx] || "")
      .replace(/\s+/g, " ")
      .trim();
    if (!rawKw || rawKw.length < 3) continue;

    const volume = volIdx >= 0 ? Math.max(0, Number(String(cells[volIdx] || "0").replace(/[^0-9.]/g, "")) || 0) : 0;
    const kd = kdIdx >= 0 ? Math.max(0, Number(String(cells[kdIdx] || "0").replace(/[^0-9.]/g, "")) || 0) : 0;
    const cpcUsd = cpcIdx >= 0 ? Math.max(0, Number(String(cells[cpcIdx] || "0").replace(/[^0-9.]/g, "")) || 0) : 0;
    const csvIntent = intentIdx >= 0 ? String(cells[intentIdx] || "") : undefined;
    const serpFeatures = serpIdx >= 0 ? String(cells[serpIdx] || "") : undefined;

    if (!isValidPrefabTopicKeyword(rawKw)) {
      offTopicRejected.push({
        keyword: rawKw,
        reason: "Off-topic / non-prefab room query",
      });
      continue;
    }

    parsedRows.push({ keyword: rawKw, csvIntent, volume, kd, cpcUsd, serpFeatures });
  }

  // Group either by canonical anti-cannibalization key OR exact slug
  const groups = new Map<string, RawCsvKeywordRow[]>();
  for (const r of parsedRows) {
    const key = consolidate ? buildCanonicalTopicKey(r.keyword) || slugifySeo(r.keyword) : slugifySeo(r.keyword);
    const arr = groups.get(key) || [];
    arr.push(r);
    groups.set(key, arr);
  }

  const seenSlugs = new Set<string>((options?.existingSlugs || []).map((s) => s.toLowerCase()));
  const topics: ConsolidatedTopicImportItem[] = [];
  let consolidatedCount = 0;

  for (const variants of Array.from(groups.values())) {
    // Pick highest-volume (then cleaner/shorter phrase) as flagship primary keyword
    const sortedVariants = [...variants].sort((a, b) => {
      if (b.volume !== a.volume) return b.volume - a.volume;
      return a.keyword.length - b.keyword.length;
    });
    const primary = sortedVariants[0];
    const totalVolume = sortedVariants.reduce((sum, v) => sum + v.volume, 0);
    const minKd = sortedVariants.reduce((m, v) => (v.kd > 0 && v.kd < m ? v.kd : m), primary.kd || 0);
    const maxCpc = sortedVariants.reduce((m, v) => Math.max(m, v.cpcUsd), 0);
    const secondaryKeywords = Array.from(
      new Set(sortedVariants.slice(1).map((v) => v.keyword))
    ).slice(0, 12);

    if (sortedVariants.length > 1) {
      consolidatedCount += sortedVariants.length - 1;
    }

    const baseSlug = slugifySeo(primary.keyword);
    if (!baseSlug) continue;

    // Deduplicate against exact same slug collisions
    let finalSlug = baseSlug;
    if (seenSlugs.has(finalSlug) && consolidate) {
      // If slug already exists in list or DB, merge/replace seamlessly with canonical slug
      finalSlug = baseSlug;
    }
    seenSlugs.add(finalSlug);

    const profile = extractKeywordProfile(primary.keyword, options?.defaultGeo, secondaryKeywords);
    const intent = inferSeoIntent(
      primary.keyword,
      profile.inferredIntent !== "GUIDE"
        ? profile.inferredIntent
        : primary.csvIntent?.toLowerCase().includes("transactional")
        ? "COST"
        : "AUTO"
    );

    const isRootPillar =
      totalVolume >= 1000 ||
      (primary.keyword.split(/\s+/).length <= 3 && (intent === "COST" || intent === "GUIDE"));
    const clusterRole: SeoClusterRole =
      isRootPillar
        ? "PILLAR"
        : intent === "COMPARISON"
        ? "SPOKE_VS"
        : profile.stateSpec || profile.countryOrCityLabel
        ? "SPOKE_LOCAL"
        : intent === "COST" || intent === "FINANCE"
        ? "SPOKE_COST"
        : "SPOKE_GUIDE";

    const { priority, publishTier } = computePriorityAndTier(
      { ...primary, volume: totalVolume, kd: minKd, cpcUsd: maxCpc },
      intent
    );

    const parentPillarSlug =
      clusterRole === "PILLAR"
        ? null
        : profile.structureStyle === "CONTAINER"
        ? "prefab-container-homes"
        : profile.structureStyle === "ADU_BACKYARD"
        ? "prefab-adu-homes-for-sale"
        : "prefab-home";

    const notesPayload: TopicNotesMetadata = {
      preset: profile.linkedPresetCode,
      ...(secondaryKeywords.length > 0 ? { secondaryKeywords } : {}),
      ...(totalVolume > 0 ? { volume: totalVolume } : {}),
      ...(minKd > 0 ? { kd: minKd } : {}),
      ...(maxCpc > 0 ? { cpcUsd: Number(maxCpc.toFixed(2)) } : {}),
    };

    topics.push({
      keyword: primary.keyword,
      slug: finalSlug,
      targetGeo: profile.inferredGeo,
      intent,
      clusterRole,
      parentPillarSlug,
      publishTier,
      priority,
      linkedPresetCode: profile.linkedPresetCode,
      notes: JSON.stringify(notesPayload),
      volume: totalVolume,
      kd: minKd,
      cpcUsd: Number(maxCpc.toFixed(2)),
      secondaryKeywords,
      mergedCount: sortedVariants.length,
    });
  }

  topics.sort((a, b) => b.priority - a.priority || b.volume - a.volume || a.keyword.localeCompare(b.keyword));

  return {
    totalLines: dataLines.length,
    parsedRows: parsedRows.length + offTopicRejected.length,
    validRows: parsedRows.length,
    offTopicRejected,
    uniqueTopicsCount: topics.length,
    consolidatedCount,
    topics,
  };
}
