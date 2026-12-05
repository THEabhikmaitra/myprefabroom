import fs from "fs";
import path from "path";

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
    {
      executeAutoPipelineForTopic,
      autoPromoteHitlPostsToLive,
      relocalizePublishedGuidesToTargetGeo,
    },
    { pushApprovedPostToLive },
  ] = await Promise.all([
    import("../src/lib/prisma"),
    import("../src/lib/seoEngine/defaultTopics"),
    import("../src/lib/seoEngine/batchJobManager"),
    import("../src/lib/seoEngine/livePublisher"),
  ]);

  disconnectPrisma = () => prisma.$disconnect();

  const args = process.argv.slice(2);
  const relocalize = args.includes("--relocalize") || args.includes("--relocalize-only");
  const relocalizeOnly = args.includes("--relocalize-only");
  const syncPending = args.includes("--sync-pending") || args.includes("--sync-only");
  const syncOnly = args.includes("--sync-only");
  const liveSyncUrl = (process.env.LIVE_SYNC_URL || "").trim();

  if (relocalize) {
    appendLog("Starting relocalization sweep across published guides (removing foreign INR leaks)...");
    const relocRes = await relocalizePublishedGuidesToTargetGeo({
      includeIndiaFixes: true,
      webhookUrl: liveSyncUrl || undefined,
      syncRemote: Boolean(liveSyncUrl),
      syncConcurrency: 6,
    });
    appendLog(
      `Relocalization complete: checked=${relocRes.totalChecked}, updatedLocal=${relocRes.updatedLocal}, syncedRemote=${relocRes.syncedRemote}, failed=${relocRes.failed.length}.`
    );
    if (relocRes.failed.length > 0) {
      for (const f of relocRes.failed.slice(0, 10)) {
        appendLog(`Relocalization failure (${f.slug}): ${f.reason}`);
      }
      throw new Error(`${relocRes.failed.length} guide(s) failed relocalization.`);
    }
    if (relocalizeOnly && !syncPending) {
      return;
    }
  }

  const hitlReviewer = (process.env.HITL_REVIEWER_NAME || "").trim() || undefined;
  const hitlCreds = (process.env.HITL_REVIEWER_CREDS || "").trim() || undefined;
  let blockedHitlCount = 0;

  if (syncPending) {
    if (!hitlReviewer) {
      appendLog("AUTO_PROMOTE skipped: set HITL_REVIEWER_NAME explicitly for human sign-off.");
    } else {
      const hitlRes = await autoPromoteHitlPostsToLive({
        llmConfig: { provider: "auto" },
        reviewerName: hitlReviewer,
        reviewerCreds: hitlCreds || "Modular Engineering Reviewer",
        webhookUrl: liveSyncUrl || undefined,
        pingIndexers: Boolean(liveSyncUrl),
        pingGoogle: Boolean(liveSyncUrl),
      });
      blockedHitlCount = hitlRes.blocked.length;
      if (hitlRes.normalizedQueueCount > 0) {
        appendLog(`Normalized ${hitlRes.normalizedQueueCount} legacy PUBLISHED queue row(s) to DONE.`);
      }
      if (hitlRes.checked > 0) {
        appendLog(
          `HITL promotion: checked=${hitlRes.checked}, promoted=${hitlRes.promoted.length}, blocked=${hitlRes.blocked.length}.`
        );
      }
    }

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
            pingGoogle: true,
          });
          appendLog(`Pending sync succeeded (${res.slug}): ${res.message}`);
        } catch (err: any) {
          syncFailures++;
          appendLog(`Pending sync failed (${post.slug}): ${err?.message || err}`);
        }
      }
      if (syncOnly && (syncFailures > 0 || blockedHitlCount > 0)) {
        throw new Error(
          `${syncFailures} pending guide sync(s) and ${blockedHitlCount} HITL promotion(s) failed.`
        );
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
    `Starting pipeline for "${nextTopic.keyword}" (slug=${nextTopic.slug}, tier=${nextTopic.publishTier}, geo=${nextTopic.targetGeo}).`
  );

  const res = await executeAutoPipelineForTopic({
    topicRow: nextTopic,
    minWords: 2400,
    reviewerName: hitlReviewer,
    reviewerCreds: hitlCreds,
    llmConfig: { provider: "auto" },
    webhookUrl: liveSyncUrl || undefined,
    pingIndexers: Boolean(liveSyncUrl),
    pingGoogle: Boolean(liveSyncUrl),
  });

  appendLog(
    `Processed "${res.slug}" (${res.wordCount} words, score=${res.scoreTotal}/100, grade=${res.grade}).`
  );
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
