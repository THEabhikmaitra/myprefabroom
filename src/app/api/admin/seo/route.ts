import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole, logAdminAction } from "@/lib/authGuard";
import { detectLlmProviders, generateWithBestLlm, isLocalSeoEngineAllowed } from "@/lib/seoEngine/llmRouter";
import { GLOBAL_PREFAB_TOPICS } from "@/lib/seoEngine/defaultTopics";
import { PREFAB_NICHE_TOPICS } from "@/lib/seoEngine/prefabNicheTopics";
import {
  appendDeepSectionToPost,
  generateFullSeoArticle,
} from "@/lib/seoEngine/pipelineOrchestrator";
import { parseAndClusterKeywordCsv, parseTopicNotesMetadata } from "@/lib/seoEngine/csvKeywordImporter";
import {
  autoPromoteHitlPostsToLive,
  cancelServerBatchJob,
  clearBatchJobConsole,
  executeAutoPipelineForTopic,
  getBatchJobSnapshot,
  humanizeAndUpgradePostRow,
  pauseServerBatchJob,
  recoverOrphanedGeneratingTopics,
  repairExistingSeoPosts,
  resumeServerBatchJob,
  startServerBatchJob,
  stopServerBatchJob,
  syncPublishedGuideFileAndCache,
} from "@/lib/seoEngine/batchJobManager";
import { loadGroundedCatalog } from "@/lib/seoEngine/catalogGrounder";
import { resolveAuthorProfile, resolveReviewerProfile } from "@/lib/seoEngine/authorsCatalog";
import { countWords, scoreSeoPost, slugifySeo } from "@/lib/seoEngine/complianceScorer";
import {
  getGuidesStorageDir,
  listPublishedGuideSummaries,
  mapDbPostToBundle,
} from "@/lib/seoEngine/guideReader";
import {
  buildRecommendedTopicsForLocation,
  computeLocationContentGaps,
  LocationGapEntry,
} from "@/lib/seoEngine/locationBlogMatcher";
import { discoverGoogleSearchTopics, isValidPrefabTopicKeyword } from "@/lib/seoEngine/googleTopicDiscovery";
import {
  applyGscIntentAiOptimization,
  inspectPostGscForSingleBlog,
} from "@/lib/seoEngine/gscPostOptimizer";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "@/lib/seoEngine/qualityAuditor";
import { compileHumanizedPostFields } from "@/lib/seoEngine/humanizerPass";
import { resolveProfileForGeoAsync } from "@/lib/seoEngine/authorProfileStore";
import { SeoGeoTarget, SeoIntentType, SeoSectionBlock } from "@/lib/seoEngine/types";

export const dynamic = "force-dynamic";

function revalidateGuidePaths(slug: string) {
  revalidatePath("/guides");
  revalidatePath(`/guides/${slug}`);
  revalidatePath("/prefab-rooms", "layout");
  revalidatePath("/sitemap.xml");
  revalidatePath("/sitemap-locations.xml");
  revalidatePath("/feed.xml");
  revalidatePath("/llms.txt");
}

