import fs from "fs";
import path from "path";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { prisma } from "@/lib/prisma";
import { getGuidesStorageDir, mapDbPostToBundle } from "./guideReader";
import { scoreSeoPost } from "./complianceScorer";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "./qualityAuditor";
import { getPublicSiteSeoConfig } from "./siteConfigReader";
import { broadcastUrlsToIndexers } from "./indexingService";

const execFileAsync = promisify(execFile);

export interface PushLiveOptions {
  postId: string;
  webhookUrl?: string;
  gitPush?: boolean;
  pingIndexers?: boolean;
  pingGoogle?: boolean;
  commitMessage?: string;
}

export async function pushApprovedPostToLive(opts: PushLiveOptions): Promise<{
  success: boolean;
  slug: string;
  filePath: string;
  webhookSynced: boolean;
  gitPushed: boolean;
  indexingResult?: any;
  message: string;
}> {
  const row = await prisma.seoPost.findUnique({ where: { id: opts.postId } });
  if (!row) throw new Error("SEO post not found");

  const bundle = mapDbPostToBundle(row);
  const latestScore = scoreSeoPost({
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
    reviewerName: bundle.reviewerName,
  });

  if (!latestScore.wordFloorOk) {
    throw new Error(
      `HITL Gate Blocked: Post has ${latestScore.wordCount} words. Minimum 5,000 words required before Push to Live.`
    );
  }
  if (!latestScore.reviewerSignedOff) {
    throw new Error(
      "HITL Gate Blocked: Reviewer Name & E-E-A-T sign-off required before pushing live."
    );
  }

  const qualityAudit = auditSeoPostQuality(bundle);
  const qualityGate = evaluatePublishQualityGate(qualityAudit, latestScore);
  if (!qualityGate.ok) {
    throw new Error(
      `Quality & Humanization Gate Blocked (Grade ${qualityAudit.grade} • ${qualityAudit.pct}% • Score ${latestScore.total}/100): ${qualityGate.reasons.slice(0, 4).join(" | ")}. Run AI Humanize & Strip Tells first.`
    );
  }

  const targetUrl = (opts.webhookUrl || process.env.LIVE_SYNC_URL || "").trim();
  const syncSecret = (process.env.SEO_SYNC_SECRET || process.env.NEXTAUTH_SECRET || "").trim();
  if (targetUrl && !syncSecret) {
    throw new Error("Missing SEO_SYNC_SECRET / NEXTAUTH_SECRET for remote webhook sync");
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const reviewedAt = row.reviewedAt || now;
  const pushTarget = targetUrl
    ? "REMOTE_WEBHOOK_SYNC"
    : opts.gitPush
    ? "STATIC+GIT"
    : "LOCAL_STATIC_BUNDLE";
  const nextScoreJson = JSON.stringify({ ...latestScore, readyToPublish: true });

  // Build candidate bundle & perform remote webhook POST before marking local DB PUBLISHED
  const candidateBundle = mapDbPostToBundle({
    ...row,
    status: "PUBLISHED",
    wordCount: latestScore.wordCount,
    scoreJson: nextScoreJson,
    pushedLiveAt: now,
    reviewedAt,
    pushTarget,
  });

  let webhookSynced = false;
  if (targetUrl) {
    let parsedTarget: URL;
    try {
      parsedTarget = new URL(targetUrl);
    } catch {
      throw new Error("Invalid LIVE_SYNC_URL / webhookUrl");
    }
    const targetHost = parsedTarget.hostname.toLowerCase();
    const allowedHosts = new Set(["127.0.0.1", "localhost", "myprefabroom.com", "www.myprefabroom.com"]);
    for (const envUrl of [process.env.LIVE_SYNC_URL, process.env.NEXT_PUBLIC_SITE_URL]) {
      if (envUrl) {
        try {
          allowedHosts.add(new URL(envUrl).hostname.toLowerCase());
        } catch {}
      }
    }
    const isLocalHost = targetHost === "127.0.0.1" || targetHost === "localhost";
    const schemeOk = parsedTarget.protocol === "https:" || (isLocalHost && parsedTarget.protocol === "http:");
    if (!schemeOk || (!allowedHosts.has(targetHost) && !targetHost.endsWith(".myprefabroom.com"))) {
      throw new Error(`Blocked non-allowlisted live webhook host: ${targetHost}`);
    }

    const safeTargetUrl = new URL(parsedTarget.pathname + parsedTarget.search, parsedTarget.origin).toString();
    const payload = JSON.stringify(candidateBundle);
    const sig = crypto.createHmac("sha256", syncSecret).update(payload).digest("hex");
    const syncRes = await fetch(safeTargetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-seo-signature": sig,
      },
      body: payload,
      signal: AbortSignal.timeout(45000),
    });
    if (!syncRes.ok) {
      const errTxt = await syncRes.text().catch(() => "");
      throw new Error(`Remote live webhook failed (${syncRes.status}): ${errTxt.slice(0, 180)}`);
    }
    webhookSynced = true;
  }

  const updatedRow = await prisma.seoPost.update({
    where: { id: row.id },
    data: {
      status: "PUBLISHED",
      wordCount: latestScore.wordCount,
      scoreJson: nextScoreJson,
      pushedLiveAt: now,
      reviewedAt,
      pushTarget,
    },
  });

  const publishedBundle = mapDbPostToBundle(updatedRow);
  publishedBundle.status = "PUBLISHED";
  publishedBundle.pushedLiveAt = nowIso;

  // Write portable SSR JSON bundle to src/content/guides/<slug>.json
  const dir = getGuidesStorageDir();
  const filePath = path.join(dir, `${publishedBundle.slug}.json`);
  fs.writeFileSync(filePath, JSON.stringify(publishedBundle, null, 2), "utf8");

  let gitPushed = false;
  if (opts.gitPush) {
    const relBundlePath = `src/content/guides/${publishedBundle.slug}.json`;
    const safeMsg = (opts.commitMessage || `content(guides): publish ${publishedBundle.slug}`).replace(
      /["\r\n]/g,
      " "
    );
    await execFileAsync("git", ["add", relBundlePath], {
      cwd: process.cwd(),
    });
    const { stdout: statusOut } = await execFileAsync(
      "git",
      ["status", "--porcelain", "--", relBundlePath],
      { cwd: process.cwd() }
    );
    if (statusOut.trim().length > 0) {
      await execFileAsync("git", ["commit", "-m", safeMsg], { cwd: process.cwd() });
      await execFileAsync("git", ["push", "origin", "main"], { cwd: process.cwd() });
      gitPushed = true;
    }
  }

  let indexingResult: any = undefined;
  if (opts.pingIndexers) {
    try {
      const cfg = await getPublicSiteSeoConfig();
      const targetPageUrl = `${cfg.siteUrl}/guides/${publishedBundle.slug}`;
      const urlsToPing =
        opts.pingGoogle === false ? [targetPageUrl] : [targetPageUrl, `${cfg.siteUrl}/guides`];
      indexingResult = await broadcastUrlsToIndexers(
        urlsToPing,
        "URL_UPDATED",
        opts.pingGoogle !== false
      );
    } catch (idxErr: any) {
      indexingResult = { error: idxErr?.message || "Indexer ping failed" };
    }
  }

  return {
    success: true,
    slug: publishedBundle.slug,
    filePath: `src/content/guides/${publishedBundle.slug}.json`,
    webhookSynced,
    gitPushed,
    indexingResult,
    message: gitPushed
      ? `Published & git-pushed src/content/guides/${publishedBundle.slug}.json to origin/main.`
      : webhookSynced
      ? `Published locally & synced live via signed webhook to ${targetUrl}.`
      : `Published bundle src/content/guides/${publishedBundle.slug}.json — ready for /guides/${publishedBundle.slug} or git push.`,
  };
}
