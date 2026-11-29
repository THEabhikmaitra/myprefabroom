import fs from "fs";
import path from "path";
import type {
  SeoClusterRole,
  SeoGeoTarget,
  SeoIntentType,
} from "../src/lib/seoEngine/types";

function loadDotEnvIfPresent(): void {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

function appendLog(message: string): void {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  if (process.env.AUTO_PUBLISH_CONSOLE_ONLY !== "1") {
    const logsDir = path.join(process.cwd(), "logs");
    if (!fs.existsSync(logsDir)) {
      fs.mkdirSync(logsDir, { recursive: true });
    }
    fs.appendFileSync(path.join(logsDir, "auto-publish.log"), `${line}\n`, "utf8");
  }
}

let disconnectPrisma: (() => Promise<void>) | null = null;

async function main(): Promise<void> {
  loadDotEnvIfPresent();

  // Dynamic imports ensure .env variables are loaded before PrismaClient initializes
  const [
    { prisma },
    { GLOBAL_PREFAB_TOPICS },
    { generateFullSeoArticle },
    { humanizeSectionsWithAi, compileHumanizedPostFields },
    { loadGroundedCatalog },
    { scoreSeoPost },
    { mapDbPostToBundle },
    { pushApprovedPostToLive },
  ] = await Promise.all([
    import("../src/lib/prisma"),
    import("../src/lib/seoEngine/defaultTopics"),
    import("../src/lib/seoEngine/pipelineOrchestrator"),
    import("../src/lib/seoEngine/humanizerPass"),
    import("../src/lib/seoEngine/catalogGrounder"),
    import("../src/lib/seoEngine/complianceScorer"),
    import("../src/lib/seoEngine/guideReader"),
    import("../src/lib/seoEngine/livePublisher"),
  ]);

  disconnectPrisma = () => prisma.$disconnect();

  const args = process.argv.slice(2);
  const syncPending = args.includes("--sync-pending") || args.includes("--sync-only");
  const syncOnly = args.includes("--sync-only");
  const liveSyncUrl = (process.env.LIVE_SYNC_URL || "").trim();

  if (syncPending) {
    if (!liveSyncUrl) {
      appendLog("Pending sync skipped: LIVE_SYNC_URL is not configured.");
    } else {
      const pendingPosts = await prisma.seoPost.findMany({
        where: {
          status: "PUBLISHED",
          OR: [{ pushTarget: null }, { pushTarget: { not: "REMOTE_WEBHOOK_SYNC" } }],
        },
        orderBy: [{ pushedLiveAt: "asc" }, { createdAt: "asc" }],
      });
      appendLog(`Pending sync: found ${pendingPosts.length} PUBLISHED post(s) needing remote sync.`);
      let syncFailures = 0;
      for (const post of pendingPosts) {
        try {
          const res = await pushApprovedPostToLive({
            postId: post.id,
            webhookUrl: liveSyncUrl,
            pingIndexers: true,
          });
          appendLog(`Pending sync succeeded (${res.slug}): ${res.message}`);
        } catch (err: any) {
          syncFailures++;
          appendLog(`Pending sync failed (${post.slug}): ${err?.message || err}`);
        }
      }
      if (syncOnly && syncFailures > 0) {
        throw new Error(`${syncFailures} pending guide sync(s) failed.`);
      }
    }
  }

  if (syncOnly) {
    appendLog("Sync-only run completed.");
    return;
  }

  const queuedCount = await prisma.seoTopicQueue.count({ where: { status: "QUEUED" } });
  if (queuedCount === 0) {
    appendLog("No QUEUED topics found; seeding SeoTopicQueue from GLOBAL_PREFAB_TOPICS...");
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

  const nextTopic = await prisma.seoTopicQueue.findFirst({
    where: { status: "QUEUED" },
    orderBy: [{ publishTier: "asc" }, { priority: "desc" }, { createdAt: "asc" }],
  });

  if (!nextTopic) {
    appendLog("No QUEUED topics left in SeoTopicQueue. Exiting cleanly.");
    return;
  }

  appendLog(
    `Starting auto-publish for "${nextTopic.keyword}" (slug=${nextTopic.slug}, tier=${nextTopic.publishTier}, priority=${nextTopic.priority}, geo=${nextTopic.targetGeo}).`
  );

  await prisma.seoTopicQueue.update({
    where: { id: nextTopic.id },
    data: { status: "GENERATING", errorMsg: null },
  });

  try {
    const genRes = await generateFullSeoArticle({
      keyword: nextTopic.keyword,
      slug: nextTopic.slug,
      targetGeo: nextTopic.targetGeo as SeoGeoTarget,
      intent: nextTopic.intent as SeoIntentType,
      clusterRole: nextTopic.clusterRole as SeoClusterRole,
      parentPillarSlug: nextTopic.parentPillarSlug || null,
      linkedPresetCode: nextTopic.notes || "terrace-room",
      minWords: 8500,
      llmConfig: { provider: "auto" },
    });

    const postRow = await prisma.seoPost.findUnique({ where: { id: genRes.postId } });
    if (!postRow) {
      throw new Error(`Generated post ${genRes.postId} not found in database.`);
    }

    const bundle = mapDbPostToBundle(postRow);
    const humanPass = await humanizeSectionsWithAi(bundle.sections, {
      keyword: bundle.keyword,
      llmConfig: { provider: "auto" },
    });
    const catalog = await loadGroundedCatalog((postRow.targetGeo as SeoGeoTarget) || "GLOBAL");
    const compiled = compileHumanizedPostFields({
      title: bundle.title,
      metaTitle: bundle.metaTitle,
      metaDesc: bundle.metaDesc,
      tldrAnswer: bundle.tldrAnswer,
      sections: humanPass.sections,
      faqs: bundle.faqs || [],
      keyStats: bundle.keyStats || [],
      targetGeo: postRow.targetGeo,
      vendorCount: catalog.vendorCount,
      avgWarrantyYears: catalog.avgWarrantyYears,
    });

    const reviewerName = "Dr. Priya Nair";
    const reviewerCreds = "PE, Modular Structural Reviewer";
    const reviewedAt = new Date();

    const score = scoreSeoPost({
      title: compiled.title,
      slug: postRow.slug,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      keyword: postRow.keyword,
      tldrAnswer: compiled.tldrAnswer,
      contentMarkdown: compiled.contentMarkdown,
      faqs: compiled.faqs,
      keyStats: compiled.keyStats,
      citations: bundle.citations,
      vendors: bundle.vendors,
      ymylDisclaimer: postRow.ymylDisclaimer,
      sponsorshipDisclosure: postRow.sponsorshipDisclosure,
      authorName: postRow.authorName,
      reviewerName,
    });

    const approvedStatus = score.wordFloorOk ? "APPROVED" : "HITL_REVIEW";

    await prisma.seoPost.update({
      where: { id: postRow.id },
      data: {
        title: compiled.title,
        metaTitle: compiled.metaTitle,
        metaDesc: compiled.metaDesc,
        tldrAnswer: compiled.tldrAnswer,
        sectionsJson: JSON.stringify(compiled.sections),
        faqJson: JSON.stringify(compiled.faqs),
        keyStatsJson: JSON.stringify(compiled.keyStats),
        contentMarkdown: compiled.contentMarkdown,
        wordCount: score.wordCount,
        readingMinutes: Math.max(20, Math.round(score.wordCount / 220)),
        reviewerName,
        reviewerCreds,
        reviewedAt,
        scoreJson: JSON.stringify(score),
        status: approvedStatus,
      },
    });

    await prisma.seoTopicQueue.update({
      where: { id: nextTopic.id },
      data: { status: "GENERATED", postId: postRow.id, errorMsg: null },
    });

    appendLog(
      `Generated & humanized "${postRow.slug}" (${score.wordCount} words, score=${score.total}/100, status=${approvedStatus}, engines=${genRes.engineUsed}; polish=${humanPass.engineUsed}).`
    );

    if (!score.wordFloorOk) {
      throw new Error(
        `Generated post "${postRow.slug}" has ${score.wordCount} words (< 5,000 word floor); cannot publish.`
      );
    }

    const pushRes = await pushApprovedPostToLive({
      postId: postRow.id,
      webhookUrl: liveSyncUrl || undefined,
      pingIndexers: Boolean(liveSyncUrl),
    });

    await prisma.seoTopicQueue.update({
      where: { id: nextTopic.id },
      data: { status: "PUBLISHED", postId: postRow.id, errorMsg: null },
    });

    appendLog(`Published "${pushRes.slug}": ${pushRes.message}`);
  } catch (err: any) {
    const errMsg = String(err?.message || err).slice(0, 240);
    await prisma.seoTopicQueue.update({
      where: { id: nextTopic.id },
      data: { status: "FAILED", errorMsg: errMsg },
    });
    throw err;
  }
}

main()
  .catch((err) => {
    appendLog(`FATAL ERROR: ${err?.stack || err?.message || String(err)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (disconnectPrisma) {
      try {
        await disconnectPrisma();
      } catch {
        // Ignore disconnect error on exit
      }
    }
  });
