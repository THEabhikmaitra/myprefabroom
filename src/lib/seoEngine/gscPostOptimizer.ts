import { prisma } from "@/lib/prisma";
import { loadGroundedCatalog, GroundedCatalogSummary } from "./catalogGrounder";
import { countWords, scoreSeoPost } from "./complianceScorer";
import { formatLocalizedCatalogInr, getGeoMarketProfile } from "./geoPricing";
import { resolveProfileForGeoAsync } from "./authorProfileStore";
import { resolveReviewerProfile } from "./authorsCatalog";
import { syncPublishedGuideFileAndCache } from "./batchJobManager";
import { mapDbPostToBundle } from "./guideReader";
import {
  compileHumanizedPostFields,
  humanizeMarkdownDeterministic,
  humanizeTextPlain,
} from "./humanizerPass";
import { extractKeywordProfile } from "./keywordProfile";
import { generateWithBestLlm } from "./llmRouter";
import { auditSeoPostQuality } from "./qualityAuditor";
import { getPublicSiteSeoConfig } from "./siteConfigReader";
import {
  analyzeGscRowsForSinglePost,
  classifyGscQueryRegex,
  fetchGscSearchAnalyticsRows,
  GscClassifiedQuery,
  GscSinglePostAnalysis,
  resolveGscCredentials,
} from "./gscQueryIntelligence";
import { LlmRuntimeConfig, SeoFaqItem, SeoGeoTarget, SeoSectionBlock } from "./types";

export interface InspectPostGscResult {
  connected: boolean;
  note: string;
  dateWindow: { startDate: string; endDate: string };
  propId: string;
  analysis: GscSinglePostAnalysis;
}

export async function inspectPostGscForSingleBlog(
  postId: string,
  days = 28
): Promise<InspectPostGscResult> {
  const row = await prisma.seoPost.findUnique({ where: { id: postId } });
  if (!row) throw new Error("Post not found");

  const [cfg, creds] = await Promise.all([getPublicSiteSeoConfig(), resolveGscCredentials()]);
  const sections: SeoSectionBlock[] = JSON.parse(row.sectionsJson || "[]");
  const faqs: SeoFaqItem[] = JSON.parse(row.faqJson || "[]");
  const compiledText = `${row.tldrAnswer} ${sections.map((s) => `${s.heading} ${s.markdown}`).join(" ")}`;

  if (!creds) {
    return {
      connected: false,
      note: "Google Service Account not configured in SiteSeoConfig or GOOGLE_INDEXING_KEY_JSON",
      dateWindow: { startDate: "", endDate: "" },
      propId: "",
      analysis: analyzeGscRowsForSinglePost({
        postSlug: row.slug,
        postKeyword: row.keyword,
        postTitle: row.title,
        postTargetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
        compiledContentText: compiledText,
        faqs,
        rows: [],
      }),
    };
  }

  const gscRes = await fetchGscSearchAnalyticsRows({
    siteUrl: cfg.siteUrl,
    creds,
    days,
    dimensions: ["query", "page"],
    rowLimit: 250,
  });

  const analysis = analyzeGscRowsForSinglePost({
    postSlug: row.slug,
    postKeyword: row.keyword,
    postTitle: row.title,
    postTargetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
    compiledContentText: compiledText,
    faqs,
    rows: gscRes.rows,
  });

  return {
    connected: gscRes.connected,
    note: gscRes.note,
    dateWindow: { startDate: gscRes.startDate, endDate: gscRes.endDate },
    propId: gscRes.propId,
    analysis,
  };
}

function tryExtractJsonObject<T>(raw: string): T | null {
  try {
    const cleaned = raw.trim().replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
  } catch {
    // ignore malformed LLM JSON
  }
  return null;
}

