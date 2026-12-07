import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { CONSOLIDATED_GUIDE_REDIRECTS } from "./guideConsolidation";
import { extractKeywordProfile } from "./keywordProfile";
import { isValidPrefabTopicKeyword } from "./googleTopicDiscovery";
import { SeoFaqItem, SeoGeoTarget } from "./types";

export type GscIntentFilterId =
  | "QUESTION_STARTS"
  | "QUESTION_ANYWHERE"
  | "HOWTO_TUTORIAL"
  | "COMMERCIAL_COMPARISON"
  | "TRANSACTIONAL_BUYING"
  | "LOCAL_INTENT";

export type GscLengthFilterId =
  | "WORDS_3_PLUS"
  | "WORDS_5_PLUS"
  | "WORDS_8_PLUS"
  | "WORDS_10_PLUS"
  | "EXACT_1_WORD"
  | "EXACT_2_WORDS"
  | "CHARS_50_PLUS";

export interface GscRegexPatternSpec<T extends string> {
  id: T;
  label: string;
  regexSource: string;
  regex: RegExp;
  category: "intent" | "length";
  roleNote: string;
}

export const GSC_INTENT_FILTERS: GscRegexPatternSpec<GscIntentFilterId>[] = [
  {
    id: "QUESTION_STARTS",
    label: "Question (Starts With)",
    regexSource: "^(who|what|where|when|why|how|which|can|does|do|is|are|should|could|will|did)\\b",
    regex: /^(who|what|where|when|why|how|which|can|does|do|is|are|should|could|will|did)\b/i,
    category: "intent",
    roleNote: "AEO featured-snippet & direct Q&A prompts",
  },
  {
    id: "QUESTION_ANYWHERE",
    label: "Question (Anywhere / ?)",
    regexSource: "\\b(who|what|where|when|why|how)\\b|\\?",
    regex: /\b(who|what|where|when|why|how)\b|\?/i,
    category: "intent",
    roleNote: "Embedded AI answer & FAQ triggers",
  },
  {
    id: "HOWTO_TUTORIAL",
    label: "How-To & Guide",
    regexSource: "\\b(how\\s+to|guide|tutorial|step\\s*by\\s*step|tips|tricks|examples?|template|checklist)\\b",
    regex: /\b(how\s+to|guide|tutorial|step\s*by\s*step|tips|tricks|examples?|template|checklist)\b/i,
    category: "intent",
    roleNote: "HowTo schema & procedural steps",
  },
  {
    id: "COMMERCIAL_COMPARISON",
    label: "Commercial / Comparison",
    regexSource: "\\b(vs\\.?|versus|compare|comparison|alternatives?|best|top|reviews?|pricing|plans?|features?)\\b",
    regex: /\b(vs\.?|versus|compare|comparison|alternatives?|best|top|reviews?|pricing|plans?|features?)\b/i,
    category: "intent",
    roleNote: "Comparison tables, specs & alternative matrices",
  },
  {
    id: "TRANSACTIONAL_BUYING",
    label: "Transactional / Buying",
    regexSource: "\\b(buy|purchase|price|cost|cheap|discount|deal|coupon|order|shop|store|sale|free\\s+trial|demo|quote)\\b",
    regex: /\b(buy|purchase|price|cost|cheap|discount|deal|coupon|order|shop|store|sale|free\s+trial|demo|quote)\b/i,
    category: "intent",
    roleNote: "High-intent quote CTA & localized BOM tables",
  },
  {
    id: "LOCAL_INTENT",
    label: "Local / GEO Intent",
    regexSource: "\\b(near\\s+me|nearby|local|in\\s+[a-z]+|open\\s+now|directions|address)\\b",
    regex: /\b(near\s+me|nearby|local|in\s+[a-z]+|open\s+now|directions|address)\b/i,
    category: "intent",
    roleNote: "Regional code, freight, crane & dealer hub signals",
  },
];

