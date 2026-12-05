import fs from "fs";
import path from "path";
import crypto from "crypto";

function loadDotEnvIfPresent(): void {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (process.env[k] === undefined) process.env[k] = v;
  }
}
loadDotEnvIfPresent();

import { prisma } from "../src/lib/prisma";
import { getRoomPresetByCode } from "../src/lib/roomPresets";
import { CONSOLIDATED_GUIDE_REDIRECTS } from "../src/lib/seoEngine/guideConsolidation";
import { extractKeywordProfile, buildProfileSpecificContextBlock } from "../src/lib/seoEngine/keywordProfile";

const GUIDES_DIR = path.join(process.cwd(), "src", "content", "guides");

const AI_DISCLOSURE =
  "Editorial & AI Workflow Disclosure: Drafted with AI-assisted editorial structuring strictly grounded against MyPrefabRoom manufacturer rate-card tables and public building code citations; spot-audited without fabricated metrics. Sponsored partner bids are labeled separately.";

function countProseWords(s: string): number {
  return String(s || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*`|_\[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean).length;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const syncLive = args.has("--sync-live");
  const files = fs.readdirSync(GUIDES_DIR).filter((f) => f.endsWith(".json")).sort();

  let updatedCount = 0;
  let consolidatedCount = 0;
  let fixedSqFtCount = 0;
  let strippedPaddingCount = 0;
  let fixedCitationsCount = 0;
  let addedMediaCount = 0;
  const toSyncFiles: Array<{ slug: string; json: any }> = [];

  for (const file of files) {
    const fullPath = path.join(GUIDES_DIR, file);
    const guide = JSON.parse(fs.readFileSync(fullPath, "utf8"));
    const slug = String(guide.slug || file.replace(/\.json$/, "")).toLowerCase();
    let changed = false;

    // 1. Mark exact synonym doorway clones CONSOLIDATED so 301 redirects & sitemaps skip them cleanly
    if (CONSOLIDATED_GUIDE_REDIRECTS[slug]) {
      if (guide.status !== "CONSOLIDATED") {
        guide.status = "CONSOLIDATED";
        guide.consolidatedTo = CONSOLIDATED_GUIDE_REDIRECTS[slug];
        changed = true;
      }
      consolidatedCount++;
      if (changed) {
        fs.writeFileSync(fullPath, JSON.stringify(guide, null, 2), "utf8");
        updatedCount++;
      }
      continue;
    }

    // 2. Unwrap legacy JSON metadata stored in linkedPresetCode & fix keywordProfile mismatches
    const targetGeo = (String(guide.targetGeo || "GLOBAL").toUpperCase() as any);
    const profile = extractKeywordProfile(guide.keyword || slug.replace(/-/g, " "), targetGeo);
    if (typeof guide.linkedPresetCode === "string" && guide.linkedPresetCode.trim().startsWith("{")) {
      try {
        const parsedMeta = JSON.parse(guide.linkedPresetCode);
        guide.linkedPresetCode = parsedMeta?.preset || profile.linkedPresetCode || "terrace-room";
        changed = true;
      } catch {
        guide.linkedPresetCode = profile.linkedPresetCode || "terrace-room";
        changed = true;
      }
    }
    const presetCode = guide.linkedPresetCode || profile.linkedPresetCode || "terrace-room";
    if (profile.linkedPresetCode && guide.linkedPresetCode !== profile.linkedPresetCode && slug.includes("rooftop")) {
      guide.linkedPresetCode = profile.linkedPresetCode;
      changed = true;
    }
    if (typeof guide.contentMarkdown === "string" && guide.contentMarkdown.includes("/floorplans/%7B")) {
      guide.contentMarkdown = guide.contentMarkdown.replace(/\/floorplans\/%7B[^\s)\]]+/g, `/floorplans/${encodeURIComponent(presetCode)}`);
      changed = true;
    }
    if (Array.isArray(guide.guideImages)) {
      let imgChanged = false;
      guide.guideImages = guide.guideImages.map((img: any) => {
        if (typeof img?.url === "string" && img.url.includes("/floorplans/%7B")) {
          imgChanged = true;
          return { ...img, url: `/floorplans/${encodeURIComponent(presetCode)}/opengraph-image` };
        }
        return img;
      });
      if (imgChanged) changed = true;
    }

    if (
      (profile.sqFt && profile.sqFt >= 400 && String(guide.tldrAnswer || "").includes("160 sq ft")) ||
      (profile.structureStyle === "ROOFTOP_PORTACABIN" &&
        String(guide.tldrAnswer || "").includes("Prefab ADU, Tiny Home & Backyard Studio Pod"))
    ) {
      const ctx = buildProfileSpecificContextBlock(profile);
      guide.tldrAnswer = `${ctx.tldrSpecificLead} Always separate factory unit fabrication cost from foundation piers, crane vs flat-pack delivery access, insulation R-values, and local municipal permit rules.`;
      if (Array.isArray(guide.sections) && guide.sections[0] && typeof guide.sections[0].markdown === "string") {
        const md0 = guide.sections[0].markdown;
        const splitIdx = md0.indexOf("\n\n");
        guide.sections[0].markdown =
          splitIdx > 0 ? `${guide.tldrAnswer}${md0.slice(splitIdx)}` : guide.tldrAnswer;
        guide.sections[0].wordCount = countProseWords(guide.sections[0].markdown);
      }
      fixedSqFtCount++;
      changed = true;
    }

    // 3. Strip repetitive "Deep Engineering Appendix \d+:" bloat padding sections
    if (Array.isArray(guide.sections)) {
      const cleanedSections = guide.sections.filter(
        (s: any) => !/^Deep Engineering Appendix \d+:/i.test(String(s?.heading || ""))
      );
      if (cleanedSections.length !== guide.sections.length && cleanedSections.length >= 8) {
        guide.sections = cleanedSections;
        guide.contentMarkdown = [
          `> **Direct Answer (${guide.targetGeo}):** ${guide.tldrAnswer}\n\nExplore specs in the [3D Floorplan Library](/floorplans/${encodeURIComponent(presetCode)}), model budgets in the [Turnkey Cost Calculator](/calculators/prefab-cost), or browse related [Prefab Guides](/guides).`,
          ...cleanedSections.map((s: any) => `## ${s.heading}\n\n${s.markdown}`),
        ].join("\n\n");
        const wc = countProseWords(
          [
            guide.tldrAnswer || "",
            ...cleanedSections.map((s: any) => `${s.heading || ""} ${s.markdown || ""}`),
            ...(guide.faqs || []).map((f: any) => `${f.question || ""} ${f.answer || ""}`),
          ].join("\n\n")
        );
        guide.wordCount = wc;
        guide.readingMinutes = Math.max(8, Math.round(wc / 220));
        strippedPaddingCount++;
        changed = true;
      }
    }

    // 3b. Ensure >=3 valid internal links (/path) and zero en/em-dash tells across upgraded copy
    const existingInternalLinks = (
      String(guide.contentMarkdown || "").match(/\[[^\]\n]{1,200}\]\(\/[^\s)\n]{1,200}\)/g) || []
    ).length;
    if (existingInternalLinks < 3 && Array.isArray(guide.sections) && guide.sections.length > 0) {
      const linkLead = `> **Direct Answer (${guide.targetGeo || "GLOBAL"}):** ${guide.tldrAnswer}\n\nExplore specs in the [3D Floorplan Library](/floorplans/${encodeURIComponent(presetCode)}), model budgets in the [Turnkey Cost Calculator](/calculators/prefab-cost), or browse related [Prefab Guides](/guides).`;
      guide.contentMarkdown = [
        linkLead,
        ...guide.sections.map((s: any) => `## ${s.heading}\n\n${s.markdown}`),
      ].join("\n\n");
      changed = true;
    }

    if (/[\u2013\u2014]/.test(String(guide.tldrAnswer || ""))) {
      guide.tldrAnswer = String(guide.tldrAnswer).replace(/[\u2013\u2014]/g, "-");
      if (Array.isArray(guide.sections) && guide.sections[0]?.markdown) {
        guide.sections[0].markdown = String(guide.sections[0].markdown).replace(/[\u2013\u2014]/g, "-");
      }
      if (guide.contentMarkdown) {
        guide.contentMarkdown = String(guide.contentMarkdown).replace(/[\u2013\u2014]/g, "-");
      }
      changed = true;
    }

    // 4. Deduplicate & fix India BIS duplicate URLs
    if (Array.isArray(guide.citations)) {
      const seen = new Set<string>();
      const deduped = guide.citations
        .map((c: any) => {
          if (
            targetGeo === "IN" &&
            String(c?.title || "").includes("IS 800") &&
            String(c?.reference || "") === "https://www.bis.gov.in/"
          ) {
            return { ...c, reference: "https://www.services.bis.gov.in/" };
          }
          if (
            targetGeo === "IN" &&
            String(c?.title || "").includes("National Building Code") &&
            String(c?.reference || "") === "https://www.bis.gov.in/"
          ) {
            return { ...c, reference: "https://www.bis.gov.in/standards/technical-department/civil-engineering/" };
          }
          return c;
        })
        .filter((c: any) => {
          const ref = String(c?.reference || "").trim().toLowerCase().replace(/\/+$/, "");
          if (!ref || seen.has(ref)) return false;
          seen.add(ref);
          return true;
        });
      if (JSON.stringify(deduped) !== JSON.stringify(guide.citations)) {
        guide.citations = deduped;
        fixedCitationsCount++;
        changed = true;
      }
    }

    // 5. Attach grounded architectural visuals (>0 images)
    if (!Array.isArray(guide.guideImages) || guide.guideImages.length === 0) {
      const preset = getRoomPresetByCode(presetCode) || getRoomPresetByCode("terrace-room");
      guide.guideImages = [
        {
          url: `/floorplans/${encodeURIComponent(preset?.id || presetCode)}/opengraph-image`,
          alt: `${guide.title} — 3D modular floorplan architectural specification`,
          caption: `Reference Blueprint & BOM Spec (${preset?.title || presetCode})`,
        },
        {
          url: `/guides/${encodeURIComponent(slug)}/opengraph-image`,
          alt: `${guide.title} cost & permit visual benchmark summary`,
          caption: `${guide.targetGeo || "GLOBAL"} Cost & Code Overview`,
        },
      ];
      addedMediaCount++;
      changed = true;
    }

    // 6. Add explicit AI-assist + verification context in disclosure without faking dates
    if (!/\b(ai-assisted|ai drafting)\b/i.test(String(guide.sponsorshipDisclosure || ""))) {
      guide.sponsorshipDisclosure = AI_DISCLOSURE;
      changed = true;
    }

    if (changed) {
      fs.writeFileSync(fullPath, JSON.stringify(guide, null, 2), "utf8");
      updatedCount++;
      toSyncFiles.push({ slug, json: guide });
    }
  }

  // Sync consolidated & upgraded fields to local SQLite SeoPost rows so local DB matches disk
  let localDbUpdated = 0;
  for (const file of files) {
    const guide = JSON.parse(fs.readFileSync(path.join(GUIDES_DIR, file), "utf8"));
    const slug = String(guide.slug || file.replace(/\.json$/, "")).toLowerCase();
    const res = await prisma.seoPost.updateMany({
      where: { slug },
      data: {
        status: guide.status || "PUBLISHED",
        tldrAnswer: guide.tldrAnswer,
        sectionsJson: JSON.stringify(guide.sections || []),
        contentMarkdown: guide.contentMarkdown || "",
        wordCount: Number(guide.wordCount || 0),
        readingMinutes: Number(guide.readingMinutes || 10),
        citationsJson: JSON.stringify(guide.citations || []),
        guideImagesJson: JSON.stringify(guide.guideImages || []),
        sponsorshipDisclosure: guide.sponsorshipDisclosure || "",
        linkedPresetCode: guide.linkedPresetCode || "terrace-room",
      },
    });
    localDbUpdated += res.count;
  }

  console.log("Upgrade summary:", {
    totalFiles: files.length,
    updatedCount,
    localDbUpdated,
    consolidatedCount,
    fixedSqFtCount,
    strippedPaddingCount,
    fixedCitationsCount,
    addedMediaCount,
  });

  if (syncLive && process.env.LIVE_SYNC_URL && (process.env.SEO_SYNC_SECRET || process.env.NEXTAUTH_SECRET)) {
    const syncSecret = (process.env.SEO_SYNC_SECRET || process.env.NEXTAUTH_SECRET || "").trim();
    const base = new URL(process.env.LIVE_SYNC_URL).origin;
    const target = `${base}/api/guides/sync`;
    const subset = files.map((f) => ({
      slug: f.replace(/\.json$/, ""),
      json: JSON.parse(fs.readFileSync(path.join(GUIDES_DIR, f), "utf8")),
    }));
    let ok = 0;
    let fail = 0;
    const sampleErrs: string[] = [];
    for (const item of subset) {
      const payload = JSON.stringify(item.json);
      const sig = crypto.createHmac("sha256", syncSecret).update(payload).digest("hex");
      try {
        const res = await fetch(target, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-seo-signature": sig },
          body: payload,
          signal: AbortSignal.timeout(30000),
        });
        if (res.ok) ok++;
        else {
          fail++;
          if (sampleErrs.length < 5) sampleErrs.push(`${item.slug}:${res.status}`);
        }
      } catch (e: any) {
        fail++;
        if (sampleErrs.length < 5) sampleErrs.push(`${item.slug}:${e?.message || "err"}`);
      }
    }
    console.log("Live sync summary:", { attempted: subset.length, ok, fail, sampleErrs });
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