function formatQueryAsQuestion(query: string): string {
  const clean = query.trim().replace(/\?+$/, "");
  const cls = classifyGscQueryRegex(clean);
  if (cls.intents.includes("QUESTION_STARTS")) {
    return `${clean.charAt(0).toUpperCase()}${clean.slice(1)}?`;
  }
  if (/\b(cost|price|pricing)\b/i.test(clean)) {
    return `What does ${clean} cost turnkey including freight and foundation?`;
  }
  if (/\b(permit|permission|planning|approval|code)\b/i.test(clean)) {
    return `What permit rules apply for ${clean}?`;
  }
  if (/\b(vs|versus|compare)\b/i.test(clean)) {
    return `How does ${clean} compare on specs, cost, and lifespan?`;
  }
  return `What should buyers check about ${clean}?`;
}

function buildDeterministicGscFaqAnswer(
  query: string,
  targetGeo: SeoGeoTarget,
  catalog: GroundedCatalogSummary
): string {
  const qp = extractKeywordProfile(query, targetGeo);
  const market = getGeoMarketProfile(qp.inferredGeo);
  const base20 = formatLocalizedCatalogInr(catalog.cabin20CostInr, qp.inferredGeo);
  const canopy = formatLocalizedCatalogInr(catalog.canopy75CostInr, qp.inferredGeo);
  const sqFtLabel = qp.sqFt ? `${qp.sqFt.toLocaleString("en-US")} sq ft` : "160–320 sq ft (20ft/40ft)";

  return humanizeTextPlain(
    `For ${query} in ${qp.regionLabel}, factory steel portacabin and modular shells start near ${base20} (20ft baseline, ex-works), excluding crane hire, piers, and ${market.taxLabel}. Verify structural wall specs (50mm PUF vs 75mm Cool-Roof canopy adding ${canopy}), exact ${sqFtLabel} layout drawings, and local municipal/state modular insignia compliance before paying deposits.`
  );
}

function buildDeterministicGscSectionMarkdown(params: {
  keyword: string;
  targetGeo: SeoGeoTarget;
  selectedQueries: GscClassifiedQuery[];
  catalog: GroundedCatalogSummary;
}): string {
  const { keyword, targetGeo, selectedQueries, catalog } = params;
  const f = (inr: number) => formatLocalizedCatalogInr(inr, targetGeo);
  const market = getGeoMarketProfile(targetGeo);
  const geoNote = market.isIndia
    ? "Check Municipal/RWAs non-permanent slab norms, structural column load (<2.2 kN/m^2 on rooftops), and e-Way/GST 18% HSN 9406 billing."
    : targetGeo === "UK"
    ? "Check UK Permitted Development bounds (2.5m max height within 2m boundary) vs Full Planning and Part L thermal glazing."
    : targetGeo === "AU"
    ? "Confirm NCC Class 1a/10a certification, AS 4100 steel wind region C/D ratings, and council demountable setbacks."
    : "Verify state modular insignia (HCD/TDLR/DBPR/OBBS), IRC frost piers, crane road width (min 12–14ft), and local zoning.";

  const queryRows = selectedQueries.slice(0, 8).map((q) => {
    const bucket = q.intents[0]?.replace(/_/g, " ") || "LONG-TAIL";
    const gapTag = q.isAeoCandidate
      ? "Direct AEO Q&A"
      : q.isGeoCandidate
      ? "Regional GEO Spec"
      : "Turnkey Specs";
    return `| **${q.query}** | ${bucket} | ${q.impressions} imp · Pos ${q.position} | ${gapTag} |`;
  });

  const directQaBlocks = selectedQueries.slice(0, 4).map((q) => {
    const question = formatQueryAsQuestion(q.query);
    const ans = buildDeterministicGscFaqAnswer(q.query, targetGeo, catalog);
    return `### ${question}\n\n${ans}`;
  });

  return humanizeMarkdownDeterministic(
    [
      `Real buyer searches entering **${keyword}** center on exact delivered sizing, structural wall thickness, regional permits, and true site-installed cost beyond bare factory quotes.`,
      `### Live Buyer Intent & GEO/AEO Coverage Matrix\n\n| Buyer Search Query | Intent Class | Search Signal | Engineering Focus |\n| --- | --- | --- | --- |\n${queryRows.join("\n")}`,
      ...directQaBlocks,
      `### ${market.countryLabel} Compliance, Grounding & Turnkey Cost Checklist\n\n- **Base Structural Module (20ft baseline):** ~${f(catalog.cabin20CostInr)} factory shell vs turnkey landed budget adding foundation piers, telescopic boom crane rigging, and utilities.\n- **Thermal & Roof Upgrade:** Add ${f(catalog.canopy75CostInr)} for 75mm Cool-Roof PUF Shield or rockwool insulation in high-solar/snow zones.\n- **Permit & GEO Verification:** ${geoNote}\n- **Verified Network Benchmark:** Audited across ${catalog.vendorCount} active fabricators (${catalog.avgWarrantyYears}-year structural seam warranty avg).`,
    ].join("\n\n")
  );
}

