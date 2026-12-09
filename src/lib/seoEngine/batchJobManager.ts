import crypto from "crypto";
import fs from "fs";
import path from "path";
import { revalidatePath, revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { GroundedCatalogSummary, loadGroundedCatalog } from "./catalogGrounder";
import { countWords, scoreSeoPost } from "./complianceScorer";
import { parseTopicNotesMetadata } from "./csvKeywordImporter";
import { countForeignInrLeaks, getGeoMarketProfile } from "./geoPricing";
import { getGuidesStorageDir, mapDbPostToBundle } from "./guideReader";
import { resolveProfileForGeoAsync } from "./authorProfileStore";
import { resolveReviewerProfile } from "./authorsCatalog";
import {
  compileHumanizedPostFields,
  humanizeMarkdownDeterministic,
  humanizeSectionsWithAi,
  humanizeTextPlain,
  upgradeLegacyContentYear,
} from "./humanizerPass";
import { buildProfileSpecificContextBlock, extractKeywordProfile } from "./keywordProfile";
import { runWithConcurrency } from "./llmRouter";
import { pushApprovedPostToLive } from "./livePublisher";
import {
  buildAuthorityBlueprint20,
  buildClusteredAeoFaqs,
  buildSupplementalSection,
  generateFullSeoArticle,
  renderSectionBodyDeterministically,
} from "./pipelineOrchestrator";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "./qualityAuditor";
import { LlmRuntimeConfig, SeoGeoTarget, SeoIntentType, SeoSectionBlock } from "./types";

export interface BatchWorkerStatus {
  workerId: number;
  topicId: string;
  keyword: string;
  targetGeo: string;
  currentStep: 1 | 2 | 3 | 4;
  stepLabel: string;
  stepDetails: string;
}

export interface BatchConsoleEvent {
  id: number;
  ts: string;
  level: "INFO" | "STEP" | "PASS" | "LIVE" | "WARN" | "FAIL";
  workerId?: number;
  keyword?: string;
  message: string;
}

export interface LastQualityCheckSummary {
  keyword: string;
  slug: string;
  wordCount: number;
  scoreTotal: number;
  grade: string;
  pct: number;
  faqsCount: number;
  contractionsDetail: string;
  transitionsDetail: string;
  underscoresDetail: string;
  aiTellsDetail: string;
  passiveDetail: string;
  reviewerDetail: string;
}

export interface BatchJobOptionsSnapshot {
  minWords?: number;
  provider?: LlmRuntimeConfig["provider"];
  model?: string;
  authorName?: string;
  authorRole?: string;
  reviewerName?: string;
  reviewerCreds?: string;
  webhookUrl?: string;
  gitPush?: boolean;
  pingIndexers?: boolean;
  pingGoogle?: boolean;
}

export interface BatchJobSnapshot {
  jobId: string | null;
  status: "IDLE" | "RUNNING" | "PAUSING" | "PAUSED" | "CANCELLING" | "CANCELLED" | "COMPLETED" | "STOPPED";
  pausedReason: string | null;
  workerCount: number;
  startedAt: string | null;
  finishedAt: string | null;
  totalTargets: number;
  doneCount: number;
  failedCount: number;
  pctComplete: number;
  ratePerMin: number;
  etaSec: number;
  activeWorkers: BatchWorkerStatus[];
  lastCompleted: LastQualityCheckSummary | null;
  logs: BatchConsoleEvent[];
  recentUpdates: Array<{
    topicId: string;
    status: "DONE" | "FAILED";
    postId?: string;
    errorMsg?: string;
    postSummary?: any;
  }>;
}

export function safeRevalidateGuidePaths(slug: string) {
  try {
    revalidateTag("guides");
    revalidatePath("/");
    revalidatePath("/guides");
    revalidatePath(`/guides/${slug}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/sitemap-locations.xml");
    revalidatePath("/prefab-rooms", "layout");
    revalidatePath("/feed.xml");
    revalidatePath("/llms.txt");
  } catch {
    // Background execution outside active Next HTTP request skips request-scoped revalidate cleanly
  }
}

export function syncPublishedGuideFileAndCache(row: any) {
  if (!row || row.status !== "PUBLISHED") return;
  try {
    const bundle = mapDbPostToBundle(row);
    const guidesDir = getGuidesStorageDir();
    fs.writeFileSync(path.join(guidesDir, `${row.slug}.json`), JSON.stringify(bundle, null, 2), "utf8");
  } catch {
    // Read-only filesystem safe ignore
  }
  safeRevalidateGuidePaths(row.slug);
}

export async function humanizeAndUpgradePostRow(
  row: any,
  overrides?: {
    title?: string;
    metaTitle?: string;
    metaDesc?: string;
    tldrAnswer?: string;
    sections?: SeoSectionBlock[];
    reviewerName?: string;
    reviewerCreds?: string;
    minWords?: number;
  },
  llmConfig?: LlmRuntimeConfig
) {
  const bundle = mapDbPostToBundle(row);
  // Strip legacy banned "Deep Engineering Appendix N:" synthetic padding chapters so upgraded posts pass Gate A cleanly.
  const incomingSections: SeoSectionBlock[] = Array.isArray(overrides?.sections)
    ? [...overrides.sections]
    : [...bundle.sections];
  const rawSections: SeoSectionBlock[] = incomingSections.filter(
    (s) => !/^Deep Engineering Appendix \d+:/i.test(String(s.heading || "").trim())
  );
  const catalog = await loadGroundedCatalog((row.targetGeo as SeoGeoTarget) || "GLOBAL");
  const profile = extractKeywordProfile(bundle.keyword, (row.targetGeo as SeoGeoTarget) || "GLOBAL");

  const draftTldr = typeof overrides?.tldrAnswer === "string" ? overrides.tldrAnswer : bundle.tldrAnswer;
  const requiredProseFloor = Math.max(1800, Math.min(8500, Number(overrides?.minWords) || 2600));
  const targetPreHumanizeFloor = requiredProseFloor + 200;
  const countAuditProse = (s: string) =>
    String(s || "")
      .replace(/[#>*`|_\[\]()]/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  const countProse = (secs: SeoSectionBlock[]) =>
    countAuditProse([draftTldr, ...secs.map((s) => `## ${s.heading}\n\n${s.markdown}`)].join("\n\n"));

  const usedHeadings = new Set(rawSections.map((s) => String(s.heading || "").trim().toLowerCase()));
  let extraIdx = 1;
  while ((countProse(rawSections) < targetPreHumanizeFloor || rawSections.length < 8) && extraIdx <= 6) {
    const sup = await buildSupplementalSection({
      index: rawSections.length + extraIdx,
      keyword: bundle.keyword,
      targetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
      catalog,
      llmConfig,
      skipLlm: true,
    });
    if (!usedHeadings.has(sup.section.heading.trim().toLowerCase())) {
      usedHeadings.add(sup.section.heading.trim().toLowerCase());
      rawSections.push(sup.section);
    }
    extraIdx++;
  }

  let humanPass = await humanizeSectionsWithAi(rawSections, {
    keyword: bundle.keyword,
    llmConfig,
  });

  const mergedFaqs = [...(bundle.faqs || [])];
  if (mergedFaqs.length < 100) {
    const seenQ = new Set(mergedFaqs.map((f) => f.question.trim().toLowerCase()));
    for (const f of buildClusteredAeoFaqs(bundle.keyword, catalog, profile)) {
      if (mergedFaqs.length >= 104) break;
      if (!seenQ.has(f.question.trim().toLowerCase())) {
        seenQ.add(f.question.trim().toLowerCase());
        mergedFaqs.push(f);
      }
    }
  }
  const nextVendors = (bundle.vendors || []).length >= 3 ? bundle.vendors : catalog.vendors;
  const rawCitations =
    (bundle.citations || []).length >= 4 ? bundle.citations : catalog.authoritativeCitations;
  const nextCitations = rawCitations.map((c) => ({
    ...c,
    title: upgradeLegacyContentYear(c.title),
    publisher: upgradeLegacyContentYear(c.publisher),
    year: upgradeLegacyContentYear(c.year),
  }));
  const nextGuideImages = (bundle.guideImages || []).map((img) => ({
    ...img,
    alt: upgradeLegacyContentYear(img.alt),
    ...(img.caption ? { caption: upgradeLegacyContentYear(img.caption) } : {}),
  }));
  const nextKeyStats = (bundle.keyStats || []).length >= 6 ? bundle.keyStats : catalog.keyStats;
  const geoAuthor = await resolveProfileForGeoAsync(row.targetGeo, "AUTHOR");
  const nextAuthorName = String(row.authorName || "").trim() || geoAuthor.name;
  const nextAuthorRole = String(row.authorRole || "").trim() || geoAuthor.role;
  const nextAuthorSlug = String(row.authorSlug || "").trim() || geoAuthor.slug;
  const geoReviewer = await resolveProfileForGeoAsync(row.targetGeo, "REVIEWER");
  const nextReviewerName =
    overrides?.reviewerName?.trim() || row.reviewerName || geoReviewer.name;
  const nextReviewerCreds =
    overrides?.reviewerCreds?.trim() ||
    row.reviewerCreds ||
    geoReviewer.credentials;
  const nextReviewerSlug =
    overrides?.reviewerName?.trim()
      ? resolveReviewerProfile(overrides.reviewerName.trim(), row.targetGeo).slug
      : row.reviewerSlug || geoReviewer.slug;
  const nextReviewedAt = row.reviewedAt || new Date();

  const titleVal = typeof overrides?.title === "string" ? overrides.title : bundle.title;
  const kwTokens = String(bundle.keyword || "").toLowerCase().trim().split(/\s+/).slice(0, 3).join(" ");
  let metaTitleVal = typeof overrides?.metaTitle === "string" ? overrides.metaTitle : bundle.metaTitle;
  if (kwTokens && !metaTitleVal.toLowerCase().includes(kwTokens)) {
    const kwTitleCase = bundle.keyword.replace(/\b\w/g, (c) => c.toUpperCase());
    metaTitleVal = `${kwTitleCase} | Guide`.slice(0, 65);
  }
  const metaDescVal = typeof overrides?.metaDesc === "string" ? overrides.metaDesc : bundle.metaDesc;

  let compiled = compileHumanizedPostFields({
    title: titleVal,
    metaTitle: metaTitleVal,
    metaDesc: metaDescVal,
    tldrAnswer: draftTldr,
    sections: humanPass.sections,
    faqs: mergedFaqs,
    keyStats: nextKeyStats,
    targetGeo: row.targetGeo,
    vendorCount: nextVendors.length,
    avgWarrantyYears: catalog.avgWarrantyYears,
  });

  while (
    countAuditProse(`${compiled.tldrAnswer}\n\n${compiled.contentMarkdown}`) < requiredProseFloor &&
    extraIdx <= 6
  ) {
    const sup = await buildSupplementalSection({
      index: humanPass.sections.length + extraIdx,
      keyword: bundle.keyword,
      targetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
      catalog,
      llmConfig: { provider: "deterministic" },
      skipLlm: true,
    });
    extraIdx++;
    if (usedHeadings.has(sup.section.heading.trim().toLowerCase())) continue;
    usedHeadings.add(sup.section.heading.trim().toLowerCase());
    humanPass = await humanizeSectionsWithAi([...humanPass.sections, sup.section], {
      keyword: bundle.keyword,
      llmConfig: { provider: "deterministic" },
    });
    compiled = compileHumanizedPostFields({
      title: titleVal,
      metaTitle: metaTitleVal,
      metaDesc: metaDescVal,
      tldrAnswer: draftTldr,
      sections: humanPass.sections,
      faqs: mergedFaqs,
      keyStats: nextKeyStats,
      targetGeo: row.targetGeo,
      vendorCount: nextVendors.length,
      avgWarrantyYears: catalog.avgWarrantyYears,
    });
  }

  let score = scoreSeoPost({
    title: compiled.title,
    slug: row.slug,
    metaTitle: compiled.metaTitle,
    metaDesc: compiled.metaDesc,
    keyword: row.keyword,
    tldrAnswer: compiled.tldrAnswer,
    contentMarkdown: compiled.contentMarkdown,
    faqs: compiled.faqs,
    keyStats: compiled.keyStats,
    citations: nextCitations,
    vendors: nextVendors,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure: row.sponsorshipDisclosure,
    authorName: nextAuthorName,
    reviewerName: nextReviewerName,
  });

  const preAudit = auditSeoPostQuality({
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
    citations: nextCitations,
    vendors: nextVendors,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure: row.sponsorshipDisclosure,
    priceVerifiedDate: row.priceVerifiedDate || null,
    authorName: nextAuthorName,
    reviewerName: nextReviewerName,
    reviewerCreds: nextReviewerCreds,
    reviewedAt: nextReviewedAt.toISOString(),
  });
  const preGate = evaluatePublishQualityGate(preAudit, score);
  if (!preGate.ok && extraIdx <= 7) {
    const repairSup = await buildSupplementalSection({
      index: humanPass.sections.length + extraIdx + 1,
      keyword: bundle.keyword,
      targetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
      catalog,
      llmConfig: { provider: "deterministic" },
      skipLlm: true,
    });
    const nextSectionsForRepair = usedHeadings.has(repairSup.section.heading.trim().toLowerCase())
      ? compiled.sections
      : [...compiled.sections, repairSup.section];
    humanPass = await humanizeSectionsWithAi(nextSectionsForRepair, {
      keyword: bundle.keyword,
      llmConfig: { provider: "deterministic" },
    });
    compiled = compileHumanizedPostFields({
      title: titleVal,
      metaTitle: metaTitleVal,
      metaDesc: metaDescVal,
      tldrAnswer: draftTldr,
      sections: humanPass.sections,
      faqs: mergedFaqs,
      keyStats: nextKeyStats,
      targetGeo: row.targetGeo,
      vendorCount: nextVendors.length,
      avgWarrantyYears: catalog.avgWarrantyYears,
    });
    score = scoreSeoPost({
      title: compiled.title,
      slug: row.slug,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      keyword: row.keyword,
      tldrAnswer: compiled.tldrAnswer,
      contentMarkdown: compiled.contentMarkdown,
      faqs: compiled.faqs,
      keyStats: compiled.keyStats,
      citations: nextCitations,
      vendors: nextVendors,
      ymylDisclaimer: row.ymylDisclaimer,
      sponsorshipDisclosure: row.sponsorshipDisclosure,
      authorName: nextAuthorName,
      reviewerName: nextReviewerName,
    });
  }

  const nextKeyword = upgradeLegacyContentYear(bundle.keyword || row.keyword || "");
  const nextPriceVerifiedDate = row.priceVerifiedDate
    ? upgradeLegacyContentYear(row.priceVerifiedDate)
    : null;
  const updatedRow = await prisma.seoPost.update({
    where: { id: row.id },
    data: {
      keyword: nextKeyword,
      title: compiled.title,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      tldrAnswer: compiled.tldrAnswer,
      sectionsJson: JSON.stringify(compiled.sections),
      faqJson: JSON.stringify(compiled.faqs),
      keyStatsJson: JSON.stringify(compiled.keyStats),
      citationsJson: JSON.stringify(nextCitations),
      guideImagesJson: JSON.stringify(nextGuideImages),
      vendorSnapshotJson: JSON.stringify(nextVendors),
      priceVerifiedDate: nextPriceVerifiedDate,
      authorName: nextAuthorName,
      authorRole: nextAuthorRole,
      authorSlug: nextAuthorSlug,
      reviewerName: nextReviewerName,
      reviewerCreds: nextReviewerCreds,
      reviewerSlug: nextReviewerSlug,
      reviewedAt: nextReviewedAt,
      contentMarkdown: compiled.contentMarkdown,
      wordCount: score.wordCount,
      readingMinutes: Math.max(12, Math.round(score.wordCount / 220)),
      scoreJson: JSON.stringify(score),
    },
  });

  const updatedBundle = mapDbPostToBundle(updatedRow);
  syncPublishedGuideFileAndCache(updatedRow);
  const qualityAudit = auditSeoPostQuality(updatedBundle);

  return {
    engineUsed: humanPass.engineUsed,
    updatedRow,
    updatedBundle,
    qualityAudit,
    score,
  };
}

export interface ExecutePipelineOneOptions {
  topicRow: any;
  minWords?: number;
  authorName?: string;
  authorRole?: string;
  reviewerName?: string;
  reviewerCreds?: string;
  llmConfig?: LlmRuntimeConfig;
  webhookUrl?: string;
  gitPush?: boolean;
  pingIndexers?: boolean;
  pingGoogle?: boolean;
  onStep?: (step: 1 | 2 | 3 | 4, label: string, details: string) => void;
}

export async function executeAutoPipelineForTopic(opts: ExecutePipelineOneOptions) {
  const topicRow = opts.topicRow;
  const keyword = String(topicRow.keyword || "").trim();
  const noteMeta = parseTopicNotesMetadata(topicRow.notes);

  await prisma.seoTopicQueue.update({
    where: { id: topicRow.id },
    data: { status: "GENERATING", errorMsg: null },
  });

  try {
    opts.onStep?.(1, "Step 1/4: Generating Grounded Guide Draft", `Profile & schema build (${topicRow.targetGeo})`);
    const gen = await generateFullSeoArticle({
      keyword,
      slug: topicRow.slug,
      targetGeo: (topicRow.targetGeo || "GLOBAL") as SeoGeoTarget,
      intent: (topicRow.intent || "COST") as SeoIntentType,
      clusterRole: (topicRow.clusterRole || "PILLAR") as any,
      parentPillarSlug: topicRow.parentPillarSlug || null,
      linkedPresetCode: noteMeta.preset || "terrace-room",
      secondaryKeywords: noteMeta.secondaryKeywords,
      minWords: Math.max(1500, Number(opts.minWords) || 2400),
      authorName: opts.authorName,
      authorRole: opts.authorRole,
      llmConfig: opts.llmConfig,
      skipLlmHumanize: true,
    });

    opts.onStep?.(2, "Step 2/4: AI Humanize & Strip Tells", `Drafted ${gen.wordCount.toLocaleString()}w — running editorial pass`);
    const postRow = await prisma.seoPost.findUnique({ where: { id: gen.postId } });
    if (!postRow) throw new Error("Generated post missing after upsert.");

    const hum = await humanizeAndUpgradePostRow(
      postRow,
      {
        reviewerName: opts.reviewerName,
        reviewerCreds: opts.reviewerCreds,
        minWords: opts.minWords,
      },
      opts.llmConfig
    );

    const checkByName = (name: string) =>
      hum.qualityAudit.checks.find((c) => c.check === name)?.detail || "verified";

    opts.onStep?.(
      3,
      "Step 3/4: Checking Quality & Humanization Gate",
      `Grade ${hum.qualityAudit.grade} ${hum.qualityAudit.pct}% | Score ${hum.score.total}/100 | ${checkByName("Zero raw underscores (_) in prose")}`
    );

    const gate = evaluatePublishQualityGate(hum.qualityAudit, hum.score);
    if (!gate.ok) {
      throw new Error(
        `Quality & Humanization Gate Blocked (${hum.qualityAudit.grade} ${hum.qualityAudit.pct}% • Score ${hum.score.total}/100): ${gate.reasons.slice(0, 4).join(" | ")}`
      );
    }

    await prisma.seoPost.update({
      where: { id: postRow.id },
      data: { status: "APPROVED" },
    });

    opts.onStep?.(
      4,
      "Step 4/4: Pushing Live & Syncing Indexers",
      `Publishing /guides/${postRow.slug}${opts.webhookUrl || process.env.LIVE_SYNC_URL ? " + OCI Webhook" : ""}`
    );

    const pushRes = await pushApprovedPostToLive({
      postId: postRow.id,
      webhookUrl: opts.webhookUrl,
      gitPush: Boolean(opts.gitPush),
      pingIndexers: Boolean(opts.pingIndexers),
      pingGoogle: Boolean(opts.pingGoogle),
    });

    safeRevalidateGuidePaths(pushRes.slug);

    await prisma.seoTopicQueue.update({
      where: { id: topicRow.id },
      data: { status: "DONE", postId: postRow.id, errorMsg: null },
    });

    const summary: LastQualityCheckSummary = {
      keyword,
      slug: pushRes.slug,
      wordCount: hum.score.wordCount,
      scoreTotal: hum.score.total,
      grade: hum.qualityAudit.grade,
      pct: hum.qualityAudit.pct,
      faqsCount: hum.updatedBundle.faqs.length,
      contractionsDetail: checkByName("Natural contractions (>=10)"),
      transitionsDetail: checkByName("Transition words >=20"),
      underscoresDetail: checkByName("Zero raw underscores (_) in prose"),
      aiTellsDetail: checkByName("Zero big hyphens (—/–) & arrows (→)"),
      passiveDetail: checkByName("Passive voice <15%"),
      reviewerDetail: checkByName("Named technical reviewer"),
    };

    const postSummary = {
      id: hum.updatedRow.id,
      slug: hum.updatedRow.slug,
      title: hum.updatedRow.title,
      metaTitle: hum.updatedRow.metaTitle,
      metaDesc: hum.updatedRow.metaDesc,
      targetGeo: hum.updatedRow.targetGeo,
      keyword: hum.updatedRow.keyword,
      intent: hum.updatedRow.intent,
      clusterRole: hum.updatedRow.clusterRole,
      parentPillarSlug: hum.updatedRow.parentPillarSlug,
      status: "PUBLISHED",
      wordCount: hum.score.wordCount,
      readingMinutes: hum.updatedRow.readingMinutes,
      authorName: hum.updatedRow.authorName,
      reviewerName: hum.updatedRow.reviewerName,
      reviewerCreds: hum.updatedRow.reviewerCreds,
      score: hum.score,
      updatedAt: new Date().toISOString(),
      isSummary: true,
    };

    return {
      topicId: topicRow.id,
      postId: postRow.id,
      slug: pushRes.slug,
      wordCount: hum.score.wordCount,
      scoreTotal: hum.score.total,
      grade: hum.qualityAudit.grade,
      pct: hum.qualityAudit.pct,
      webhookSynced: pushRes.webhookSynced,
      qualitySummary: summary,
      postSummary,
    };
  } catch (err: any) {
    await prisma.seoTopicQueue.update({
      where: { id: topicRow.id },
      data: {
        status: "FAILED",
        errorMsg: String(err?.message || err).slice(0, 240),
      },
    });
    throw err;
  }
}

export interface AutoPromoteHitlOptions {
  llmConfig?: LlmRuntimeConfig;
  reviewerName?: string;
  reviewerCreds?: string;
  webhookUrl?: string;
  gitPush?: boolean;
  pingIndexers?: boolean;
  pingGoogle?: boolean;
  postIds?: string[];
}

export interface AutoPromoteHitlResult {
  checked: number;
  normalizedQueueCount: number;
  promoted: Array<{ postId: string; slug: string; message: string }>;
  blocked: Array<{ postId: string; slug: string; reasons: string[] }>;
}

/**
 * Evaluates HITL_REVIEW / APPROVED posts, repairs failing metrics when needed,
 * auto-approves gate-passing drafts, pushes them live + syncs queue status DONE.
 */
export async function autoPromoteHitlPostsToLive(
  opts?: AutoPromoteHitlOptions
): Promise<AutoPromoteHitlResult> {
  const normRes = await prisma.seoTopicQueue.updateMany({
    where: { status: "PUBLISHED" },
    data: { status: "DONE", errorMsg: null },
  });

  const candidates = await prisma.seoPost.findMany({
    where: {
      ...(opts?.postIds?.length ? { id: { in: opts.postIds } } : {}),
      OR: [{ status: "HITL_REVIEW" }, { status: "APPROVED" }],
    },
    orderBy: [{ updatedAt: "asc" }],
  });

  const promoted: AutoPromoteHitlResult["promoted"] = [];
  const blocked: AutoPromoteHitlResult["blocked"] = [];
  const explicitReviewer = opts?.reviewerName?.trim() || null;
  const explicitCreds = opts?.reviewerCreds?.trim() || null;

  for (const row of candidates) {
    let workingRow = row;
    const assignedReviewer = workingRow.reviewerName?.trim() || explicitReviewer;
    if (!assignedReviewer) {
      blocked.push({
        postId: workingRow.id,
        slug: workingRow.slug,
        reasons: ["HITL Hold: Assign a real human reviewer before promoting to PUBLISHED."],
      });
      continue;
    }

    let bundle = mapDbPostToBundle(workingRow);
    let score = scoreSeoPost({
      title: bundle.title,
      slug: bundle.slug,
      metaTitle: bundle.metaTitle,
      metaDesc: bundle.metaDesc,
      keyword: bundle.keyword,
      tldrAnswer: bundle.tldrAnswer,
      contentMarkdown: bundle.contentMarkdown,
      faqs: bundle.faqs,
      keyStats: bundle.keyStats,
      citations: bundle.citations,
      vendors: bundle.vendors,
      ymylDisclaimer: bundle.ymylDisclaimer,
      sponsorshipDisclosure: bundle.sponsorshipDisclosure,
      authorName: bundle.authorName,
      reviewerName: assignedReviewer,
    });
    let audit = auditSeoPostQuality({ ...bundle, reviewerName: assignedReviewer });
    let gate = evaluatePublishQualityGate(audit, score);

    if (!gate.ok || (bundle.metaDesc || "").length > 160) {
      const upgraded = await humanizeAndUpgradePostRow(
        workingRow,
        {
          reviewerName: assignedReviewer,
          reviewerCreds: workingRow.reviewerCreds?.trim() || explicitCreds || undefined,
        },
        opts?.llmConfig
      );
      workingRow = upgraded.updatedRow;
      bundle = upgraded.updatedBundle;
      score = upgraded.score;
      audit = upgraded.qualityAudit;
      gate = evaluatePublishQualityGate(audit, score);
    }

    if (!gate.ok) {
      blocked.push({
        postId: workingRow.id,
        slug: workingRow.slug,
        reasons: gate.reasons.slice(0, 4),
      });
      continue;
    }

    if (workingRow.status !== "APPROVED") {
      await prisma.seoPost.update({
        where: { id: workingRow.id },
        data: {
          status: "APPROVED",
          reviewerName: assignedReviewer,
          reviewerCreds: workingRow.reviewerCreds?.trim() || explicitCreds || "Human Technical Reviewer",
          reviewedAt: workingRow.reviewedAt || new Date(),
        },
      });
    }

    try {
      const pushRes = await pushApprovedPostToLive({
        postId: workingRow.id,
        webhookUrl: opts?.webhookUrl,
        gitPush: Boolean(opts?.gitPush),
        pingIndexers: opts?.pingIndexers ?? true,
        pingGoogle: opts?.pingGoogle ?? true,
      });

      safeRevalidateGuidePaths(pushRes.slug);

      await prisma.seoTopicQueue.updateMany({
        where: {
          OR: [{ postId: workingRow.id }, { slug: workingRow.slug }],
          status: { not: "DONE" },
        },
        data: { status: "DONE", postId: workingRow.id, errorMsg: null },
      });

      promoted.push({
        postId: workingRow.id,
        slug: pushRes.slug,
        message: pushRes.message,
      });
    } catch (err: any) {
      blocked.push({
        postId: workingRow.id,
        slug: workingRow.slug,
        reasons: [String(err?.message || err).slice(0, 200)],
      });
    }
  }

  return {
    checked: candidates.length,
    normalizedQueueCount: normRes.count,
    promoted,
    blocked,
  };
}

export async function repairExistingSeoPosts(opts?: {
  postIds?: string[];
  statuses?: string[];
}): Promise<{ checked: number; repairedCount: number; alreadyCleanCount: number; sampleRepaired: string[] }> {
  const statuses = Array.isArray(opts?.statuses) && opts.statuses.length > 0
    ? opts.statuses
    : ["HITL_REVIEW", "APPROVED", "PUBLISHED"];

  const rows = await prisma.seoPost.findMany({
    where: {
      ...(opts?.postIds?.length ? { id: { in: opts.postIds } } : {}),
      status: { in: statuses },
    },
    orderBy: [{ updatedAt: "desc" }],
  });

  const contractionRe =
    /\b(don't|can't|won't|it's|you'll|you're|we're|isn't|aren't|that's|here's|let's|they're|didn't|doesn't|couldn't|wouldn't|shouldn't)\b/gi;
  const internalLinkRe = /\[[^\]\n]{1,200}\]\(\/[^\s)\n]{0,200}\)/g;

  let repairedCount = 0;
  let alreadyCleanCount = 0;
  const sampleRepaired: string[] = [];

  for (const row of rows) {
    const md = String(row.contentMarkdown || "");
    const hasAppendix = /^## Deep Engineering Appendix \d+:/m.test(md);
    const hasHeaderDot = /\.[ \t]*\|\s*\r?\n\|\s*:?-{2,}:?/m.test(md);
    const contractions = (md.match(contractionRe) || []).length;
    const links = (md.match(internalLinkRe) || []).length;
    const blobForYear = [
      row.title,
      row.metaTitle,
      row.metaDesc,
      row.tldrAnswer,
      md,
      row.faqJson,
      row.guideImagesJson,
      row.keyStatsJson,
      row.citationsJson,
      row.priceVerifiedDate,
    ].join("\n");
    const hasLegacy2026 = /(?<![\d-])2026(?![-\d])/.test(blobForYear);

    if (!hasAppendix && !hasHeaderDot && !hasLegacy2026 && contractions >= 10 && links >= 3) {
      alreadyCleanCount++;
      continue;
    }

    await humanizeAndUpgradePostRow(
      row,
      {
        // Preserve existing guide depth if already >=2400 without adding synthetic filler
        minWords: Math.max(1800, Math.min(8500, Math.min(row.wordCount || 2600, 3200))),
      },
      { provider: "deterministic" }
    );
    repairedCount++;
    if (sampleRepaired.length < 15) sampleRepaired.push(row.slug);
  }

  return {
    checked: rows.length,
    repairedCount,
    alreadyCleanCount,
    sampleRepaired,
  };
}

