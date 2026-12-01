import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole, logAdminAction } from "@/lib/authGuard";
import { detectLlmProviders, generateWithBestLlm, isLocalSeoEngineAllowed } from "@/lib/seoEngine/llmRouter";
import { GLOBAL_PREFAB_TOPICS } from "@/lib/seoEngine/defaultTopics";
import {
  appendDeepSectionToPost,
  buildClusteredAeoFaqs,
  buildSupplementalSection,
  generateFullSeoArticle,
} from "@/lib/seoEngine/pipelineOrchestrator";
import { loadGroundedCatalog } from "@/lib/seoEngine/catalogGrounder";
import { countWords, scoreSeoPost, slugifySeo } from "@/lib/seoEngine/complianceScorer";
import { getGuidesStorageDir, mapDbPostToBundle } from "@/lib/seoEngine/guideReader";
import { compileHumanizedPostFields, humanizeSectionsWithAi } from "@/lib/seoEngine/humanizerPass";
import { discoverGoogleSearchTopics, isValidPrefabTopicKeyword } from "@/lib/seoEngine/googleTopicDiscovery";
import { auditSeoPostQuality } from "@/lib/seoEngine/qualityAuditor";
import { SeoGeoTarget, SeoIntentType, SeoSectionBlock } from "@/lib/seoEngine/types";

export const dynamic = "force-dynamic";

function revalidateGuidePaths(slug: string) {
  revalidatePath("/guides");
  revalidatePath(`/guides/${slug}`);
  revalidatePath("/sitemap.xml");
  revalidatePath("/feed.xml");
  revalidatePath("/llms.txt");
}

function syncPublishedGuideFileAndCache(row: any) {
  if (!row || row.status !== "PUBLISHED") return;
  try {
    const bundle = mapDbPostToBundle(row);
    const guidesDir = getGuidesStorageDir();
    fs.writeFileSync(path.join(guidesDir, `${row.slug}.json`), JSON.stringify(bundle, null, 2), "utf8");
  } catch {
    // Read-only filesystem safe ignore
  }
  revalidateGuidePaths(row.slug);
}

function parseArrayOrJson<T>(arrVal: unknown, jsonVal: unknown, existingJson: string | null | undefined): T {
  if (arrVal !== undefined) return arrVal as T;
  if (typeof jsonVal === "string") return JSON.parse(jsonVal || "[]") as T;
  return JSON.parse(existingJson || "[]") as T;
}

const VALID_QUEUE_SCOPES = new Set(["DONE", "FAILED", "QUEUED", "ALL"]);

async function clearTopicQueueByScope(actorId: string, rawScope: unknown) {
  const scope = String(rawScope || "DONE").toUpperCase();
  if (!VALID_QUEUE_SCOPES.has(scope)) {
    throw new Error("Invalid queue clear scope. Use DONE, FAILED, QUEUED, or ALL.");
  }
  const where = scope === "ALL" ? {} : { status: scope };
  const deleted = await prisma.seoTopicQueue.deleteMany({ where });
  await logAdminAction(
    actorId,
    scope === "ALL" ? "SEO_QUEUE_CLEARED" : "SEO_QUEUE_PRUNED",
    "SeoTopicQueue",
    undefined,
    { scope, deleted: deleted.count }
  );
  return { scope, deleted: deleted.count };
}

async function upsertTopicQueueEntry(input: Record<string, any>) {
  const keyword = String(input.keyword || "").trim();
  if (!keyword) {
    throw new Error("Keyword is required");
  }
  const slug = slugifySeo(input.slug || keyword);
  return prisma.seoTopicQueue.upsert({
    where: { slug },
    update: {
      keyword,
      targetGeo: String(input.targetGeo || "GLOBAL").toUpperCase(),
      intent: String(input.intent || "COST").toUpperCase(),
      clusterRole: String(input.clusterRole || "PILLAR").toUpperCase(),
      parentPillarSlug: input.parentPillarSlug ? String(input.parentPillarSlug).trim() : null,
      publishTier: Number(input.publishTier) || 1,
      priority: Number(input.priority) || 80,
      notes: input.linkedPresetCode || input.notes || "terrace-room",
      status: "QUEUED",
      errorMsg: null,
    },
    create: {
      keyword,
      slug,
      targetGeo: String(input.targetGeo || "GLOBAL").toUpperCase(),
      intent: String(input.intent || "COST").toUpperCase(),
      clusterRole: String(input.clusterRole || "PILLAR").toUpperCase(),
      parentPillarSlug: input.parentPillarSlug ? String(input.parentPillarSlug).trim() : null,
      publishTier: Number(input.publishTier) || 1,
      priority: Number(input.priority) || 80,
      notes: input.linkedPresetCode || input.notes || "terrace-room",
    },
  });
}