export async function applyGscIntentAiOptimization(params: {
  postId: string;
  selectedQueries: GscClassifiedQuery[];
  optimizeMeta?: boolean;
  optimizeAeoFaqs?: boolean;
  appendIntentSection?: boolean;
  llmConfig?: LlmRuntimeConfig;
}) {
  const row = await prisma.seoPost.findUnique({ where: { id: params.postId } });
  if (!row) throw new Error("Post not found");

  const targetGeo = (row.targetGeo as SeoGeoTarget) || "GLOBAL";
  const bundle = mapDbPostToBundle(row);
  const catalog = await loadGroundedCatalog(targetGeo);
  const profile = extractKeywordProfile(bundle.keyword, targetGeo);

  const selected = params.selectedQueries.slice(0, 12);
  if (selected.length === 0) {
    throw new Error("Select at least one GSC query to optimize.");
  }

  const doMeta = params.optimizeMeta !== false;
  const doFaqs = params.optimizeAeoFaqs !== false;
  const doSection = params.appendIntentSection !== false;

  const topQueryList = selected
    .map(
      (q) =>
        `- "${q.query}" [intents: ${q.intents.join(",") || "GENERAL"}; words:${q.wordCount}; pos:${q.position}; imp:${q.impressions}; clk:${q.clicks}]`
    )
    .join("\n");

  const f = (inr: number) => formatLocalizedCatalogInr(inr, targetGeo);
  let nextMetaTitle = bundle.metaTitle;
  let nextMetaDesc = bundle.metaDesc;
  let nextTldr = bundle.tldrAnswer;
  const updatedSections: SeoSectionBlock[] = [...bundle.sections];
  const mergedFaqs: SeoFaqItem[] = [...(bundle.faqs || [])];
  let engineUsed = "deterministic-gsc-engine";
  let addedFaqsCount = 0;
  let appendedHeading: string | null = null;

  const llmSys = `You are a Principal Modular & Portacabin Engineer updating a live buyer guide for Google AI Search (AEO + GEO). Return STRICT JSON ONLY matching the schema. Zero AI hype words (never use delve, landscape, game-changer, testament, revolutionary, seamless). Use concise plain sentences and real engineering figures: 20ft baseline ${f(catalog.cabin20CostInr)}, 75mm Cool-Roof canopy add-on ${f(catalog.canopy75CostInr)}, ${catalog.vendorCount} makers, ${catalog.avgWarrantyYears}-year avg warranty.`;

  const llmUser = `Article Title: "${bundle.title}"
Primary Keyword: "${bundle.keyword}"
Target Region: ${targetGeo} (${profile.regionLabel})
Existing Meta Title: "${bundle.metaTitle}"
Existing Meta Desc: "${bundle.metaDesc}"
Existing TL;DR: "${bundle.tldrAnswer}"

Selected Live Google Search Console Queries to win:
${topQueryList}

Return valid JSON:
{
  "metaTitle": "max 62 chars keeping primary keyword + high-CTR modifier",
  "metaDesc": "135-155 chars naturally weaving top 2 GSC queries + price/permit clarity",
  "tldrAnswer": "50-70 words direct AEO answer resolving top question & buying intent concisely",
  "faqs": [
    { "question": "concise question matching AEO query?", "answer": "45-65 word grounded engineering answer" }
  ],
  "sectionHeading": "clear H2 heading targeting the main uncovered GSC intent/GEO gap",
  "sectionMarkdown": "550-750 words structured Markdown with ### Q&A subheadings, spec table, and bullet verification checklist"
}`;

  const aiRes = await generateWithBestLlm(llmSys, llmUser, params.llmConfig);
  const aiParsed = aiRes.ok
    ? tryExtractJsonObject<{
        metaTitle?: string;
        metaDesc?: string;
        tldrAnswer?: string;
        faqs?: Array<{ question?: string; answer?: string }>;
        sectionHeading?: string;
        sectionMarkdown?: string;
      }>(aiRes.text)
    : null;

  if (aiRes.ok && aiParsed) {
    engineUsed = aiRes.engineUsed;
  }

  if (doMeta) {
    if (aiParsed?.metaTitle && aiParsed.metaTitle.trim().length >= 20) {
      nextMetaTitle = humanizeTextPlain(aiParsed.metaTitle).slice(0, 65);
    } else {
      const leadGsc = selected[0]?.query.replace(/\b\w/g, (c) => c.toUpperCase());
      if (leadGsc && !bundle.metaTitle.toLowerCase().includes(selected[0].query.slice(0, 14))) {
        nextMetaTitle = humanizeTextPlain(`${bundle.title.slice(0, 38)} | ${leadGsc}`).slice(0, 65);
      }
    }
    if (aiParsed?.metaDesc && aiParsed.metaDesc.trim().length >= 90) {
      nextMetaDesc = aiParsed.metaDesc.trim();
    } else {
      const topTwo = selected
        .slice(0, 2)
        .map((q) => q.query)
        .join(", ");
      nextMetaDesc = `${bundle.metaDesc.slice(0, 88)}. Covers ${topTwo} specs, prices & permits.`;
    }
    if (aiParsed?.tldrAnswer && countWords(aiParsed.tldrAnswer) >= 35) {
      nextTldr = aiParsed.tldrAnswer.trim();
    }
  }

  if (doFaqs) {
    const seenQ = new Set(mergedFaqs.map((fq) => fq.question.trim().toLowerCase()));
    const aiFaqs = Array.isArray(aiParsed?.faqs) ? aiParsed.faqs : [];
    for (const fq of aiFaqs) {
      const q = humanizeTextPlain(String(fq?.question || "")).trim();
      const a = humanizeTextPlain(String(fq?.answer || "")).trim();
      if (!q || !a || countWords(a) < 18) continue;
      if (!seenQ.has(q.toLowerCase())) {
        seenQ.add(q.toLowerCase());
        mergedFaqs.push({
          cluster: "GSC Live Buyer Queries (AEO)",
          question: q.endsWith("?") ? q : `${q}?`,
          answer: a,
        });
        addedFaqsCount++;
      }
    }

    // Ensure every selected AEO/Long-tail query gets dedicated Q&A even if AI omitted any
    for (const q of selected.filter((item) => item.isAeoCandidate || item.wordCount >= 5).slice(0, 6)) {
      const question = formatQueryAsQuestion(q.query);
      const qKey = question.toLowerCase();
      if (seenQ.has(qKey)) continue;
      const alreadyTokenMatch = mergedFaqs.some(
        (fItem) =>
          fItem.question.toLowerCase().includes(q.query.toLowerCase()) ||
          q.query
            .split(/\s+/)
            .filter((t) => t.length > 3)
            .every((t) => fItem.question.toLowerCase().includes(t))
      );
      if (alreadyTokenMatch) continue;
      seenQ.add(qKey);
      mergedFaqs.push({
        cluster: q.isGeoCandidate ? "Regional GEO Compliance & Specs" : "GSC Live Buyer Queries (AEO)",
        question,
        answer: buildDeterministicGscFaqAnswer(q.query, targetGeo, catalog),
      });
      addedFaqsCount++;
    }
  }

  if (doSection) {
    const primaryGapQuery =
      selected.find((q) => !q.coveredInPost)?.query || selected[0].query;
    const defaultHeading = humanizeTextPlain(
      `${primaryGapQuery.replace(/\b\w/g, (c) => c.toUpperCase())}: AEO & ${profile.regionLabel} Specs Guide`
    );
    const heading =
      aiParsed?.sectionHeading && aiParsed.sectionHeading.trim().length >= 12
        ? humanizeTextPlain(aiParsed.sectionHeading)
        : defaultHeading;

    const detBody = buildDeterministicGscSectionMarkdown({
      keyword: bundle.keyword,
      targetGeo,
      selectedQueries: selected,
      catalog,
    });
    const sectionBody =
      aiParsed?.sectionMarkdown && countWords(aiParsed.sectionMarkdown) >= 220
        ? humanizeMarkdownDeterministic(`${aiParsed.sectionMarkdown.trim()}\n\n${detBody}`)
        : detBody;

    updatedSections.push({
      id: `sec-gsc-${Date.now()}`,
      heading,
      markdown: sectionBody,
      wordCount: countWords(sectionBody),
    });
    appendedHeading = heading;
  }

  const compiled = compileHumanizedPostFields({
    title: bundle.title,
    metaTitle: nextMetaTitle,
    metaDesc: nextMetaDesc,
    tldrAnswer: nextTldr,
    sections: updatedSections,
    faqs: mergedFaqs,
    keyStats: bundle.keyStats,
    targetGeo,
    vendorCount: bundle.vendors.length || catalog.vendorCount,
    avgWarrantyYears: catalog.avgWarrantyYears,
  });

  const geoReviewer = await resolveProfileForGeoAsync(row.targetGeo, "REVIEWER");
  const effectiveReviewerName = row.reviewerName || geoReviewer.name;
  const effectiveReviewerCreds = row.reviewerCreds || geoReviewer.credentials;
  const effectiveReviewerSlug = row.reviewerName
    ? resolveReviewerProfile(row.reviewerName, row.targetGeo).slug
    : geoReviewer.slug;

  const score = scoreSeoPost({
    title: compiled.title,
    slug: row.slug,
    metaTitle: compiled.metaTitle,
    metaDesc: compiled.metaDesc,
    keyword: row.keyword,
    tldrAnswer: compiled.tldrAnswer,
    contentMarkdown: compiled.contentMarkdown,
    faqs: compiled.faqs,
    keyStats: compiled.keyStats,
    citations: bundle.citations,
    vendors: bundle.vendors,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure: row.sponsorshipDisclosure,
    authorName: row.authorName,
    reviewerName: effectiveReviewerName,
  });

  const qualityAudit = auditSeoPostQuality({
    title: compiled.title,
    metaTitle: compiled.metaTitle,
    metaDesc: compiled.metaDesc,
    targetGeo: row.targetGeo,
    keyword: row.keyword,
    tldrAnswer: compiled.tldrAnswer,
    contentMarkdown: compiled.contentMarkdown,
    sections: compiled.sections,
    faqs: compiled.faqs,
    keyStats: compiled.keyStats,
    citations: bundle.citations,
    vendors: bundle.vendors,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure: row.sponsorshipDisclosure,
    priceVerifiedDate: row.priceVerifiedDate || new Date().toISOString().slice(0, 10),
    authorName: row.authorName,
    reviewerName: effectiveReviewerName,
    reviewerCreds: effectiveReviewerCreds,
    reviewedAt: (row.reviewedAt || new Date()).toISOString(),
  });

  const updatedRow = await prisma.seoPost.update({
    where: { id: row.id },
    data: {
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      tldrAnswer: compiled.tldrAnswer,
      sectionsJson: JSON.stringify(compiled.sections),
      faqJson: JSON.stringify(compiled.faqs),
      contentMarkdown: compiled.contentMarkdown,
      wordCount: score.wordCount,
      readingMinutes: Math.max(20, Math.round(score.wordCount / 220)),
      scoreJson: JSON.stringify(score),
      ...(row.reviewerSlug ? {} : { reviewerSlug: effectiveReviewerSlug }),
    },
  });

  syncPublishedGuideFileAndCache(updatedRow);

  return {
    success: true,
    engineUsed,
    addedFaqsCount,
    updatedMeta: doMeta,
    appendedHeading,
    post: {
      ...mapDbPostToBundle(updatedRow),
      id: updatedRow.id,
      qualityAudit,
    },
  };
}