async function loadLocationGapSnapshot(
  queueRows: Array<{ keyword: string; slug: string; status: string; notes?: string | null }>
): Promise<{
  locationGaps: LocationGapEntry[];
  locationGapSummary: { totalTracked: number; needingBlogs: number; indexedReady: number; curatedNeedingBlogs: number };
}> {
  const [cachedCities, approvedVendors, publishedGuides] = await Promise.all([
    prisma.geoZoneCache
      .findMany({
        select: { countryCode: true, stateCode: true, citySlug: true, cityName: true, source: true },
        orderBy: { updatedAt: "desc" },
        take: 400,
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

  const locationGaps = computeLocationContentGaps({
    cachedCities,
    approvedVendors,
    publishedGuides,
    queuedTopics: queueRows,
  });

  const needingBlogs = locationGaps.filter((g) => g.missingBlogsNeeded > 0).length;
  const indexedReady = locationGaps.filter((g) => g.indexReady).length;
  const curatedNeedingBlogs = locationGaps.filter((g) => g.isCurated && g.missingBlogsNeeded > 0).length;

  return {
    locationGaps: locationGaps.slice(0, 120),
    locationGapSummary: {
      totalTracked: locationGaps.length,
      needingBlogs,
      indexedReady,
      curatedNeedingBlogs,
    },
  };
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
      notes: input.notes || input.linkedPresetCode || "terrace-room",
    },
  });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const url = new URL(req.url);
    if (url.searchParams.get("jobStatus") === "1") {
      await recoverOrphanedGeneratingTopics();
      const [queued, generating, done, failed, postsTotal, publishedCount] = await Promise.all([
        prisma.seoTopicQueue.count({ where: { status: "QUEUED" } }),
        prisma.seoTopicQueue.count({ where: { status: "GENERATING" } }),
        prisma.seoTopicQueue.count({ where: { status: "DONE" } }),
        prisma.seoTopicQueue.count({ where: { status: "FAILED" } }),
        prisma.seoPost.count(),
        prisma.seoPost.count({ where: { status: "PUBLISHED" } }),
      ]);
      return NextResponse.json({
        job: getBatchJobSnapshot(),
        counts: { queued, generating, done, failed, postsTotal, publishedCount },
      });
    }

    await recoverOrphanedGeneratingTopics();

    const singlePostId = url.searchParams.get("postId");
    if (singlePostId) {
      const row = await prisma.seoPost.findUnique({ where: { id: singlePostId } });
      if (!row) return NextResponse.json({ error: "Post not found" }, { status: 404 });
      const bundle = mapDbPostToBundle(row);
      return NextResponse.json({
        post: {
          id: row.id,
          ...bundle,
          qualityAudit: auditSeoPostQuality(bundle),
          updatedAt: row.updatedAt.toISOString(),
          isSummary: false,
        },
      });
    }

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
      prisma.seoPost.findMany({
        orderBy: [{ updatedAt: "desc" }],
        select: {
          id: true,
          slug: true,
          title: true,
          metaTitle: true,
          metaDesc: true,
          targetGeo: true,
          keyword: true,
          intent: true,
          clusterRole: true,
          parentPillarSlug: true,
          status: true,
          wordCount: true,
          readingMinutes: true,
          authorName: true,
          reviewerName: true,
          reviewerCreds: true,
          reviewedAt: true,
          pushedLiveAt: true,
          updatedAt: true,
          scoreJson: true,
        },
      }),
      detectLlmProviders(),
    ]);

    const posts = postRows.map((row) => {
      let score: any = { total: 0, wordCount: row.wordCount, wordFloorOk: row.wordCount >= 1500 };
      try {
        score = JSON.parse(row.scoreJson || "{}");
      } catch {
        // default lightweight score
      }
      return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        metaTitle: row.metaTitle,
        metaDesc: row.metaDesc,
        targetGeo: row.targetGeo,
        keyword: row.keyword,
        intent: row.intent,
        clusterRole: row.clusterRole || "PILLAR",
        parentPillarSlug: row.parentPillarSlug || null,
        status: row.status,
        wordCount: row.wordCount,
        readingMinutes: row.readingMinutes,
        authorName: row.authorName,
        reviewerName: row.reviewerName,
        reviewerCreds: row.reviewerCreds,
        reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
        pushedLiveAt: row.pushedLiveAt ? row.pushedLiveAt.toISOString() : null,
        score,
        updatedAt: row.updatedAt.toISOString(),
        isSummary: true,
      };
    });

    const gapSnapshot = await loadLocationGapSnapshot(queue);

    return NextResponse.json({
      queue,
      posts,
      providers,
      job: getBatchJobSnapshot(),
      locationGaps: gapSnapshot.locationGaps,
      locationGapSummary: gapSnapshot.locationGapSummary,
    });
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
      for (const entry of items.slice(0, 150)) {
        if (String(entry?.keyword || "").trim()) {
          saved.push(await upsertTopicQueueEntry(entry));
        }
      }
      await logAdminAction(auth.actor.id, "SEO_QUEUE_BATCH", "SeoTopicQueue", undefined, {
        added: saved.length,
      });
      return NextResponse.json({ success: true, count: saved.length, topics: saved });
    }

    if (action === "IMPORT_CSV") {
      const csvText = String(body.csvText || "");
      if (!csvText.trim()) {
        return NextResponse.json({ error: "Paste keywords or upload a CSV file first." }, { status: 400 });
      }
      const consolidateSynonyms = body.consolidateSynonyms !== false;
      const defaultGeo = body.defaultGeo ? (String(body.defaultGeo).toUpperCase() as SeoGeoTarget) : undefined;
      const requeueDone = Boolean(body.requeueDone);

      const existingQueue = await prisma.seoTopicQueue.findMany({
        select: { slug: true, status: true, postId: true },
      });
      const existingStatusBySlug = new Map(existingQueue.map((q) => [q.slug, q.status]));

      const parsed = parseAndClusterKeywordCsv(csvText, {
        consolidateSynonyms,
        defaultGeo,
      });

      if (parsed.topics.length === 0) {
        return NextResponse.json(
          {
            error: "No valid prefab/modular room keywords found after filtering off-topic noise.",
            rejectedCount: parsed.offTopicRejected.length,
          },
          { status: 400 }
        );
      }

      if (body.previewOnly) {
        return NextResponse.json({
          success: true,
          previewOnly: true,
          ...parsed,
          topics: parsed.topics.slice(0, 250),
          existingInQueueCount: parsed.topics.filter((t) => existingStatusBySlug.has(t.slug)).length,
        });
      }

      // Clear previous QUEUE_CLEARED marker if seeding fresh bulk CSV
      await prisma.adminAuditLog.deleteMany({ where: { action: "SEO_QUEUE_CLEARED" } });

      let insertedCount = 0;
      let updatedCount = 0;
      let skippedDoneCount = 0;

      const CHUNK_SIZE = 25;
      for (let i = 0; i < parsed.topics.length; i += CHUNK_SIZE) {
        const chunk = parsed.topics.slice(i, i + CHUNK_SIZE);
        await Promise.all(
          chunk.map(async (t) => {
            const existingStatus = existingStatusBySlug.get(t.slug);
            if (!existingStatus) {
              insertedCount++;
              return prisma.seoTopicQueue.create({
                data: {
                  keyword: t.keyword,
                  slug: t.slug,
                  targetGeo: t.targetGeo,
                  intent: t.intent,
                  clusterRole: t.clusterRole,
                  parentPillarSlug: t.parentPillarSlug,
                  publishTier: t.publishTier,
                  priority: t.priority,
                  notes: t.notes,
                  status: "QUEUED",
                },
              });
            }
            if (existingStatus === "DONE" && !requeueDone) {
              skippedDoneCount++;
              return prisma.seoTopicQueue.update({
                where: { slug: t.slug },
                data: { notes: t.notes, priority: t.priority, publishTier: t.publishTier },
              });
            }
            updatedCount++;
            return prisma.seoTopicQueue.update({
              where: { slug: t.slug },
              data: {
                keyword: t.keyword,
                targetGeo: t.targetGeo,
                intent: t.intent,
                clusterRole: t.clusterRole,
                parentPillarSlug: t.parentPillarSlug,
                publishTier: t.publishTier,
                priority: t.priority,
                notes: t.notes,
                status: "QUEUED",
                errorMsg: null,
              },
            });
          })
        );
      }

      await logAdminAction(auth.actor.id, "SEO_IMPORT_CSV", "SeoTopicQueue", undefined, {
        totalLines: parsed.totalLines,
        validRows: parsed.validRows,
        rejectedCount: parsed.offTopicRejected.length,
        uniqueTopicsCount: parsed.uniqueTopicsCount,
        consolidatedCount: parsed.consolidatedCount,
        insertedCount,
        updatedCount,
        skippedDoneCount,
      });

      return NextResponse.json({
        success: true,
        totalLines: parsed.totalLines,
        validRows: parsed.validRows,
        rejectedCount: parsed.offTopicRejected.length,
        offTopicSample: parsed.offTopicRejected.slice(0, 10),
        uniqueTopicsCount: parsed.uniqueTopicsCount,
        consolidatedCount: parsed.consolidatedCount,
        insertedCount,
        updatedCount,
        skippedDoneCount,
      });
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

    if (action === "SEED_PREFAB_NICHE_TOPICS") {
      let seededNiche = 0;
      for (const t of PREFAB_NICHE_TOPICS) {
        const [existingQ, existingP] = await Promise.all([
          prisma.seoTopicQueue.findUnique({ where: { slug: t.slug }, select: { id: true } }),
          prisma.seoPost.findUnique({ where: { slug: t.slug }, select: { id: true } }),
        ]);
        if (!existingQ && !existingP) {
          await upsertTopicQueueEntry(t);
          seededNiche++;
        }
      }

      const queueRows = await prisma.seoTopicQueue.findMany({
        select: { keyword: true, slug: true, status: true, notes: true },
      });
      const { locationGaps } = await loadLocationGapSnapshot(queueRows);
      const metroLimit = Math.min(15, Math.max(5, Number(body.metroLimit) || 12));
      const metroTargets = locationGaps
        .filter((g) => g.missingBlogsNeeded > 0 && g.queuedBlogCount < 3)
        .slice(0, metroLimit);

      let seededMetros = 0;
      for (const loc of metroTargets) {
        const toQueue = Math.max(1, loc.missingBlogsNeeded - loc.queuedBlogCount);
        for (const topic of loc.recommendedTopics.slice(0, toQueue)) {
          const existingPost = await prisma.seoPost.findUnique({
            where: { slug: topic.slug },
            select: { status: true },
          });
          if (existingPost?.status === "PUBLISHED") continue;
          await upsertTopicQueueEntry(topic);
          seededMetros++;
        }
      }

      await logAdminAction(auth.actor.id, "SEO_SEED_PREFAB_NICHE", "SeoTopicQueue", undefined, {
        seededNiche,
        seededMetros,
        metrosTargeted: metroTargets.length,
      });

      return NextResponse.json({
        success: true,
        seededNiche,
        seededMetros,
        metrosTargeted: metroTargets.length,
      });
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

    if (action === "QUEUE_LOCATION_BLOGS") {
      const countryCode = String(body.countryCode || "").trim().toUpperCase();
      const countryName = String(body.countryName || "").trim();
      const stateName = String(body.stateName || "").trim();
      const cityName = String(body.cityName || "").trim();
      const citySlug = slugifySeo(String(body.citySlug || cityName));
      if (!countryCode || !cityName || !citySlug) {
        return NextResponse.json({ error: "countryCode and cityName are required." }, { status: 400 });
      }
      const needed = Math.min(3, Math.max(1, Number(body.needed) || 3));
      const topics = buildRecommendedTopicsForLocation({
        countryCode,
        countryName: countryName || countryCode,
        stateName: stateName || countryCode,
        cityName,
        citySlug,
        isCurated: Boolean(body.isCurated),
      });

      const queued: any[] = [];
      for (const topic of topics.slice(0, needed)) {
        const existingPost = await prisma.seoPost.findUnique({
          where: { slug: topic.slug },
          select: { id: true, status: true },
        });
        if (existingPost?.status === "PUBLISHED") continue;
        queued.push(await upsertTopicQueueEntry(topic));
      }

      await logAdminAction(auth.actor.id, "SEO_QUEUE_LOCATION_BLOGS", "SeoTopicQueue", citySlug, {
        countryCode,
        cityName,
        queuedCount: queued.length,
      });
      return NextResponse.json({ success: true, queuedCount: queued.length, topics: queued });
    }

    if (action === "QUEUE_TOP_LOCATION_GAPS") {
      const queueRows = await prisma.seoTopicQueue.findMany({
        select: { keyword: true, slug: true, status: true, notes: true },
      });
      const { locationGaps } = await loadLocationGapSnapshot(queueRows);
      const cityLimit = Math.min(10, Math.max(1, Number(body.limit) || 5));
      const targets = locationGaps
        .filter((g) => g.missingBlogsNeeded > 0 && g.queuedBlogCount < 3)
        .slice(0, cityLimit);

      let totalQueued = 0;
      for (const loc of targets) {
        const toQueueCount = Math.max(1, loc.missingBlogsNeeded - loc.queuedBlogCount);
        for (const topic of loc.recommendedTopics.slice(0, toQueueCount)) {
          const existingPost = await prisma.seoPost.findUnique({
            where: { slug: topic.slug },
            select: { status: true },
          });
          if (existingPost?.status === "PUBLISHED") continue;
          await upsertTopicQueueEntry(topic);
          totalQueued += 1;
        }
      }

      await logAdminAction(auth.actor.id, "SEO_QUEUE_TOP_LOCATION_GAPS", "SeoTopicQueue", undefined, {
        citiesCount: targets.length,
        totalQueued,
      });
      return NextResponse.json({ success: true, citiesQueued: targets.length, totalQueued });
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
          : compileHumanizedPostFields({
              title: draftTitle,
              metaTitle: draftMetaTitle,
              metaDesc: draftMetaDesc,
              tldrAnswer: draftTldr,
              sections: draftSections,
              faqs: bundle.faqs || [],
              keyStats: bundle.keyStats || [],
              targetGeo: bundle.targetGeo || "GLOBAL",
              vendorCount: (bundle.vendors || []).length || 12,
              avgWarrantyYears: 10,
            }).contentMarkdown;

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

    if (action === "INSPECT_POST_GSC_INTENTS") {
      const postId = String(body.postId || "").trim();
      if (!postId) return NextResponse.json({ error: "postId is required." }, { status: 400 });
      const days = Math.min(365, Math.max(7, Number(body.days) || 28));
      const report = await inspectPostGscForSingleBlog(postId, days);
      return NextResponse.json({ success: true, ...report });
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

      const result = await humanizeAndUpgradePostRow(
        row,
        {
          title: typeof body.title === "string" ? body.title : undefined,
          metaTitle: typeof body.metaTitle === "string" ? body.metaTitle : undefined,
          metaDesc: typeof body.metaDesc === "string" ? body.metaDesc : undefined,
          tldrAnswer: typeof body.tldrAnswer === "string" ? body.tldrAnswer : undefined,
          sections: Array.isArray(body.sections) ? body.sections : undefined,
          minWords: typeof body.minWords === "number" ? body.minWords : undefined,
        },
        body.llmConfig
      );

      await logAdminAction(auth.actor.id, "SEO_AI_HUMANIZE_POST", "SeoPost", row.id, {
        engineUsed: result.engineUsed,
        grade: result.qualityAudit.grade,
        pct: result.qualityAudit.pct,
      });

      return NextResponse.json({
        success: true,
        engineUsed: result.engineUsed,
        post: { id: result.updatedRow.id, ...result.updatedBundle, qualityAudit: result.qualityAudit },
      });
    }

    if (action === "APPLY_GSC_INTENT_AI") {
      const postId = String(body.postId || "").trim();
      if (!postId) return NextResponse.json({ error: "postId is required." }, { status: 400 });
      const selectedQueries = Array.isArray(body.selectedQueries) ? body.selectedQueries : [];
      const result = await applyGscIntentAiOptimization({
        postId,
        selectedQueries,
        optimizeMeta: body.optimizeMeta !== false,
        optimizeAeoFaqs: body.optimizeAeoFaqs !== false,
        appendIntentSection: body.appendIntentSection !== false,
        llmConfig: body.llmConfig,
      });

      await logAdminAction(auth.actor.id, "SEO_APPLY_GSC_INTENT_AI", "SeoPost", postId, {
        engineUsed: result.engineUsed,
        addedFaqsCount: result.addedFaqsCount,
        appendedHeading: result.appendedHeading,
        queryCount: selectedQueries.length,
      });

      return NextResponse.json(result);
    }

    if (action === "PAUSE_BATCH" || action === "STOP_BATCH") {
      const job = action === "PAUSE_BATCH" ? pauseServerBatchJob() : stopServerBatchJob();
      return NextResponse.json({ success: true, job });
    }

    if (action === "CANCEL_BATCH") {
      const job = await cancelServerBatchJob(Boolean(body.clearRemainingQueue));
      await logAdminAction(auth.actor.id, "SEO_CANCEL_BATCH", "SeoTopicQueue", job.jobId || undefined, {
        clearRemainingQueue: Boolean(body.clearRemainingQueue),
        doneCount: job.doneCount,
      });
      return NextResponse.json({ success: true, job });
    }

    if (action === "RESUME_BATCH") {
      const job = await resumeServerBatchJob({ llmConfig: body.llmConfig });
      await logAdminAction(auth.actor.id, "SEO_RESUME_BATCH", "SeoTopicQueue", job.jobId || undefined, {
        totalTargets: job.totalTargets,
      });
      return NextResponse.json({ success: true, job });
    }

    if (action === "CLEAR_BATCH_LOGS") {
      const job = clearBatchJobConsole();
      return NextResponse.json({ success: true, job });
    }

    if (action === "START_BATCH") {
      const job = await startServerBatchJob({
        minWords: Math.max(1500, Number(body.minWords) || 2400),
        llmConfig: body.llmConfig,
        authorName: body.authorName,
        authorRole: body.authorRole,
        reviewerName: body.reviewerName ? String(body.reviewerName) : undefined,
        reviewerCreds: body.reviewerCreds ? String(body.reviewerCreds) : undefined,
        webhookUrl: body.webhookUrl ? String(body.webhookUrl) : undefined,
        gitPush: Boolean(body.gitPush),
        pingIndexers: Boolean(body.pingIndexers),
        pingGoogle: Boolean(body.pingGoogle),
        topicIds: Array.isArray(body.topicIds) ? body.topicIds.map(String) : undefined,
      });
      await logAdminAction(auth.actor.id, "SEO_START_BATCH", "SeoTopicQueue", job.jobId || undefined, {
        totalTargets: job.totalTargets,
        workerCount: job.workerCount,
      });
      return NextResponse.json({ success: true, job });
    }

    if (action === "AUTO_PIPELINE_ONE") {
      let topicRow: any = null;
      if (body.topicId) {
        topicRow = await prisma.seoTopicQueue.findUnique({ where: { id: String(body.topicId) } });
        if (!topicRow) {
          return NextResponse.json({ error: "Topic not found in queue." }, { status: 404 });
        }
      } else {
        topicRow = await prisma.seoTopicQueue.findFirst({
          where: { status: "QUEUED" },
          orderBy: [{ publishTier: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
        });
        if (!topicRow) {
          return NextResponse.json({ error: "No QUEUED topics left in Topic Queue." }, { status: 404 });
        }
      }

      const res = await executeAutoPipelineForTopic({
        topicRow,
        minWords: Math.max(1500, Number(body.minWords) || 2400),
        authorName: body.authorName,
        authorRole: body.authorRole,
        reviewerName: body.reviewerName ? String(body.reviewerName) : undefined,
        reviewerCreds: body.reviewerCreds ? String(body.reviewerCreds) : undefined,
        llmConfig: body.llmConfig,
        webhookUrl: body.webhookUrl ? String(body.webhookUrl) : undefined,
        gitPush: Boolean(body.gitPush),
        pingIndexers: Boolean(body.pingIndexers),
        pingGoogle: Boolean(body.pingGoogle),
      });

      await logAdminAction(auth.actor.id, "SEO_AUTO_PIPELINE_ONE", "SeoPost", res.postId, {
        topicId: res.topicId,
        slug: res.slug,
        wordCount: res.wordCount,
        scoreTotal: res.scoreTotal,
        grade: res.grade,
      });

      return NextResponse.json({ success: true, ...res });
    }

    if (action === "AUTO_PROMOTE_HITL") {
      const res = await autoPromoteHitlPostsToLive({
        llmConfig: body.llmConfig,
        reviewerName: body.reviewerName ? String(body.reviewerName) : undefined,
        reviewerCreds: body.reviewerCreds ? String(body.reviewerCreds) : undefined,
        webhookUrl: body.webhookUrl ? String(body.webhookUrl) : undefined,
        gitPush: Boolean(body.gitPush),
        pingIndexers: body.pingIndexers !== false,
        pingGoogle: body.pingGoogle !== false,
        postIds: Array.isArray(body.postIds) ? body.postIds.map(String) : undefined,
      });

      await logAdminAction(auth.actor.id, "SEO_AUTO_PROMOTE_HITL", "SeoPost", undefined, {
        checked: res.checked,
        promotedCount: res.promoted.length,
        blockedCount: res.blocked.length,
        normalizedQueueCount: res.normalizedQueueCount,
      });

      return NextResponse.json({ success: true, ...res });
    }

    if (action === "REPAIR_EXISTING_GUIDES") {
      const res = await repairExistingSeoPosts({
        postIds: Array.isArray(body.postIds) ? body.postIds.map(String) : undefined,
        statuses: Array.isArray(body.statuses) ? body.statuses.map(String) : undefined,
      });

      await logAdminAction(auth.actor.id, "SEO_REPAIR_EXISTING_GUIDES", "SeoPost", undefined, res);
      return NextResponse.json({ success: true, ...res });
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

      const faqs = JSON.parse(row.faqJson || "[]");
      const keyStats = JSON.parse(row.keyStatsJson || "[]");
      const citations = JSON.parse(row.citationsJson || "[]");
      const vendors = JSON.parse(row.vendorSnapshotJson || "[]");

      const compiled = compileHumanizedPostFields({
        title: row.title,
        metaTitle: row.metaTitle,
        metaDesc: row.metaDesc,
        tldrAnswer: row.tldrAnswer,
        sections,
        faqs,
        keyStats,
        targetGeo: row.targetGeo,
        vendorCount: Array.isArray(vendors) ? vendors.length : catalog.vendorCount,
        avgWarrantyYears: catalog.avgWarrantyYears,
      });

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
        citations,
        vendors,
        ymylDisclaimer: row.ymylDisclaimer,
        sponsorshipDisclosure: row.sponsorshipDisclosure,
        authorName: row.authorName,
        reviewerName: row.reviewerName,
      });

      const updatedRow = await prisma.seoPost.update({
        where: { id: row.id },
        data: {
          sectionsJson: JSON.stringify(compiled.sections),
          contentMarkdown: compiled.contentMarkdown,
          wordCount: score.wordCount,
          readingMinutes: Math.max(12, Math.round(score.wordCount / 220)),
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
      const noteMeta = parseTopicNotesMetadata(topicRow?.notes);
      const requestedMinWords = Math.max(1500, Math.min(8500, Number(body.minWords) || 3000));
      const result = await generateFullSeoArticle({
        keyword,
        slug: topicRow?.slug || body.slug,
        targetGeo: (topicRow?.targetGeo || body.targetGeo || "GLOBAL") as SeoGeoTarget,
        intent: (topicRow?.intent || body.intent || "COST") as SeoIntentType,
        clusterRole: (topicRow?.clusterRole || body.clusterRole || "PILLAR") as any,
        parentPillarSlug: topicRow?.parentPillarSlug || body.parentPillarSlug || null,
        linkedPresetCode: noteMeta.preset || body.linkedPresetCode || "terrace-room",
        secondaryKeywords: noteMeta.secondaryKeywords,
        minWords: requestedMinWords,
        authorName: body.authorName,
        authorRole: body.authorRole,
        llmConfig: body.llmConfig,
        skipLlmHumanize: true,
      });

      const createdRow = await prisma.seoPost.findUnique({ where: { id: result.postId } });
      const upgraded = createdRow
        ? await humanizeAndUpgradePostRow(
            createdRow,
            {
              reviewerName: body.reviewerName ? String(body.reviewerName) : undefined,
              reviewerCreds: body.reviewerCreds ? String(body.reviewerCreds) : undefined,
              minWords: requestedMinWords,
            },
            body.llmConfig
          )
        : null;

      if (topicRow) {
        await prisma.seoTopicQueue.update({
          where: { id: topicRow.id },
          data: { status: "DONE", postId: result.postId, errorMsg: null },
        });
      }

      const promotedRes = body.autoPublish
        ? await autoPromoteHitlPostsToLive({
            postIds: [result.postId],
            llmConfig: body.llmConfig,
            reviewerName: body.reviewerName ? String(body.reviewerName) : undefined,
            reviewerCreds: body.reviewerCreds ? String(body.reviewerCreds) : undefined,
            webhookUrl: body.webhookUrl ? String(body.webhookUrl) : undefined,
            gitPush: Boolean(body.gitPush),
            pingIndexers: body.pingIndexers !== false,
            pingGoogle: body.pingGoogle !== false,
          })
        : null;

      const finalWordCount = upgraded ? upgraded.score.wordCount : result.wordCount;
      const finalScoreTotal = upgraded ? upgraded.score.total : result.scoreTotal;

      await logAdminAction(auth.actor.id, "SEO_GENERATE_GUIDE", "SeoPost", result.postId, {
        ...result,
        wordCount: finalWordCount,
        scoreTotal: finalScoreTotal,
        grade: upgraded?.qualityAudit.grade,
        pct: upgraded?.qualityAudit.pct,
        autoPublished: Boolean(promotedRes && promotedRes.promoted.length > 0),
      });
      return NextResponse.json({
        success: true,
        ...result,
        wordCount: finalWordCount,
        scoreTotal: finalScoreTotal,
        ...(upgraded ? { grade: upgraded.qualityAudit.grade, pct: upgraded.qualityAudit.pct } : {}),
        ...(promotedRes ? { autoPromote: promotedRes } : {}),
      });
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

    const compiled = compileHumanizedPostFields({
      title,
      metaTitle,
      metaDesc,
      tldrAnswer,
      sections: updatedSections,
      faqs,
      keyStats,
      targetGeo: existing.targetGeo,
      vendorCount: Array.isArray(vendors) ? vendors.length : 12,
      avgWarrantyYears: 10,
    });

    const resolvedAuthor =
      updates.authorSlug !== undefined
        ? String(updates.authorSlug || "") || null
        : (await resolveProfileForGeoAsync(existing.targetGeo, "AUTHOR").catch(() => null))?.slug ||
          resolveAuthorProfile(authorName, existing.targetGeo).slug;
    const resolvedReviewer = reviewerName
      ? updates.reviewerSlug !== undefined
        ? String(updates.reviewerSlug || "") || null
        : (await resolveProfileForGeoAsync(existing.targetGeo, "REVIEWER").catch(() => null))?.slug ||
          resolveReviewerProfile(reviewerName, existing.targetGeo).slug
      : null;

    const score = scoreSeoPost({
      title: compiled.title,
      slug: existing.slug,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      keyword: existing.keyword,
      tldrAnswer: compiled.tldrAnswer,
      contentMarkdown: compiled.contentMarkdown,
      faqs: compiled.faqs,
      keyStats: compiled.keyStats,
      citations,
      vendors,
      ymylDisclaimer,
      sponsorshipDisclosure,
      authorName,
      reviewerName,
    });

    const candidateAudit = auditSeoPostQuality({
      title: compiled.title,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      targetGeo: existing.targetGeo,
      keyword: existing.keyword,
      tldrAnswer: compiled.tldrAnswer,
      contentMarkdown: compiled.contentMarkdown,
      sections: compiled.sections,
      faqs: compiled.faqs,
      keyStats: compiled.keyStats,
      citations,
      vendors,
      ymylDisclaimer,
      sponsorshipDisclosure,
      priceVerifiedDate: existing.priceVerifiedDate || null,
      authorName,
      reviewerName,
      reviewerCreds,
      reviewedAt: reviewerName ? (existing.reviewedAt || new Date()).toISOString() : null,
    });
    const candidateGate = evaluatePublishQualityGate(candidateAudit, score);

    const requestedStatus = updates.status ? String(updates.status) : null;
    if ((requestedStatus === "APPROVED" || requestedStatus === "PUBLISHED") && !candidateGate.ok) {
      return NextResponse.json(
        {
          error: `Cannot mark ${requestedStatus}: Quality & Humanization Gate Failed (${candidateAudit.grade} ${candidateAudit.pct}% • Score ${score.total}/100) — ${candidateGate.reasons.slice(0, 3).join(" | ")}. Run AI Humanize & Strip Tells first.`,
        },
        { status: 400 }
      );
    }

    const nextStatus = requestedStatus
      ? requestedStatus
      : reviewerName && candidateGate.ok
      ? "APPROVED"
      : existing.status === "PUBLISHED" && !candidateGate.ok
      ? "HITL_REVIEW"
      : existing.status;

    const updated = await prisma.seoPost.update({
      where: { id: existing.id },
      data: {
        title: compiled.title,
        metaTitle: compiled.metaTitle,
        metaDesc: compiled.metaDesc,
        clusterRole,
        parentPillarSlug,
        tldrAnswer: compiled.tldrAnswer,
        sectionsJson: JSON.stringify(compiled.sections),
        contentMarkdown: compiled.contentMarkdown,
        wordCount: score.wordCount,
        readingMinutes: Math.max(12, Math.round(score.wordCount / 220)),
        faqJson: JSON.stringify(compiled.faqs),
        ...(updates.keyStats !== undefined || updates.keyStatsJson !== undefined
          ? { keyStatsJson: JSON.stringify(compiled.keyStats) }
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
        authorSlug: resolvedAuthor,
        reviewerName,
        reviewerCreds,
        reviewerSlug: resolvedReviewer,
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