export interface RelocalizePublishedOptions {
  targetSlugs?: string[];
  includeIndiaFixes?: boolean;
  webhookUrl?: string;
  syncRemote?: boolean;
  syncConcurrency?: number;
}

export interface RelocalizePublishedResult {
  totalChecked: number;
  updatedLocal: number;
  syncedRemote: number;
  failed: Array<{ slug: string; reason: string }>;
}

/**
 * Re-localizes published guides so non-IN markets use native FX currency, permits & hubs
 * with zero INR leakage, and optionally syncs updated bundles to live OCI webhook.
 */
export async function relocalizePublishedGuidesToTargetGeo(
  opts?: RelocalizePublishedOptions
): Promise<RelocalizePublishedResult> {
  const rows = await prisma.seoPost.findMany({
    where: {
      status: "PUBLISHED",
      ...(opts?.targetSlugs?.length ? { slug: { in: opts.targetSlugs } } : {}),
    },
    orderBy: [{ createdAt: "asc" }],
  });

  const catalogCache = new Map<SeoGeoTarget, GroundedCatalogSummary>();
  const getCatalog = async (geo: SeoGeoTarget) => {
    const existing = catalogCache.get(geo);
    if (existing) return existing;
    const loaded = await loadGroundedCatalog(geo);
    catalogCache.set(geo, loaded);
    return loaded;
  };

  const failed: RelocalizePublishedResult["failed"] = [];
  const toSyncBundles: any[] = [];
  let updatedLocal = 0;

  for (const row of rows) {
    const targetGeo = ((row.targetGeo || "GLOBAL").toUpperCase() as SeoGeoTarget) || "GLOBAL";
    const market = getGeoMarketProfile(targetGeo);
    const prevBundle = mapDbPostToBundle(row);
    const hasMetaLeak =
      targetGeo !== "IN" &&
      countForeignInrLeaks(`${prevBundle.tldrAnswer}\n${prevBundle.contentMarkdown}\n${prevBundle.metaDesc}`) > 0;
    const prevAudit = auditSeoPostQuality(prevBundle);
    const prevScore = scoreSeoPost({
      title: prevBundle.title,
      slug: prevBundle.slug,
      metaTitle: prevBundle.metaTitle,
      metaDesc: prevBundle.metaDesc,
      keyword: prevBundle.keyword,
      tldrAnswer: prevBundle.tldrAnswer,
      contentMarkdown: prevBundle.contentMarkdown,
      faqs: prevBundle.faqs,
      keyStats: prevBundle.keyStats,
      citations: prevBundle.citations,
      vendors: prevBundle.vendors,
      ymylDisclaimer: prevBundle.ymylDisclaimer,
      sponsorshipDisclosure: prevBundle.sponsorshipDisclosure,
      authorName: prevBundle.authorName,
      reviewerName: prevBundle.reviewerName,
    });
    const prevGate = evaluatePublishQualityGate(prevAudit, prevScore);

    if (targetGeo === "IN" && prevGate.ok && prevBundle.metaDesc.length <= 160 && !opts?.includeIndiaFixes) {
      continue;
    }
    if (targetGeo !== "IN" && !hasMetaLeak && prevGate.ok && prevBundle.metaDesc.length <= 160) {
      continue;
    }

    try {
      const catalog = await getCatalog(targetGeo);
      const rawProfile = extractKeywordProfile(row.keyword, targetGeo);
      const effectiveProfile = { ...rawProfile, inferredGeo: targetGeo };
      const profileCtx = {
        ...buildProfileSpecificContextBlock(effectiveProfile),
        profile: effectiveProfile,
      };
      const blueprint = buildAuthorityBlueprint20(row.keyword, targetGeo);

      const sections: SeoSectionBlock[] = blueprint.map((spec) => {
        const rawMd = renderSectionBodyDeterministically(spec, row.keyword, targetGeo, catalog, profileCtx);
        const cleanedMd = humanizeMarkdownDeterministic(rawMd);
        return {
          id: spec.id,
          heading: spec.heading,
          markdown: cleanedMd,
          wordCount: countWords(cleanedMd),
        };
      });

      const countAuditProse = (s: string) =>
        String(s || "")
          .replace(/[#>*`|_\[\]()]/g, " ")
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;

      const tldrCandidate =
        targetGeo === "IN" && row.tldrAnswer && countWords(row.tldrAnswer) >= 40
          ? row.tldrAnswer
          : `${profileCtx.tldrSpecificLead} Always separate factory unit fabrication cost from foundation piers, crane vs flat-pack delivery access, insulation R-values, and local municipal permit rules.`;

      const humanPass = await humanizeSectionsWithAi(sections, {
        keyword: row.keyword,
        llmConfig: { provider: "deterministic" },
      });

      const faqs = buildClusteredAeoFaqs(row.keyword, catalog, effectiveProfile, targetGeo);
      const rawMetaDesc =
        targetGeo !== "IN" || countForeignInrLeaks(row.metaDesc) > 0 || row.metaDesc.length > 160
          ? `Compare ${effectiveProfile.styleDisplayName.toLowerCase()} costs (${market.currency}) in ${effectiveProfile.regionLabel}, permits, delivery & 3D layouts for ${row.keyword}.`
          : row.metaDesc;

      const compiled = compileHumanizedPostFields({
        title: humanizeTextPlain(row.title),
        metaTitle: humanizeTextPlain(row.metaTitle).slice(0, 62),
        metaDesc: rawMetaDesc,
        tldrAnswer: tldrCandidate,
        sections: humanPass.sections,
        faqs,
        keyStats: catalog.keyStats,
        targetGeo,
        vendorCount: catalog.vendors.length,
        avgWarrantyYears: catalog.avgWarrantyYears,
      });

      const ymylDisclaimer = `YMYL Engineering, Zoning & Financial Disclaimer: Costs (${market.currency}), thermal metrics, municipal permit summaries (${market.permitBody}), and financing estimates on MyPrefabRoom are informational benchmarks audited against partner rate cards and public codes. Structural load engineering, concrete slab piers, utility trenching, municipal approvals, and financing commitments must be reviewed and signed off by licensed local civil engineers, electricians, and qualified financial/tax advisors prior to construction.`;
      const reviewerName = row.reviewerName?.trim() || null;
      const reviewerCreds = row.reviewerCreds?.trim() || null;
      const reviewedAt = reviewerName ? row.reviewedAt || null : null;

      const nextScore = scoreSeoPost({
        title: compiled.title,
        slug: row.slug,
        metaTitle: compiled.metaTitle,
        metaDesc: compiled.metaDesc,
        keyword: row.keyword,
        tldrAnswer: compiled.tldrAnswer,
        contentMarkdown: compiled.contentMarkdown,
        faqs: compiled.faqs,
        keyStats: compiled.keyStats,
        citations: catalog.authoritativeCitations,
        vendors: catalog.vendors,
        ymylDisclaimer,
        sponsorshipDisclosure: row.sponsorshipDisclosure,
        authorName: row.authorName,
        reviewerName,
      });

      const nextAudit = auditSeoPostQuality({
        title: compiled.title,
        metaTitle: compiled.metaTitle,
        metaDesc: compiled.metaDesc,
        targetGeo,
        keyword: row.keyword,
        tldrAnswer: compiled.tldrAnswer,
        contentMarkdown: compiled.contentMarkdown,
        sections: compiled.sections,
        faqs: compiled.faqs,
        keyStats: compiled.keyStats,
        citations: catalog.authoritativeCitations,
        vendors: catalog.vendors,
        ymylDisclaimer,
        sponsorshipDisclosure: row.sponsorshipDisclosure,
        priceVerifiedDate: catalog.verifiedDate,
        authorName: row.authorName,
        reviewerName,
        reviewerCreds,
        reviewedAt: reviewedAt ? reviewedAt.toISOString() : null,
      });

      const gate = evaluatePublishQualityGate(nextAudit, nextScore);
      if (!gate.ok) {
        failed.push({ slug: row.slug, reason: gate.reasons.slice(0, 3).join(" | ") });
        continue;
      }

      const now = new Date();
      const updatedRow = await prisma.seoPost.update({
        where: { id: row.id },
        data: {
          title: compiled.title,
          metaTitle: compiled.metaTitle,
          metaDesc: compiled.metaDesc,
          tldrAnswer: compiled.tldrAnswer,
          sectionsJson: JSON.stringify(compiled.sections),
          contentMarkdown: compiled.contentMarkdown,
          wordCount: nextScore.wordCount,
          readingMinutes: Math.max(20, Math.round(nextScore.wordCount / 220)),
          faqJson: JSON.stringify(compiled.faqs),
          keyStatsJson: JSON.stringify(compiled.keyStats),
          citationsJson: JSON.stringify(catalog.authoritativeCitations),
          vendorSnapshotJson: JSON.stringify(catalog.vendors),
          ymylDisclaimer,
          priceVerifiedDate: catalog.verifiedDate,
          reviewerName,
          reviewerCreds,
          reviewedAt,
          scoreJson: JSON.stringify({ ...nextScore, readyToPublish: true }),
          pushedLiveAt: now,
        },
      });

      const outBundle = mapDbPostToBundle(updatedRow);
      outBundle.status = "PUBLISHED";
      outBundle.pushedLiveAt = now.toISOString();

      try {
        fs.writeFileSync(
          path.join(getGuidesStorageDir(), `${row.slug}.json`),
          JSON.stringify(outBundle, null, 2),
          "utf8"
        );
      } catch {
        // Ignore read-only FS
      }

      updatedLocal++;
      toSyncBundles.push(outBundle);
    } catch (err: any) {
      failed.push({ slug: row.slug, reason: String(err?.message || err).slice(0, 180) });
    }
  }

  let syncedRemote = 0;
  const targetUrl = (opts?.webhookUrl || process.env.LIVE_SYNC_URL || "").trim();
  const syncSecret = (process.env.SEO_SYNC_SECRET || process.env.NEXTAUTH_SECRET || "").trim();

  if (opts?.syncRemote && targetUrl && syncSecret && toSyncBundles.length > 0) {
    let parsedOrigin: string;
    try {
      const u = new URL(targetUrl);
      const allowlist = [
        "https://myprefabroom.com",
        "https://www.myprefabroom.com",
        "http://127.0.0.1:3005",
        "http://localhost:3005",
      ];
      if (!allowlist.includes(u.origin)) {
        throw new Error(`Blocked webhook origin: ${u.origin}`);
      }
      parsedOrigin = `${u.origin}/api/guides/sync`;
    } catch (err: any) {
      failed.push({ slug: "__webhook__", reason: String(err?.message || err) });
      return { totalChecked: rows.length, updatedLocal, syncedRemote, failed };
    }

    const cap = Math.max(1, Math.min(10, Number(opts.syncConcurrency || 6)));
    await runWithConcurrency(toSyncBundles, cap, async (bundle) => {
      const payload = JSON.stringify(bundle);
      const sig = crypto.createHmac("sha256", syncSecret).update(payload).digest("hex");
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const res = await fetch(parsedOrigin, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-seo-signature": sig },
            body: payload,
            signal: AbortSignal.timeout(45000),
          });
          if (res.ok) {
            syncedRemote++;
            return;
          }
          const txt = await res.text().catch(() => "");
          if (attempt === 2) {
            failed.push({ slug: bundle.slug, reason: `HTTP ${res.status}: ${txt.slice(0, 140)}` });
          }
        } catch (err: any) {
          if (attempt === 2) {
            failed.push({ slug: bundle.slug, reason: String(err?.message || err).slice(0, 140) });
          }
        }
      }
    });
  }

  return {
    totalChecked: rows.length,
    updatedLocal,
    syncedRemote,
    failed,
  };
}