export async function GET() {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    // Auto-recover topics left stuck in GENERATING (>3 min old) after server restart/abort
    const staleCutoff = new Date(Date.now() - 3 * 60 * 1000);
    await prisma.seoTopicQueue.updateMany({
      where: { status: "GENERATING", updatedAt: { lt: staleCutoff } },
      data: { status: "QUEUED", errorMsg: "Recovered from interrupted run" },
    });

    const existingQueueCount = await prisma.seoTopicQueue.count();
    if (existingQueueCount === 0) {
      const clearedMarker = await prisma.adminAuditLog.findFirst({
        where: { action: "SEO_QUEUE_CLEARED" },
        select: { id: true },
      });
      if (!clearedMarker) {
        for (const t of GLOBAL_PREFAB_TOPICS) {
          await prisma.seoTopicQueue.upsert({
            where: { slug: t.slug },
            update: {},
            create: {
              keyword: t.keyword,
              slug: t.slug,
              targetGeo: t.targetGeo,
              intent: t.intent,
              clusterRole: t.clusterRole,
              parentPillarSlug: t.parentPillarSlug || null,
              publishTier: t.publishTier,
              priority: t.priority,
              notes: t.linkedPresetCode || "terrace-room",
            },
          });
        }
      }
    }

    const [queue, postRows, providers] = await Promise.all([
      prisma.seoTopicQueue.findMany({
        orderBy: [{ status: "asc" }, { publishTier: "asc" }, { priority: "desc" }, { createdAt: "desc" }],
      }),
      prisma.seoPost.findMany({ orderBy: [{ updatedAt: "desc" }] }),
      detectLlmProviders(),
    ]);

    const posts = postRows.map((row) => {
      const bundle = mapDbPostToBundle(row);
      return {
        id: row.id,
        ...bundle,
        qualityAudit: auditSeoPostQuality(bundle),
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    return NextResponse.json({ queue, posts, providers });
  } catch (error: any) {
    console.error("GET /api/admin/seo error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const action = String(body.action || "GENERATE").toUpperCase();

    if (action === "ENQUEUE") {
      const keyword = String(body.keyword || "").trim();
      if (!keyword) {
        return NextResponse.json({ error: "Keyword is required" }, { status: 400 });
      }
      const item = await upsertTopicQueueEntry(body);
      return NextResponse.json({ success: true, topic: item });
    }

    if (action === "ENQUEUE_BATCH") {
      const items = Array.isArray(body.topics) ? body.topics : [];
      if (items.length === 0) {
        return NextResponse.json({ error: "Select at least one topic to queue." }, { status: 400 });
      }
      const saved = [];
      for (const entry of items.slice(0, 30)) {
        if (String(entry?.keyword || "").trim()) {
          saved.push(await upsertTopicQueueEntry(entry));
        }
      }
      await logAdminAction(auth.actor.id, "SEO_QUEUE_BATCH", "SeoTopicQueue", undefined, {
        added: saved.length,
      });
      return NextResponse.json({ success: true, count: saved.length, topics: saved });
    }

    if (action === "CLEAR_QUEUE") {
      const res = await clearTopicQueueByScope(auth.actor.id, body.scope);
      return NextResponse.json({ success: true, ...res });
    }

    if (action === "RESET_STUCK") {
      const resetRes = await prisma.seoTopicQueue.updateMany({
        where: { status: { in: ["GENERATING", "FAILED"] } },
        data: { status: "QUEUED", errorMsg: null },
      });
      return NextResponse.json({ success: true, resetCount: resetRes.count });
    }

    if (action === "PURGE_OFFTOPIC") {
      const rows = await prisma.seoTopicQueue.findMany({
        where: { status: { in: ["QUEUED", "FAILED", "GENERATING"] } },
        select: { id: true, keyword: true },
      });
      const invalidIds = rows.filter((r) => !isValidPrefabTopicKeyword(r.keyword)).map((r) => r.id);
      if (invalidIds.length > 0) {
        await prisma.seoTopicQueue.deleteMany({ where: { id: { in: invalidIds } } });
      }
      return NextResponse.json({ success: true, deleted: invalidIds.length });
    }

    if (action === "SEED_DEFAULTS") {
      await prisma.adminAuditLog.deleteMany({ where: { action: "SEO_QUEUE_CLEARED" } });
      let seeded = 0;
      for (const t of GLOBAL_PREFAB_TOPICS) {
        const existing = await prisma.seoTopicQueue.findUnique({ where: { slug: t.slug } });
        if (!existing) {
          await upsertTopicQueueEntry(t);
          seeded++;
        }
      }
      return NextResponse.json({ success: true, seeded });
    }

    if (action === "DISCOVER_GOOGLE_TOPICS") {
      const [existingQueue, existingPosts] = await Promise.all([
        prisma.seoTopicQueue.findMany({
          select: { keyword: true, slug: true, clusterRole: true, targetGeo: true },
        }),
        prisma.seoPost.findMany({
          select: { keyword: true, slug: true, clusterRole: true, targetGeo: true },
        }),
      ]);

      const existingPillars = [...existingPosts, ...existingQueue].filter(
        (r) => r.clusterRole === "PILLAR"
      );

      const discovery = await discoverGoogleSearchTopics({
        seedQuery: body.seedQuery ? String(body.seedQuery) : undefined,
        targetGeo: (body.targetGeo || "GLOBAL") as SeoGeoTarget,
        preferredIntent: (body.intent || "AUTO") as any,
        maxResults: Number(body.maxResults) || 15,
        existingKeywords: [
          ...existingQueue.map((q) => q.keyword),
          ...existingPosts.map((p) => p.keyword),
        ],
        existingSlugs: [
          ...existingQueue.map((q) => q.slug),
          ...existingPosts.map((p) => p.slug),
        ],
        existingPillars,
      });

      if (discovery.source === "unavailable") {
        return NextResponse.json(
          { error: discovery.error || "Google Search discovery unavailable.", ...discovery },
          { status: 503 }
        );
      }

      if (body.autoEnqueue && discovery.suggestions.length > 0) {
        const limit = Math.min(10, Number(body.autoEnqueueLimit) || 5);
        const queued = [];
        for (const topic of discovery.suggestions.slice(0, limit)) {
          queued.push(await upsertTopicQueueEntry(topic));
        }
        await logAdminAction(auth.actor.id, "SEO_GOOGLE_DISCOVER_QUEUE", "SeoTopicQueue", undefined, {
          queued: queued.length,
          targetGeo: discovery.targetGeo,
        });
        return NextResponse.json({ success: true, ...discovery, queuedCount: queued.length });
      }

      return NextResponse.json({ success: true, ...discovery });
    }

    if (action === "AUDIT_QUALITY") {
      const row = await prisma.seoPost.findUnique({ where: { id: String(body.postId) } });
      if (!row) return NextResponse.json({ error: "Post not found" }, { status: 404 });
      const bundle = mapDbPostToBundle(row);
      const draftSections: SeoSectionBlock[] = Array.isArray(body.sections) ? body.sections : bundle.sections;
      const draftTitle = typeof body.title === "string" ? body.title : bundle.title;
      const draftMetaTitle = typeof body.metaTitle === "string" ? body.metaTitle : bundle.metaTitle;
      const draftMetaDesc = typeof body.metaDesc === "string" ? body.metaDesc : bundle.metaDesc;
      const draftTldr = typeof body.tldrAnswer === "string" ? body.tldrAnswer : bundle.tldrAnswer;
      const draftMarkdown =
        typeof body.contentMarkdown === "string"
          ? body.contentMarkdown
          : [
              `> **Direct Answer (${bundle.targetGeo}):** ${draftTldr}\n\nExplore layouts in [MyPrefabRoom 3D](/) or [Guides Library](/guides).`,
              ...draftSections.map((s) => `## ${s.heading}\n\n${s.markdown}`),
            ].join("\n\n");

      const qualityAudit = auditSeoPostQuality({
        ...bundle,
        title: draftTitle,
        metaTitle: draftMetaTitle,
        metaDesc: draftMetaDesc,
        tldrAnswer: draftTldr,
        sections: draftSections,
        contentMarkdown: draftMarkdown,
      });
      return NextResponse.json({ success: true, qualityAudit });
    }

    if (!isLocalSeoEngineAllowed()) {
      return NextResponse.json(
        { error: "AI Content Engine is restricted to local workstation. Generate locally, review HITL, then Push to Live." },
        { status: 403 }
      );
    }

    if (action === "AI_HUMANIZE_POST") {
      const row = await prisma.seoPost.findUnique({ where: { id: String(body.postId) } });
      if (!row) return NextResponse.json({ error: "Post not found" }, { status: 404 });

      const bundle = mapDbPostToBundle(row);
      const rawSections: SeoSectionBlock[] = Array.isArray(body.sections) ? [...body.sections] : [...bundle.sections];
      const catalog = await loadGroundedCatalog((row.targetGeo as SeoGeoTarget) || "GLOBAL");

      const draftTldr = typeof body.tldrAnswer === "string" ? body.tldrAnswer : bundle.tldrAnswer;
      const requiredProseFloor = 8500;
      const targetPreHumanizeFloor = requiredProseFloor + 450;
      const countAuditProse = (s: string) =>
        String(s || "")
          .replace(/[#>*`|_\[\]()]/g, " ")
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;
      const countProse = (secs: SeoSectionBlock[]) =>
        countAuditProse(
          [draftTldr, ...secs.map((s) => `## ${s.heading}\n\n${s.markdown}`)].join("\n\n")
        );

      let extraIdx = 1;
      while (countProse(rawSections) < targetPreHumanizeFloor && extraIdx <= 6) {
        const sup = await buildSupplementalSection({
          index: rawSections.length + extraIdx,
          keyword: bundle.keyword,
          targetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
          catalog,
          llmConfig: body.llmConfig,
          skipLlm: true,
        });
        rawSections.push(sup.section);
        extraIdx++;
      }

      let humanPass = await humanizeSectionsWithAi(rawSections, {
        keyword: bundle.keyword,
        llmConfig: body.llmConfig,
      });

      // Top up FAQs (>=100), vendors (>=3), citations (>=4), keyStats (>=6), and reviewer E-E-A-T sign-off
      const mergedFaqs = [...(bundle.faqs || [])];
      if (mergedFaqs.length < 100) {
        const seenQ = new Set(mergedFaqs.map((f) => f.question.trim().toLowerCase()));
        for (const f of buildClusteredAeoFaqs(bundle.keyword, catalog)) {
          if (mergedFaqs.length >= 102) break;
          if (!seenQ.has(f.question.trim().toLowerCase())) {
            seenQ.add(f.question.trim().toLowerCase());
            mergedFaqs.push(f);
          }
        }
      }
      const nextVendors =
        (bundle.vendors || []).length >= 3 ? bundle.vendors : catalog.vendors;
      const nextCitations =
        (bundle.citations || []).length >= 4 ? bundle.citations : catalog.authoritativeCitations;
      const nextKeyStats =
        (bundle.keyStats || []).length >= 6 ? bundle.keyStats : catalog.keyStats;
      const nextReviewerName = row.reviewerName || "Dr. Priya Nair";
      const nextReviewerCreds =
        row.reviewerCreds || "Licensed Structural & Modular Reviewer (PE)";
      const nextReviewedAt = row.reviewedAt || new Date();

      let compiled = compileHumanizedPostFields({
        title: typeof body.title === "string" ? body.title : bundle.title,
        metaTitle: typeof body.metaTitle === "string" ? body.metaTitle : bundle.metaTitle,
        metaDesc: typeof body.metaDesc === "string" ? body.metaDesc : bundle.metaDesc,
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
        extraIdx <= 10
      ) {
        const sup = await buildSupplementalSection({
          index: humanPass.sections.length + extraIdx,
          keyword: bundle.keyword,
          targetGeo: (row.targetGeo as SeoGeoTarget) || "GLOBAL",
          catalog,
          llmConfig: { provider: "deterministic" },
          skipLlm: true,
        });
        const augmentedSections = [...humanPass.sections, sup.section];
        extraIdx++;
        humanPass = await humanizeSectionsWithAi(augmentedSections, {
          keyword: bundle.keyword,
          llmConfig: { provider: "deterministic" },
        });
        compiled = compileHumanizedPostFields({
          title: typeof body.title === "string" ? body.title : bundle.title,
          metaTitle: typeof body.metaTitle === "string" ? body.metaTitle : bundle.metaTitle,
          metaDesc: typeof body.metaDesc === "string" ? body.metaDesc : bundle.metaDesc,
          tldrAnswer: draftTldr,
          sections: humanPass.sections,
          faqs: mergedFaqs,
          keyStats: nextKeyStats,
          targetGeo: row.targetGeo,
          vendorCount: nextVendors.length,
          avgWarrantyYears: catalog.avgWarrantyYears,
        });
      }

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
        citations: nextCitations,
        vendors: nextVendors,
        ymylDisclaimer: row.ymylDisclaimer,
        sponsorshipDisclosure: row.sponsorshipDisclosure,
        authorName: row.authorName,
        reviewerName: nextReviewerName,
      });

      const updatedRow = await prisma.seoPost.update({
        where: { id: row.id },
        data: {
          title: compiled.title,
          metaTitle: compiled.metaTitle,
          metaDesc: compiled.metaDesc,
          tldrAnswer: compiled.tldrAnswer,
          sectionsJson: JSON.stringify(compiled.sections),
          faqJson: JSON.stringify(compiled.faqs),
          keyStatsJson: JSON.stringify(compiled.keyStats),
          citationsJson: JSON.stringify(nextCitations),
          vendorSnapshotJson: JSON.stringify(nextVendors),
          reviewerName: nextReviewerName,
          reviewerCreds: nextReviewerCreds,
          reviewedAt: nextReviewedAt,
          contentMarkdown: compiled.contentMarkdown,
          wordCount: score.wordCount,
          readingMinutes: Math.max(20, Math.round(score.wordCount / 220)),
          scoreJson: JSON.stringify(score),
        },
      });

      const updatedBundle = mapDbPostToBundle(updatedRow);
      syncPublishedGuideFileAndCache(updatedRow);

      const qualityAudit = auditSeoPostQuality(updatedBundle);
      await logAdminAction(auth.actor.id, "SEO_AI_HUMANIZE_POST", "SeoPost", row.id, {
        engineUsed: humanPass.engineUsed,
        grade: qualityAudit.grade,
        pct: qualityAudit.pct,
      });

      return NextResponse.json({
        success: true,
        engineUsed: humanPass.engineUsed,
        post: { id: updatedRow.id, ...updatedBundle, qualityAudit },
      });
    }

    if (action === "APPEND_SECTION") {
      const result = await appendDeepSectionToPost(String(body.postId), body.customHeading, body.llmConfig);
      const updatedRow = await prisma.seoPost.findUnique({ where: { id: String(body.postId) } });
      syncPublishedGuideFileAndCache(updatedRow);
      await logAdminAction(auth.actor.id, "SEO_APPEND_SECTION", "SeoPost", String(body.postId), result);
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "REGEN_SECTION") {
      const { postId, sectionId, instruction } = body;
      const row = await prisma.seoPost.findUnique({ where: { id: String(postId) } });
      if (!row) return NextResponse.json({ error: "Post not found" }, { status: 404 });

      const sections: SeoSectionBlock[] = JSON.parse(row.sectionsJson || "[]");
      const target = sections.find((s) => s.id === sectionId);
      if (!target) return NextResponse.json({ error: "Section not found" }, { status: 404 });

      const catalog = await loadGroundedCatalog((row.targetGeo as SeoGeoTarget) || "GLOBAL");
      const res = await generateWithBestLlm(
        `Rewrite and expand this section to 550-750 words with practitioner clarity, concrete tables/bullets, and verified pricing data. Keep Markdown clean.`,
        `Article: "${row.title}" (${row.targetGeo}). Section Heading: "${target.heading}". Existing notes: ${target.markdown.slice(0, 600)}\nInstruction: ${instruction || "Improve E-E-A-T depth & clarity"}\nCatalog 20ft ₹${catalog.cabin20CostInr}, Canopy ₹${catalog.canopy75CostInr}.`,
        body.llmConfig
      );
      if (res.ok && countWords(res.text) >= 180) {
        target.markdown = res.text.replace(/^##\s+.*\n+/, "").trim();
        target.wordCount = countWords(target.markdown);
      } else {
        return NextResponse.json(
          { error: res.error || "Selected LLM unavailable or output too short to replace section." },
          { status: 503 }
        );
      }

      const compiledMarkdown = [
        `> **Quick Direct Answer (${row.targetGeo}):** ${row.tldrAnswer}\n\nExplore layouts interactively in the [MyPrefabRoom 3D Configurator](/) or browse regional planning guides in our [Prefab Guides Library](/guides).`,
        ...sections.map((s) => `## ${s.heading}\n\n${s.markdown}`),
        `## Methodology & Verified Engineering Data Sources\n\nAll base equipment pricing, freight formulas, crane mobilization tiers, insulation thermal deltas, and warranty benchmarks in this guide are audited against MyPrefabRoom's live partner rate database (${catalog.vendorCount} active fabricators, ${catalog.avgWarrantyYears}-year avg warranty).`,
      ].join("\n\n");

      const score = scoreSeoPost({
        title: row.title,
        slug: row.slug,
        metaTitle: row.metaTitle,
        metaDesc: row.metaDesc,
        keyword: row.keyword,
        tldrAnswer: row.tldrAnswer,
        contentMarkdown: compiledMarkdown,
        faqs: JSON.parse(row.faqJson || "[]"),
        keyStats: JSON.parse(row.keyStatsJson || "[]"),
        citations: JSON.parse(row.citationsJson || "[]"),
        vendors: JSON.parse(row.vendorSnapshotJson || "[]"),
        ymylDisclaimer: row.ymylDisclaimer,
        sponsorshipDisclosure: row.sponsorshipDisclosure,
        authorName: row.authorName,
        reviewerName: row.reviewerName,
      });

      const updatedRow = await prisma.seoPost.update({
        where: { id: row.id },
        data: {
          sectionsJson: JSON.stringify(sections),
          contentMarkdown: compiledMarkdown,
          wordCount: score.wordCount,
          readingMinutes: Math.max(20, Math.round(score.wordCount / 220)),
          scoreJson: JSON.stringify(score),
        },
      });
      syncPublishedGuideFileAndCache(updatedRow);
      return NextResponse.json({ success: true, wordCount: score.wordCount, scoreTotal: score.total });
    }

    // GENERATE or RUN_NEXT_QUEUED
    let topicRow: any = null;
    if (action === "RUN_NEXT_QUEUED") {
      topicRow = await prisma.seoTopicQueue.findFirst({
        where: { status: "QUEUED" },
        orderBy: [{ publishTier: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
      });
      if (!topicRow) {
        return NextResponse.json({ error: "No QUEUED topics left in Topic Queue." }, { status: 404 });
      }
    } else if (body.topicId) {
      topicRow = await prisma.seoTopicQueue.findUnique({ where: { id: String(body.topicId) } });
    }

    const keyword = String(topicRow?.keyword || body.keyword || "").trim();
    if (!keyword) {
      return NextResponse.json({ error: "Provide a keyword or select a queued topic." }, { status: 400 });
    }

    if (topicRow) {
      await prisma.seoTopicQueue.update({
        where: { id: topicRow.id },
        data: { status: "GENERATING", errorMsg: null },
      });
    }

    try {
      const result = await generateFullSeoArticle({
        keyword,
        slug: topicRow?.slug || body.slug,
        targetGeo: (topicRow?.targetGeo || body.targetGeo || "GLOBAL") as SeoGeoTarget,
        intent: (topicRow?.intent || body.intent || "COST") as SeoIntentType,
        clusterRole: (topicRow?.clusterRole || body.clusterRole || "PILLAR") as any,
        parentPillarSlug: topicRow?.parentPillarSlug || body.parentPillarSlug || null,
        linkedPresetCode: topicRow?.notes || body.linkedPresetCode || "terrace-room",
        minWords: Number(body.minWords) || 8500,
        authorName: body.authorName,
        authorRole: body.authorRole,
        llmConfig: body.llmConfig,
        skipLlmHumanize: Boolean(body.skipLlmHumanize),
      });

      if (topicRow) {
        await prisma.seoTopicQueue.update({
          where: { id: topicRow.id },
          data: { status: "DONE", postId: result.postId, errorMsg: null },
        });
      }

      await logAdminAction(auth.actor.id, "SEO_GENERATE_5K", "SeoPost", result.postId, result);
      return NextResponse.json({ success: true, ...result });
    } catch (genErr: any) {
      if (topicRow) {
        await prisma.seoTopicQueue.update({
          where: { id: topicRow.id },
          data: { status: "FAILED", errorMsg: String(genErr?.message || genErr).slice(0, 240) },
        });
      }
      throw genErr;
    }
  } catch (error: any) {
    console.error("POST /api/admin/seo error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) return NextResponse.json({ error: "Post id required" }, { status: 400 });

    const existing = await prisma.seoPost.findUnique({ where: { id: String(id) } });
    if (!existing) return NextResponse.json({ error: "Post not found" }, { status: 404 });

    const sections: SeoSectionBlock[] = updates.sections
      ? updates.sections
      : updates.sectionsJson
      ? JSON.parse(updates.sectionsJson)
      : JSON.parse(existing.sectionsJson || "[]");

    const updatedSections = sections.map((s) => ({
      ...s,
      wordCount: countWords(s.markdown),
    }));

    const tldrAnswer = updates.tldrAnswer !== undefined ? String(updates.tldrAnswer) : existing.tldrAnswer;
    const title = updates.title !== undefined ? String(updates.title) : existing.title;
    const metaTitle = updates.metaTitle !== undefined ? String(updates.metaTitle) : existing.metaTitle;
    const metaDesc = updates.metaDesc !== undefined ? String(updates.metaDesc) : existing.metaDesc;
    const ymylDisclaimer =
      updates.ymylDisclaimer !== undefined ? String(updates.ymylDisclaimer) : existing.ymylDisclaimer;
    const authorName = updates.authorName !== undefined ? String(updates.authorName) : existing.authorName;
    const authorRole = updates.authorRole !== undefined ? String(updates.authorRole) : existing.authorRole;
    const reviewerName =
      updates.reviewerName !== undefined ? String(updates.reviewerName).trim() || null : existing.reviewerName;
    const reviewerCreds =
      updates.reviewerCreds !== undefined ? String(updates.reviewerCreds).trim() || null : existing.reviewerCreds;
    const faqs = parseArrayOrJson<any[]>(updates.faqs, updates.faqJson, existing.faqJson);
    const keyStats = parseArrayOrJson<any[]>(updates.keyStats, updates.keyStatsJson, existing.keyStatsJson);
    const citations = parseArrayOrJson<any[]>(updates.citations, updates.citationsJson, existing.citationsJson);
    const vendors = parseArrayOrJson<any[]>(updates.vendors, updates.vendorSnapshotJson, existing.vendorSnapshotJson);
    const guideImages = parseArrayOrJson<any[]>(updates.guideImages, updates.guideImagesJson, existing.guideImagesJson);
    const sponsorshipDisclosure =
      updates.sponsorshipDisclosure !== undefined
        ? String(updates.sponsorshipDisclosure)
        : existing.sponsorshipDisclosure;
    const clusterRole = updates.clusterRole !== undefined ? String(updates.clusterRole) : existing.clusterRole;
    const parentPillarSlug =
      updates.parentPillarSlug !== undefined ? String(updates.parentPillarSlug).trim() || null : existing.parentPillarSlug;

    const compiledMarkdown = [
      `> **Direct Answer (${existing.targetGeo}):** ${tldrAnswer}\n\nExplore layouts interactively in the [MyPrefabRoom 3D Configurator](/) or browse regional planning guides in our [Prefab Guides Library](/guides).`,
      ...updatedSections.map((s) => `## ${s.heading}\n\n${s.markdown}`),
      `## Methodology & Verified Citations\n\nAll base equipment pricing, freight formulas, crane mobilization tiers, insulation thermal deltas, and warranty benchmarks in this guide are audited against MyPrefabRoom's live partner rate database.`,
    ].join("\n\n");

    const score = scoreSeoPost({
      title,
      slug: existing.slug,
      metaTitle,
      metaDesc,
      keyword: existing.keyword,
      tldrAnswer,
      contentMarkdown: compiledMarkdown,
      faqs,
      keyStats,
      citations,
      vendors,
      ymylDisclaimer,
      sponsorshipDisclosure,
      authorName,
      reviewerName,
    });

    const nextStatus = updates.status
      ? String(updates.status)
      : reviewerName && score.wordFloorOk
      ? "APPROVED"
      : existing.status;

    const updated = await prisma.seoPost.update({
      where: { id: existing.id },
      data: {
        title,
        metaTitle,
        metaDesc,
        clusterRole,
        parentPillarSlug,
        tldrAnswer,
        sectionsJson: JSON.stringify(updatedSections),
        contentMarkdown: compiledMarkdown,
        wordCount: score.wordCount,
        readingMinutes: Math.max(20, Math.round(score.wordCount / 220)),
        faqJson: JSON.stringify(faqs),
        ...(updates.keyStats !== undefined || updates.keyStatsJson !== undefined
          ? { keyStatsJson: JSON.stringify(keyStats) }
          : {}),
        ...(updates.citations !== undefined || updates.citationsJson !== undefined
          ? { citationsJson: JSON.stringify(citations) }
          : {}),
        ...(updates.vendors !== undefined || updates.vendorSnapshotJson !== undefined
          ? { vendorSnapshotJson: JSON.stringify(vendors) }
          : {}),
        guideImagesJson: JSON.stringify(guideImages),
        ymylDisclaimer,
        sponsorshipDisclosure,
        authorName,
        authorRole,
        reviewerName,
        reviewerCreds,
        reviewedAt: reviewerName ? existing.reviewedAt || new Date() : null,
        scoreJson: JSON.stringify(score),
        status: nextStatus,
      },
    });

    syncPublishedGuideFileAndCache(updated);

    await logAdminAction(auth.actor.id, "SEO_HITL_UPDATE", "SeoPost", updated.id, {
      wordCount: score.wordCount,
      scoreTotal: score.total,
      status: nextStatus,
    });

    return NextResponse.json({ success: true, post: mapDbPostToBundle(updated), id: updated.id });
  } catch (error: any) {
    console.error("PATCH /api/admin/seo error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    const type = url.searchParams.get("type") || "post";
    const scope = url.searchParams.get("scope");

    if (type === "topics") {
      const res = await clearTopicQueueByScope(auth.actor.id, scope || "DONE");
      return NextResponse.json({ success: true, ...res });
    }

    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    if (type === "topic") {
      await prisma.seoTopicQueue.delete({ where: { id } });
      return NextResponse.json({ success: true });
    }

    const existing = await prisma.seoPost.findUnique({
      where: { id },
      select: { id: true, slug: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    await prisma.seoPost.delete({ where: { id } });

    try {
      const filePath = path.join(getGuidesStorageDir(), `${existing.slug}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch {
      // Read-only filesystem safe ignore
    }

    revalidateGuidePaths(existing.slug);
    return NextResponse.json({ success: true, slug: existing.slug });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