export const GSC_LENGTH_FILTERS: GscRegexPatternSpec<GscLengthFilterId>[] = [
  {
    id: "WORDS_3_PLUS",
    label: "3+ Words",
    regexSource: "^(\\S+\\s+){2,}\\S+$",
    regex: /^(\S+\s+){2,}\S+$/,
    category: "length",
    roleNote: "Mid-tail specificity",
  },
  {
    id: "WORDS_5_PLUS",
    label: "5+ Words (Long-Tail)",
    regexSource: "^(\\S+\\s+){4,}\\S+$",
    regex: /^(\S+\s+){4,}\S+$/,
    category: "length",
    roleNote: "High-converting specific sub-topics",
  },
  {
    id: "WORDS_8_PLUS",
    label: "8+ Words (AI / Conversational)",
    regexSource: "^(\\S+\\s+){7,}\\S+$",
    regex: /^(\S+\s+){7,}\S+$/,
    category: "length",
    roleNote: "Conversational LLM / AI Overview queries",
  },
  {
    id: "WORDS_10_PLUS",
    label: "10+ Words",
    regexSource: "^(\\S+\\s+){9,}\\S+$",
    regex: /^(\S+\s+){9,}\S+$/,
    category: "length",
    roleNote: "Deep natural-language prompts",
  },
  {
    id: "EXACT_1_WORD",
    label: "Exact 1-Word",
    regexSource: "^\\S+$",
    regex: /^\S+$/,
    category: "length",
    roleNote: "Broad head terms",
  },
  {
    id: "EXACT_2_WORDS",
    label: "Exact 2-Words",
    regexSource: "^\\S+\\s+\\S+$",
    regex: /^\S+\s+\S+$/,
    category: "length",
    roleNote: "Short modifier terms",
  },
  {
    id: "CHARS_50_PLUS",
    label: "50+ Chars",
    regexSource: ".{50,}",
    regex: /.{50,}/,
    category: "length",
    roleNote: "Full-sentence AI search prompts",
  },
];

export interface RawGscRow {
  query: string;
  page?: string;
  clicks: number;
  impressions: number;
  ctr: number; // percentage 0..100
  position: number;
}

export type GscOpportunityType =
  | "AEO_ANSWER_GAP"
  | "STRIKING_DISTANCE"
  | "LOW_CTR_META"
  | "GEO_LOCAL_GAP"
  | "SPINOFF_NEW_BLOG"
  | "REINFORCE_RANKED";

export interface GscClassifiedQuery extends RawGscRow {
  wordCount: number;
  charCount: number;
  intents: GscIntentFilterId[];
  lengthFilters: GscLengthFilterId[];
  isAeoCandidate: boolean;
  isGeoCandidate: boolean;
  inferredGeo: SeoGeoTarget;
  coveredInPost: boolean;
  matchedOnTargetUrl: boolean;
  relevanceScore: number;
  opportunityType: GscOpportunityType;
  opportunityScore: number;
  validTopicCandidate: boolean;
}

export interface GscSinglePostAnalysis {
  postSlug: string;
  totalRowsScanned: number;
  matchedRowsCount: number;
  intentCounts: Record<GscIntentFilterId, number>;
  lengthCounts: Record<GscLengthFilterId, number>;
  opportunityCounts: Record<GscOpportunityType, number>;
  items: GscClassifiedQuery[];
}

export interface GscServiceAccountCreds {
  client_email: string;
  private_key: string;
}