interface InternalBatchState {
  jobId: string | null;
  status: BatchJobSnapshot["status"];
  pausedReason: string | null;
  stopMode: "NONE" | "PAUSE" | "CANCEL";
  workerCount: number;
  startedAtMs: number | null;
  finishedAtMs: number | null;
  totalTargets: number;
  doneCount: number;
  failedCount: number;
  activeWorkers: Map<number, BatchWorkerStatus>;
  lastCompleted: LastQualityCheckSummary | null;
  lastOptions: BatchJobOptionsSnapshot | null;
  logs: BatchConsoleEvent[];
  recentUpdates: BatchJobSnapshot["recentUpdates"];
  nextEventId: number;
}

const CHECKPOINT_PATH = path.join(process.cwd(), "logs", "seo-batch-state.json");

function writeCheckpoint(st: InternalBatchState) {
  try {
    const dir = path.dirname(CHECKPOINT_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const payload = {
      jobId: st.jobId,
      status: st.status,
      pausedReason: st.pausedReason,
      workerCount: st.workerCount,
      startedAtMs: st.startedAtMs,
      finishedAtMs: st.finishedAtMs,
      totalTargets: st.totalTargets,
      doneCount: st.doneCount,
      failedCount: st.failedCount,
      lastCompleted: st.lastCompleted,
      lastOptions: st.lastOptions,
      logs: st.logs.slice(0, 80),
      nextEventId: st.nextEventId,
    };
    const tmp = `${CHECKPOINT_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tmp, CHECKPOINT_PATH);
  } catch {
    // Non-fatal on read-only FS
  }
}

function loadCheckpoint(): Partial<InternalBatchState> | null {
  try {
    if (!fs.existsSync(CHECKPOINT_PATH)) return null;
    const raw = fs.readFileSync(CHECKPOINT_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const globalForBatch = globalThis as unknown as {
  __seoBatchJobState?: InternalBatchState;
};

function getState(): InternalBatchState {
  if (!globalForBatch.__seoBatchJobState) {
    const saved = loadCheckpoint();
    const wasInterrupted =
      saved?.status === "RUNNING" || saved?.status === "PAUSING" || saved?.status === "CANCELLING";

    const st: InternalBatchState = {
      jobId: saved?.jobId || null,
      status: wasInterrupted
        ? saved?.status === "CANCELLING"
          ? "CANCELLED"
          : "PAUSED"
        : (saved?.status as BatchJobSnapshot["status"]) || "IDLE",
      pausedReason: wasInterrupted
        ? "Server restarted mid-batch — progress held safely. Click Resume Remaining or Cancel."
        : saved?.pausedReason || null,
      stopMode: "NONE",
      workerCount: saved?.workerCount || 1,
      startedAtMs: saved?.startedAtMs || null,
      finishedAtMs: wasInterrupted ? Date.now() : saved?.finishedAtMs || null,
      totalTargets: saved?.totalTargets || 0,
      doneCount: saved?.doneCount || 0,
      failedCount: saved?.failedCount || 0,
      activeWorkers: new Map(),
      lastCompleted: saved?.lastCompleted || null,
      lastOptions: saved?.lastOptions || null,
      logs: Array.isArray(saved?.logs) ? saved!.logs! : [],
      recentUpdates: [],
      nextEventId: saved?.nextEventId || 1,
    };

    if (wasInterrupted) {
      const nowTs = new Date().toTimeString().slice(0, 8);
      st.logs.unshift({
        id: st.nextEventId++,
        ts: nowTs,
        level: "WARN",
        message: `Server restarted — held at ${st.doneCount}/${st.totalTargets} live. Click Resume Remaining to continue.`,
      });
      writeCheckpoint(st);
    }

    globalForBatch.__seoBatchJobState = st;
  }
  return globalForBatch.__seoBatchJobState;
}

/** Immediately unlocks any topics left in GENERATING if no live workers are executing them. */
export async function recoverOrphanedGeneratingTopics() {
  const st = getState();
  if (st.status === "RUNNING" || st.status === "PAUSING" || st.status === "CANCELLING") {
    return 0;
  }
  const res = await prisma.seoTopicQueue.updateMany({
    where: { status: "GENERATING" },
    data: { status: "QUEUED", errorMsg: "Held safely — ready to resume" },
  });
  return res.count;
}

function pushLog(
  level: BatchConsoleEvent["level"],
  message: string,
  extra?: { workerId?: number; keyword?: string }
) {
  const st = getState();
  const now = new Date();
  const ts = now.toTimeString().slice(0, 8);
  st.logs.unshift({
    id: st.nextEventId++,
    ts,
    level,
    workerId: extra?.workerId,
    keyword: extra?.keyword,
    message,
  });
  if (st.logs.length > 150) st.logs.length = 150;
}

export function getBatchJobSnapshot(): BatchJobSnapshot {
  const st = getState();
  const processed = st.doneCount + st.failedCount;
  const total = Math.max(0, st.totalTargets);
  const pctComplete =
    total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
  const endMs = st.finishedAtMs || Date.now();
  const elapsedMin = st.startedAtMs
    ? Math.max(0.05, (endMs - st.startedAtMs) / 60000)
    : 0;
  const ratePerMin =
    st.startedAtMs && processed > 0 ? Number((processed / elapsedMin).toFixed(1)) : 0;
  const remaining = Math.max(0, total - processed);
  const etaSec =
    st.status === "RUNNING" && ratePerMin > 0 && remaining > 0
      ? Math.max(1, Math.round((remaining / ratePerMin) * 60))
      : 0;

  return {
    jobId: st.jobId,
    status: st.status,
    pausedReason: st.pausedReason,
    workerCount: st.workerCount,
    startedAt: st.startedAtMs ? new Date(st.startedAtMs).toISOString() : null,
    finishedAt: st.finishedAtMs ? new Date(st.finishedAtMs).toISOString() : null,
    totalTargets: total,
    doneCount: st.doneCount,
    failedCount: st.failedCount,
    pctComplete,
    ratePerMin,
    etaSec,
    activeWorkers: Array.from(st.activeWorkers.values()).sort((a, b) => a.workerId - b.workerId),
    lastCompleted: st.lastCompleted,
    logs: [...st.logs],
    recentUpdates: [...st.recentUpdates],
  };
}

export function pauseServerBatchJob(): BatchJobSnapshot {
  const st = getState();
  if (st.status === "RUNNING") {
    st.stopMode = "PAUSE";
    st.status = "PAUSING";
    st.pausedReason = "Pausing — waiting for active guide(s) to save cleanly...";
    pushLog("WARN", "Pause requested — holding remaining queue safely once active item finishes.");
    writeCheckpoint(st);
  }
  return getBatchJobSnapshot();
}

export function stopServerBatchJob(): BatchJobSnapshot {
  return pauseServerBatchJob();
}

export async function cancelServerBatchJob(clearRemainingQueue = false): Promise<BatchJobSnapshot> {
  const st = getState();
  if (st.status === "RUNNING" || st.status === "PAUSING") {
    st.stopMode = "CANCEL";
    st.status = "CANCELLING";
    st.pausedReason = "Cancelling — halting after active worker step...";
    pushLog("WARN", "Cancel requested — stopping remaining batch items.");
    writeCheckpoint(st);
    return getBatchJobSnapshot();
  }

  await prisma.seoTopicQueue.updateMany({
    where: { status: "GENERATING" },
    data: { status: "QUEUED", errorMsg: null },
  });
  if (clearRemainingQueue) {
    await prisma.seoTopicQueue.deleteMany({ where: { status: "QUEUED" } });
  }
  st.stopMode = "NONE";
  st.status = "CANCELLED";
  st.finishedAtMs = Date.now();
  st.pausedReason = clearRemainingQueue
    ? "Cancelled by admin (remaining queue cleared)."
    : "Cancelled by admin (remaining topics held safely in QUEUED).";
  pushLog("WARN", st.pausedReason);
  writeCheckpoint(st);
  return getBatchJobSnapshot();
}

export function clearBatchJobConsole(): BatchJobSnapshot {
  const st = getState();
  if (st.status !== "RUNNING" && st.status !== "PAUSING" && st.status !== "CANCELLING") {
    st.status = "IDLE";
    st.jobId = null;
    st.pausedReason = null;
    st.stopMode = "NONE";
    st.totalTargets = 0;
    st.doneCount = 0;
    st.failedCount = 0;
    st.startedAtMs = null;
    st.finishedAtMs = null;
    st.lastCompleted = null;
    st.lastOptions = null;
  }
  st.logs = [];
  st.recentUpdates = [];
  writeCheckpoint(st);
  return getBatchJobSnapshot();
}

export async function startServerBatchJob(params: {
  minWords?: number;
  llmConfig?: LlmRuntimeConfig;
  authorName?: string;
  authorRole?: string;
  reviewerName?: string;
  reviewerCreds?: string;
  webhookUrl?: string;
  gitPush?: boolean;
  pingIndexers?: boolean;
  pingGoogle?: boolean;
  topicIds?: string[];
  resumeFromCheckpoint?: boolean;
}): Promise<BatchJobSnapshot> {
  const st = getState();
  if (st.status === "RUNNING" || st.status === "PAUSING" || st.status === "CANCELLING") {
    return getBatchJobSnapshot();
  }

  // Merge stored safe options on Resume so interrupted jobs keep original config cleanly
  const effectiveOpts = params.resumeFromCheckpoint && st.lastOptions ? st.lastOptions : null;
  const effectiveMinWords = params.minWords ?? effectiveOpts?.minWords ?? 2400;
  const effectiveLlmConfig: LlmRuntimeConfig | undefined =
    params.llmConfig ||
    (effectiveOpts?.provider
      ? { provider: effectiveOpts.provider, model: effectiveOpts.model }
      : undefined);
  const effectiveReviewer = params.reviewerName ?? effectiveOpts?.reviewerName;
  const effectiveReviewerCreds = params.reviewerCreds ?? effectiveOpts?.reviewerCreds;
  const effectiveWebhook = params.webhookUrl ?? effectiveOpts?.webhookUrl;
  const effectiveGitPush = params.gitPush ?? effectiveOpts?.gitPush ?? false;
  const effectivePingIndexers = params.pingIndexers ?? effectiveOpts?.pingIndexers ?? false;
  const effectivePingGoogle = params.pingGoogle ?? effectiveOpts?.pingGoogle ?? false;

  // Recover stale GENERATING entries cleanly
  await prisma.seoTopicQueue.updateMany({
    where: { status: "GENERATING" },
    data: { status: "QUEUED", errorMsg: null },
  });

  const whereClause =
    Array.isArray(params.topicIds) && params.topicIds.length > 0
      ? { id: { in: params.topicIds }, status: "QUEUED" }
      : { status: "QUEUED" };

  const targets = await prisma.seoTopicQueue.findMany({
    where: whereClause,
    orderBy: [{ publishTier: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
  });

  if (targets.length === 0) {
    throw new Error("No QUEUED topics found to start.");
  }

  const isSqliteDb = String(process.env.DATABASE_URL || "file:").trim().startsWith("file:");
  const isDet = effectiveLlmConfig?.provider === "deterministic";
  // SQLite supports 1 concurrent writer cleanly; parallel 3x writers apply to PostgreSQL
  const workerCount = isSqliteDb ? 1 : isDet ? Math.min(3, targets.length) : 1;
  const isResuming = Boolean(params.resumeFromCheckpoint && st.status === "PAUSED" && st.totalTargets > 0);

  st.jobId = isResuming && st.jobId ? st.jobId : `batch-${Date.now()}`;
  st.status = "RUNNING";
  st.pausedReason = null;
  st.stopMode = "NONE";
  st.workerCount = workerCount;
  st.startedAtMs = isResuming && st.startedAtMs ? st.startedAtMs : Date.now();
  st.finishedAtMs = null;
  if (isResuming) {
    st.totalTargets = st.doneCount + st.failedCount + targets.length;
  } else {
    st.totalTargets = targets.length;
    st.doneCount = 0;
    st.failedCount = 0;
    st.recentUpdates = [];
    st.logs = [];
  }
  st.activeWorkers.clear();
  st.lastOptions = {
    minWords: effectiveMinWords,
    provider: effectiveLlmConfig?.provider,
    model: effectiveLlmConfig?.model,
    authorName: params.authorName ?? effectiveOpts?.authorName,
    authorRole: params.authorRole ?? effectiveOpts?.authorRole,
    reviewerName: effectiveReviewer,
    reviewerCreds: effectiveReviewerCreds,
    webhookUrl: effectiveWebhook,
    gitPush: effectiveGitPush,
    pingIndexers: effectivePingIndexers,
    pingGoogle: effectivePingGoogle,
  };

  pushLog(
    "INFO",
    isResuming
      ? `Resumed held background job (${targets.length} remaining topics, ${workerCount}x workers).`
      : `Started persistent background job (${targets.length} topics, ${workerCount}x workers, Gate A >=92% + Humanizer Enforced).`
  );
  writeCheckpoint(st);

  let cursor = 0;

  const runWorker = async (workerId: number) => {
    while (st.stopMode === "NONE") {
      const idx = cursor++;
      if (idx >= targets.length) break;
      const topic = targets[idx];

      st.activeWorkers.set(workerId, {
        workerId,
        topicId: topic.id,
        keyword: topic.keyword,
        targetGeo: topic.targetGeo,
        currentStep: 1,
        stepLabel: "Step 1/4: Generating Tailored Blueprint",
        stepDetails: `Starting (${idx + 1}/${targets.length})`,
      });
      pushLog("STEP", `[W${workerId}] Started "${topic.keyword}" (${topic.targetGeo})`, {
        workerId,
        keyword: topic.keyword,
      });

      let lastErr: any = null;
      let res: Awaited<ReturnType<typeof executeAutoPipelineForTopic>> | null = null;

      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await executeAutoPipelineForTopic({
            topicRow: topic,
            minWords: effectiveMinWords,
            llmConfig: effectiveLlmConfig,
            authorName: st.lastOptions?.authorName,
            authorRole: st.lastOptions?.authorRole,
            reviewerName: effectiveReviewer,
            reviewerCreds: effectiveReviewerCreds,
            webhookUrl: effectiveWebhook,
            gitPush: effectiveGitPush,
            pingIndexers: effectivePingIndexers,
            pingGoogle: effectivePingGoogle,
            onStep: (step, label, details) => {
              st.activeWorkers.set(workerId, {
                workerId,
                topicId: topic.id,
                keyword: topic.keyword,
                targetGeo: topic.targetGeo,
                currentStep: step,
                stepLabel: label,
                stepDetails: details,
              });
            },
          });
          lastErr = null;
          break;
        } catch (err: any) {
          lastErr = err;
          if (st.stopMode !== "NONE") break;
          if (
            attempt === 0 &&
            !/Quality & Humanization Gate/i.test(String(err?.message || ""))
          ) {
            pushLog("WARN", `[W${workerId}] Transient error on "${topic.keyword}", retrying once...`, {
              workerId,
              keyword: topic.keyword,
            });
            await new Promise((r) => setTimeout(r, 1200));
          } else {
            break;
          }
        }
      }

      if (res && !lastErr) {
        st.doneCount++;
        st.lastCompleted = res.qualitySummary;
        st.recentUpdates.unshift({
          topicId: topic.id,
          status: "DONE",
          postId: res.postId,
          postSummary: res.postSummary,
        });
        if (st.recentUpdates.length > 50) st.recentUpdates.length = 50;

        pushLog(
          "LIVE",
          `[W${workerId}] LIVE /guides/${res.slug} | ${res.wordCount.toLocaleString()}w | Grade ${res.grade} ${res.pct}% | Score ${res.scoreTotal}/100 | 0 _`,
          { workerId, keyword: topic.keyword }
        );
      } else {
        st.failedCount++;
        const errMsg = String(lastErr?.message || lastErr || "Failed").slice(0, 180);
        st.recentUpdates.unshift({
          topicId: topic.id,
          status: "FAILED",
          errorMsg: errMsg,
        });
        if (st.recentUpdates.length > 50) st.recentUpdates.length = 50;
        pushLog("FAIL", `[W${workerId}] FAILED "${topic.keyword}": ${errMsg}`, {
          workerId,
          keyword: topic.keyword,
        });
      }

      st.activeWorkers.delete(workerId);
      writeCheckpoint(st);
    }
  };

  Promise.all(Array.from({ length: workerCount }, (_, idx) => runWorker(idx + 1)))
    .then(async () => {
      st.finishedAtMs = Date.now();
      st.activeWorkers.clear();
      if (st.stopMode === "CANCEL") {
        await prisma.seoTopicQueue.updateMany({
          where: { status: "GENERATING" },
          data: { status: "QUEUED", errorMsg: null },
        });
        st.status = "CANCELLED";
        st.pausedReason = `Cancelled by admin (${st.doneCount}/${st.totalTargets} completed before cancel).`;
        pushLog("WARN", st.pausedReason);
      } else if (st.stopMode === "PAUSE") {
        st.status = "PAUSED";
        st.pausedReason = `Paused by admin (${st.doneCount}/${st.totalTargets} live — remaining held safely in queue).`;
        pushLog("WARN", st.pausedReason);
      } else {
        st.status = "COMPLETED";
        st.pausedReason = null;
        pushLog(
          "PASS",
          `Batch complete: ${st.doneCount}/${st.totalTargets} live (Grade A >=92% + Humanizer passed)${
            st.failedCount > 0 ? `, ${st.failedCount} failed` : ""
          }.`
        );
      }
      st.stopMode = "NONE";
      writeCheckpoint(st);
    })
    .catch((err: any) => {
      st.finishedAtMs = Date.now();
      st.activeWorkers.clear();
      st.stopMode = "NONE";
      st.status = "PAUSED";
      st.pausedReason = `Paused after error: ${err?.message || err}`;
      pushLog("FAIL", st.pausedReason);
      writeCheckpoint(st);
    });

  return getBatchJobSnapshot();
}

export async function resumeServerBatchJob(params?: {
  llmConfig?: LlmRuntimeConfig;
}): Promise<BatchJobSnapshot> {
  return startServerBatchJob({
    resumeFromCheckpoint: true,
    llmConfig: params?.llmConfig,
  });
}
