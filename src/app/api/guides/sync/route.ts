import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { verifyHmacSignature } from "@/lib/adminSync";
import { countWords, scoreSeoPost } from "@/lib/seoEngine/complianceScorer";
import { clearGuideReaderCache, getGuidesStorageDir } from "@/lib/seoEngine/guideReader";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "@/lib/seoEngine/qualityAuditor";
import { resolveConsolidatedGuideTarget } from "@/lib/seoEngine/guideConsolidation";
import { decodeCbor } from "@/lib/binary/cborCodec";
import { decodeGuideSyncProto } from "@/lib/binary/protoWireCodec";
import { inflateRawBytes } from "@/lib/binary/compressionCodec";

export async function POST(req: NextRequest) {
  try {
    const rawBuf = Buffer.from(await req.arrayBuffer());
    const sig = req.headers.get("x-seo-signature") || "";
    const authCheck = verifyHmacSignature(rawBuf, sig);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const contentEncoding = (req.headers.get("content-encoding") || "").toLowerCase();
    const payloadBytes: Uint8Array = contentEncoding.includes("deflate-raw")
      ? await inflateRawBytes(rawBuf)
      : rawBuf;

    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    let bundle: Record<string, any>;
    if (contentType.includes("application/x-protobuf") || contentType.includes("application/protobuf")) {
      bundle = decodeGuideSyncProto(payloadBytes);
    } else if (contentType.includes("application/cbor")) {
      bundle = decodeCbor<Record<string, any>>(payloadBytes);
    } else {
      bundle = JSON.parse(Buffer.from(payloadBytes).toString("utf8"));
    }
    const rawSlug = String(bundle.slug || "").trim().toLowerCase();
    const cleanSlug = rawSlug.replace(/[^a-z0-9-]/g, "");
    if (!cleanSlug || cleanSlug !== rawSlug) {
      return NextResponse.json(
        { error: "Invalid slug: must contain only lowercase letters, numbers, and hyphens." },
        { status: 400 }
      );
    }

    const consolidatedTarget = resolveConsolidatedGuideTarget(cleanSlug);
    if (bundle.status === "CONSOLIDATED" || consolidatedTarget) {
      await prisma.seoPost.updateMany({
        where: { slug: cleanSlug },
        data: { status: "CONSOLIDATED" },
      });
      return NextResponse.json({
        success: true,
        slug: cleanSlug,
        status: "CONSOLIDATED",
        redirectTo: consolidatedTarget ? `/guides/${consolidatedTarget}` : null,
      });
    }

    const sections = Array.isArray(bundle.sections) ? bundle.sections : [];
    const faqs = Array.isArray(bundle.faqs) ? bundle.faqs : [];
    const serverWordCount = countWords(
      [
        String(bundle.tldrAnswer || ""),
        ...sections.map((s: any) => `${String(s?.heading || "")} ${String(s?.markdown || "")}`),
        ...faqs.map((f: any) => `${String(f?.question || "")} ${String(f?.answer || "")}`),
      ].join("\n\n")
    );

    if (serverWordCount < 1500 || !String(bundle.reviewerName || "").trim()) {
      return NextResponse.json(
        {
          error: `Rejected: HITL requires >= 1,500 verified words (got ${serverWordCount}) & signed human reviewerName.`,
        },
        { status: 400 }
      );
    }

    const syncScore = scoreSeoPost({
      title: String(bundle.title || ""),
      slug: cleanSlug,
      metaTitle: String(bundle.metaTitle || ""),
      metaDesc: String(bundle.metaDesc || ""),
      keyword: String(bundle.keyword || bundle.title || ""),
      tldrAnswer: String(bundle.tldrAnswer || ""),
      contentMarkdown: String(bundle.contentMarkdown || ""),
      faqs,
      keyStats: Array.isArray(bundle.keyStats) ? bundle.keyStats : [],
      citations: Array.isArray(bundle.citations) ? bundle.citations : [],
      vendors: Array.isArray(bundle.vendors) ? bundle.vendors : [],
      ymylDisclaimer: String(bundle.ymylDisclaimer || ""),
      sponsorshipDisclosure: String(bundle.sponsorshipDisclosure || ""),
      authorName: String(bundle.authorName || ""),
      reviewerName: String(bundle.reviewerName || ""),
    });
    const syncAudit = auditSeoPostQuality({
      title: String(bundle.title || ""),
      metaTitle: String(bundle.metaTitle || ""),
      metaDesc: String(bundle.metaDesc || ""),
      targetGeo: String(bundle.targetGeo || "GLOBAL"),
      keyword: String(bundle.keyword || bundle.title || ""),
      tldrAnswer: String(bundle.tldrAnswer || ""),
      contentMarkdown: String(bundle.contentMarkdown || ""),
      sections,
      faqs,
      keyStats: Array.isArray(bundle.keyStats) ? bundle.keyStats : [],
      citations: Array.isArray(bundle.citations) ? bundle.citations : [],
      vendors: Array.isArray(bundle.vendors) ? bundle.vendors : [],
      ymylDisclaimer: String(bundle.ymylDisclaimer || ""),
      sponsorshipDisclosure: String(bundle.sponsorshipDisclosure || ""),
      priceVerifiedDate: bundle.priceVerifiedDate ? String(bundle.priceVerifiedDate) : null,
      authorName: String(bundle.authorName || ""),
      reviewerName: String(bundle.reviewerName || ""),
      reviewerCreds: bundle.reviewerCreds ? String(bundle.reviewerCreds) : null,
      reviewedAt: bundle.reviewedAt ? String(bundle.reviewedAt) : null,
    });
    const syncGate = evaluatePublishQualityGate(syncAudit, syncScore);
    if (!syncGate.ok) {
      return NextResponse.json(
        {
          error: `Rejected by Quality & Humanization Gate (Grade ${syncAudit.grade} ${syncAudit.pct}% • Score ${syncScore.total}/100): ${syncGate.reasons.slice(0, 4).join(" | ")}`,
        },
        { status: 400 }
      );
    }

    const commonData = {
      title: String(bundle.title),
      metaTitle: String(bundle.metaTitle),
      metaDesc: String(bundle.metaDesc),
      targetGeo: String(bundle.targetGeo || "GLOBAL"),
      keyword: String(bundle.keyword || bundle.title),
      intent: String(bundle.intent || "COST"),
      clusterRole: String(bundle.clusterRole || "PILLAR"),
      parentPillarSlug: bundle.parentPillarSlug ? String(bundle.parentPillarSlug) : null,
      status: "PUBLISHED",
      tldrAnswer: String(bundle.tldrAnswer),
      sectionsJson: JSON.stringify(sections),
      contentMarkdown: String(bundle.contentMarkdown),
      wordCount: serverWordCount,
      readingMinutes: Number(bundle.readingMinutes || 25),
      faqJson: JSON.stringify(faqs),
      keyStatsJson: JSON.stringify(bundle.keyStats || []),
      citationsJson: JSON.stringify(bundle.citations || []),
      vendorSnapshotJson: JSON.stringify(bundle.vendors || []),
      guideImagesJson: JSON.stringify(bundle.guideImages || []),
      ymylDisclaimer: String(bundle.ymylDisclaimer),
      sponsorshipDisclosure: String(bundle.sponsorshipDisclosure || ""),
      priceVerifiedDate: bundle.priceVerifiedDate ? String(bundle.priceVerifiedDate) : null,
      authorName: String(bundle.authorName),
      authorRole: String(bundle.authorRole),
      reviewerName: String(bundle.reviewerName),
      reviewerCreds: bundle.reviewerCreds ? String(bundle.reviewerCreds) : null,
      reviewedAt: bundle.reviewedAt ? new Date(bundle.reviewedAt) : new Date(),
      scoreJson: JSON.stringify(bundle.score || {}),
      linkedPresetCode: bundle.linkedPresetCode || null,
      pushedLiveAt: new Date(),
      pushTarget: "REMOTE_WEBHOOK_SYNC",
    };

    await prisma.seoPost.upsert({
      where: { slug: cleanSlug },
      update: commonData,
      create: { slug: cleanSlug, ...commonData },
    });

    try {
      const dir = getGuidesStorageDir();
      fs.writeFileSync(
        path.join(dir, `${cleanSlug}.json`),
        JSON.stringify({ ...bundle, slug: cleanSlug, wordCount: serverWordCount }, null, 2),
        "utf8"
      );
      clearGuideReaderCache();
    } catch {
      // Read-only filesystem safe ignore
    }

    revalidatePath("/guides");
    revalidatePath(`/guides/${cleanSlug}`);
    revalidatePath("/sitemap.xml");
    revalidatePath("/feed.xml");
    revalidatePath("/llms.txt");

    return NextResponse.json({
      success: true,
      slug: cleanSlug,
      wordCount: serverWordCount,
      status: "PUBLISHED",
    });
  } catch (error: any) {
    console.error("POST /api/guides/sync error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