export async function resolveGscCredentials(): Promise<GscServiceAccountCreds | null> {
  try {
    const raw =
      process.env.GOOGLE_INDEXING_KEY_JSON ||
      (await prisma.siteSeoConfig.findUnique({ where: { id: "singleton" } }))?.googleServiceAcctJson ||
      "";
    if (!raw.trim()) return null;
    try {
      const parsed = JSON.parse(raw.trim());
      if (parsed?.client_email && parsed?.private_key) return parsed;
    } catch {
      const decoded = Buffer.from(raw.trim(), "base64").toString("utf8");
      const parsed = JSON.parse(decoded);
      if (parsed?.client_email && parsed?.private_key) return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchGscAccessToken(creds: GscServiceAccountCreds): Promise<{
  accessToken?: string;
  error?: string;
}> {
  const now = Math.floor(Date.now() / 1000);
  const b64url = (obj: object) => Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  const header = b64url({ alg: "RS256", typ: "JWT" });
  const payload = b64url({
    iss: creds.client_email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  const jwt = `${signingInput}.${signer.sign(creds.private_key, "base64url")}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
    signal: AbortSignal.timeout(6000),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    return {
      error: tokenJson.error_description || tokenJson.error || `OAuth ${tokenRes.status}`,
    };
  }
  return { accessToken: String(tokenJson.access_token) };
}

export async function fetchGscSearchAnalyticsRows(params: {
  siteUrl: string;
  creds: GscServiceAccountCreds;
  days?: number;
  dimensions?: Array<"query" | "page">;
  rowLimit?: number;
}): Promise<{
  connected: boolean;
  note: string;
  startDate: string;
  endDate: string;
  propId: string;
  rows: RawGscRow[];
}> {
  const days = Math.min(365, Math.max(7, Number(params.days) || 28));
  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const propId = `sc-domain:${new URL(params.siteUrl).hostname.replace(/^www\./, "")}`;
  const empty = {
    connected: false,
    note: "",
    startDate,
    endDate,
    propId,
    rows: [] as RawGscRow[],
  };

  const tok = await fetchGscAccessToken(params.creds);
  if (!tok.accessToken) {
    return { ...empty, note: tok.error || "OAuth token failure" };
  }

  const dims = params.dimensions || ["query"];
  const rowLimit = Math.min(500, Math.max(10, Number(params.rowLimit) || 50));
  const queryUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(propId)}/searchAnalytics/query`;

  const res = await fetch(queryUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tok.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions: dims,
      rowLimit,
    }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ...empty,
      note: data?.error?.message || `GSC Search Analytics HTTP ${res.status}`,
    };
  }

  const rows: RawGscRow[] = Array.isArray(data.rows)
    ? data.rows.map((r: any) => {
        const keys = Array.isArray(r.keys) ? r.keys : [];
        const qIdx = dims.indexOf("query");
        const pIdx = dims.indexOf("page");
        return {
          query: qIdx >= 0 ? String(keys[qIdx] || "") : String(keys[0] || ""),
          page: pIdx >= 0 ? String(keys[pIdx] || "") : undefined,
          clicks: Number(r.clicks || 0),
          impressions: Number(r.impressions || 0),
          ctr: Math.round(Number(r.ctr || 0) * 1000) / 10,
          position: Math.round(Number(r.position || 0) * 10) / 10,
        };
      })
    : [];

  return {
    connected: true,
    note: `${days}d window (${startDate} -> ${endDate}) on ${propId}`,
    startDate,
    endDate,
    propId,
    rows,
  };
}

export function classifyGscQueryRegex(rawQuery: string): {
  trimmed: string;
  wordCount: number;
  charCount: number;
  intents: GscIntentFilterId[];
  lengthFilters: GscLengthFilterId[];
} {
  const trimmed = String(rawQuery || "").trim().replace(/\s+/g, " ");
  const wordCount = trimmed ? trimmed.split(" ").filter(Boolean).length : 0;
  const charCount = trimmed.length;
  const intents = GSC_INTENT_FILTERS.filter((f) => f.regex.test(trimmed)).map((f) => f.id);
  const lengthFilters = GSC_LENGTH_FILTERS.filter((f) => f.regex.test(trimmed)).map((f) => f.id);
  return { trimmed, wordCount, charCount, intents, lengthFilters };
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "your",
  "are",
  "you",
  "how",
  "what",
  "where",
  "when",
  "why",
  "which",
  "does",
  "can",
  "prefab",
  "modular",
  "home",
  "homes",
  "house",
  "houses",
  "room",
  "rooms",
  "cost",
  "price",
  "prices",
  "guide",
]);

function extractMeaningfulTokens(text: string): string[] {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function getConsolidatedAliasesForSlug(slug: string): Set<string> {
  const aliases = new Set<string>([slug]);
  for (const [fromSlug, toSlug] of Object.entries(CONSOLIDATED_GUIDE_REDIRECTS)) {
    if (toSlug === slug) aliases.add(fromSlug);
  }
  return aliases;
}

export function analyzeGscRowsForSinglePost(input: {
  postSlug: string;
  postKeyword: string;
  postTitle: string;
  postTargetGeo: SeoGeoTarget;
  compiledContentText: string;
  faqs: SeoFaqItem[];
  rows: RawGscRow[];
}): GscSinglePostAnalysis {
  const targetSlugAliases = getConsolidatedAliasesForSlug(input.postSlug);
  const postCoreTokens = new Set([
    ...extractMeaningfulTokens(input.postKeyword),
    ...extractMeaningfulTokens(input.postTitle),
  ]);
  const postProfile = extractKeywordProfile(input.postKeyword, input.postTargetGeo);
  const normalizedBody = `${input.postTitle} ${input.compiledContentText}`.toLowerCase();
  const normalizedFaqText = (input.faqs || [])
    .map((f) => `${f.question} ${f.answer}`.toLowerCase())
    .join(" ");

  // Merge duplicate (query) rows across URLs if the same query appears on >1 URL, prioritizing target URL match
  const byQuery = new Map<string, RawGscRow & { matchedOnTargetUrl: boolean }>();
  for (const r of input.rows) {
    const qNorm = String(r.query || "").trim().replace(/\s+/g, " ").toLowerCase();
    if (!qNorm) continue;
    let pathname = "";
    if (r.page) {
      try {
        pathname = new URL(r.page).pathname.replace(/\/+$/, "");
      } catch {
        pathname = r.page;
      }
    }
    const slugSegment = pathname.startsWith("/guides/") ? pathname.slice("/guides/".length) : "";
    const matchedOnTargetUrl = Boolean(slugSegment && targetSlugAliases.has(slugSegment));
    const prev = byQuery.get(qNorm);
    if (!prev) {
      byQuery.set(qNorm, { ...r, query: qNorm, matchedOnTargetUrl });
    } else {
      const mergedClicks = prev.clicks + r.clicks;
      const mergedImp = prev.impressions + r.impressions;
      const useThisMeta = matchedOnTargetUrl || (!prev.matchedOnTargetUrl && r.impressions > prev.impressions);
      byQuery.set(qNorm, {
        query: qNorm,
        page: useThisMeta ? r.page : prev.page,
        clicks: mergedClicks,
        impressions: mergedImp,
        ctr: mergedImp > 0 ? Math.round((mergedClicks / mergedImp) * 1000) / 10 : 0,
        position: Math.min(prev.position, r.position),
        matchedOnTargetUrl: prev.matchedOnTargetUrl || matchedOnTargetUrl,
      });
    }
  }

  const intentCounts: Record<GscIntentFilterId, number> = {
    QUESTION_STARTS: 0,
    QUESTION_ANYWHERE: 0,
    HOWTO_TUTORIAL: 0,
    COMMERCIAL_COMPARISON: 0,
    TRANSACTIONAL_BUYING: 0,
    LOCAL_INTENT: 0,
  };
  const lengthCounts: Record<GscLengthFilterId, number> = {
    WORDS_3_PLUS: 0,
    WORDS_5_PLUS: 0,
    WORDS_8_PLUS: 0,
    WORDS_10_PLUS: 0,
    EXACT_1_WORD: 0,
    EXACT_2_WORDS: 0,
    CHARS_50_PLUS: 0,
  };
  const opportunityCounts: Record<GscOpportunityType, number> = {
    AEO_ANSWER_GAP: 0,
    STRIKING_DISTANCE: 0,
    LOW_CTR_META: 0,
    GEO_LOCAL_GAP: 0,
    SPINOFF_NEW_BLOG: 0,
    REINFORCE_RANKED: 0,
  };

  const items: GscClassifiedQuery[] = [];

  for (const row of Array.from(byQuery.values())) {
    const cls = classifyGscQueryRegex(row.query);
    const qTokens = extractMeaningfulTokens(row.query);
    const qProfile = extractKeywordProfile(row.query);

    let overlapCount = 0;
    for (const t of qTokens) {
      if (postCoreTokens.has(t)) overlapCount++;
    }
    const sameGeo = qProfile.inferredGeo === input.postTargetGeo && input.postTargetGeo !== "GLOBAL";
    const sameStyle = qProfile.structureStyle === postProfile.structureStyle;

    const relevanceScore =
      (row.matchedOnTargetUrl ? 60 : 0) +
      overlapCount * 22 +
      (sameStyle ? 10 : 0) +
      (sameGeo ? 8 : 0);

    // Keep queries directly tied to this page OR related to this blog's topic/domain/GEO
    const isRelevantToBlog =
      row.matchedOnTargetUrl ||
      overlapCount >= 1 ||
      (sameStyle && sameGeo) ||
      cls.intents.length > 0 ||
      cls.lengthFilters.includes("WORDS_5_PLUS");

    if (!isRelevantToBlog) continue;

    const coveredTokens = qTokens.filter((t) => normalizedBody.includes(t));
    const tokenCoverageRatio = qTokens.length > 0 ? coveredTokens.length / qTokens.length : 1;
    const isAeoCandidate =
      cls.intents.includes("QUESTION_STARTS") ||
      cls.intents.includes("QUESTION_ANYWHERE") ||
      cls.intents.includes("HOWTO_TUTORIAL") ||
      cls.lengthFilters.includes("WORDS_8_PLUS") ||
      cls.lengthFilters.includes("CHARS_50_PLUS");
    const isGeoCandidate =
      cls.intents.includes("LOCAL_INTENT") ||
      Boolean(qProfile.stateSpec || qProfile.countryOrCityLabel);

    const faqMatches =
      qTokens.length > 0 && qTokens.every((t) => normalizedFaqText.includes(t));
    const coveredInPost = isAeoCandidate
      ? tokenCoverageRatio >= 0.8 && (faqMatches || normalizedBody.includes(row.query))
      : tokenCoverageRatio >= 0.8;

    let opportunityType: GscOpportunityType = "REINFORCE_RANKED";
    if (!coveredInPost && isAeoCandidate) {
      opportunityType = "AEO_ANSWER_GAP";
    } else if (!coveredInPost && isGeoCandidate) {
      opportunityType = "GEO_LOCAL_GAP";
    } else if (row.impressions >= 2 && row.position <= 18 && row.ctr < 6 && row.clicks === 0) {
      opportunityType = "LOW_CTR_META";
    } else if (row.position >= 4 && row.position <= 30) {
      opportunityType = "STRIKING_DISTANCE";
    } else if (!row.matchedOnTargetUrl && !coveredInPost && isValidPrefabTopicKeyword(row.query)) {
      opportunityType = "SPINOFF_NEW_BLOG";
    }

    const posWeight = row.position <= 10 ? 28 : row.position <= 20 ? 22 : row.position <= 35 ? 14 : 6;
    const impWeight = Math.min(25, row.impressions * 4);
    const gapWeight = coveredInPost ? 4 : 18;
    const aeoWeight = isAeoCandidate ? 12 : 0;
    const intentWeight = cls.intents.length * 5;
    const opportunityScore = Math.round(
      Math.min(100, (relevanceScore >= 60 ? 20 : relevanceScore * 0.25) + posWeight + impWeight + gapWeight + aeoWeight + intentWeight)
    );

    for (const id of cls.intents) intentCounts[id] += 1;
    for (const id of cls.lengthFilters) lengthCounts[id] += 1;
    opportunityCounts[opportunityType] += 1;

    items.push({
      ...row,
      wordCount: cls.wordCount,
      charCount: cls.charCount,
      intents: cls.intents,
      lengthFilters: cls.lengthFilters,
      isAeoCandidate,
      isGeoCandidate,
      inferredGeo: qProfile.inferredGeo,
      coveredInPost,
      matchedOnTargetUrl: row.matchedOnTargetUrl,
      relevanceScore,
      opportunityType,
      opportunityScore,
      validTopicCandidate: isValidPrefabTopicKeyword(row.query),
    });
  }

  items.sort(
    (a, b) =>
      Number(b.matchedOnTargetUrl) - Number(a.matchedOnTargetUrl) ||
      b.opportunityScore - a.opportunityScore ||
      b.impressions - a.impressions ||
      a.position - b.position
  );

  return {
    postSlug: input.postSlug,
    totalRowsScanned: input.rows.length,
    matchedRowsCount: items.length,
    intentCounts,
    lengthCounts,
    opportunityCounts,
    items,
  };
}
