import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config.mjs";
import {
  CONSOLIDATED_GUIDE_REDIRECTS,
  isConsolidatedGuideSlug,
  resolveConsolidatedGuideTarget,
} from "@/lib/seoEngine/guideConsolidation";
import { extractKeywordProfile } from "@/lib/seoEngine/keywordProfile";
import { isValidPrefabTopicKeyword } from "@/lib/seoEngine/googleTopicDiscovery";
import { PREFAB_NICHE_TOPICS } from "@/lib/seoEngine/prefabNicheTopics";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "@/lib/seoEngine/qualityAuditor";
import { scoreSeoPost } from "@/lib/seoEngine/complianceScorer";
import { buildSchemaJsonLd } from "@/lib/seoEngine/guideReader";
import { AUTHOR_PROFILES, getAuthorUrl } from "@/lib/seoEngine/authorsCatalog";
import {
  IPTC_TRAINED_ALGORITHMIC_MEDIA_URI,
  embedIptcTrainedAlgorithmicMedia,
  inspectImageAiOriginMetadata,
} from "@/lib/uploadImage";

describe("Google AI Search Guidance Compliance (Controls, Attribution, Consolidation, IPTC)", () => {
  it("extracts exact sq ft from sf/+/- variants and routes rooftop portacabin properly", () => {
    const sf1000 = extractKeywordProfile("1000 sf prefab homes", "US");
    expect(sf1000.sqFt).toBe(1000);

    const plus3000 = extractKeywordProfile("prefab homes 3000+sq. ft", "US");
    expect(plus3000.sqFt).toBe(3000);

    const rooftop = extractKeywordProfile("rooftop terrace portacabin load heatproofing price", "IN");
    expect(rooftop.structureStyle).toBe("ROOFTOP_PORTACABIN");
    expect(rooftop.linkedPresetCode).toBe("terrace-room");
  });

  it("supports porta, portacabin, jackleg, demountable & pre-existing prefab keywords while blocking junk", () => {
    const validKeywords = [
      "porta cabin price list 2026",
      "prefab portacabin office 20ft price",
      "portable site office cabin india",
      "jackleg portable cabin uk cost",
      "demountable portable cabin australia",
      "knock down flat pack porta cabin",
      "prefab barndominium floor plan",
    ];
    for (const kw of validKeywords) {
      expect(isValidPrefabTopicKeyword(kw)).toBe(true);
    }
    expect(isValidPrefabTopicKeyword("porta potty rental festival")).toBe(false);
    expect(isValidPrefabTopicKeyword("porta doors oak interior")).toBe(false);

    const portaOffice = extractKeywordProfile("portable site office cabin 20ft price", "IN");
    expect(portaOffice.structureStyle).toBe("ROOFTOP_PORTACABIN");
    expect(portaOffice.linkedPresetCode).toBe("site-office-20x8");

    const guardBooth = extractKeywordProfile("security guard portacabin booth price", "IN");
    expect(guardBooth.linkedPresetCode).toBe("security-guard-booth");

    const washroomBlock = extractKeywordProfile("porta washroom ablution cabin price", "GLOBAL");
    expect(washroomBlock.linkedPresetCode).toBe("portable-washroom-block");

    for (const niche of PREFAB_NICHE_TOPICS) {
      expect(isValidPrefabTopicKeyword(niche.keyword)).toBe(true);
    }
  });

  it("wires 301 redirects in next.config.mjs for all consolidated synonym doorway slugs", async () => {
    const redirects = await nextConfig.redirects!();
    const redirectMap = new Map(redirects.map((r) => [r.source, r]));

    for (const [fromSlug, toSlug] of Object.entries(CONSOLIDATED_GUIDE_REDIRECTS)) {
      expect(isConsolidatedGuideSlug(fromSlug)).toBe(true);
      expect(resolveConsolidatedGuideTarget(fromSlug)).toBe(toSlug);
      const rule = redirectMap.get(`/guides/${fromSlug}`);
      expect(rule).toBeDefined();
      expect(rule?.destination).toBe(`/guides/${toSlug}`);
      expect(rule?.permanent).toBe(true);
    }
  });

  it("blocks deterministic appendix bloat & missing HITL sign-off without requiring 8,500w padding", () => {
    const paddedMd = `## Intro\n\nOverview text.\n\n## Deep Engineering Appendix 1: Field Inspection\n\nPadding.\n\n## Verdict\n\nSummary verdict.`;
    const paddedAudit = auditSeoPostQuality({
      title: "Modular Cabin Guide",
      metaTitle: "Modular Cabin Guide",
      metaDesc: "Detailed architectural, structural, freight, and turnkey modular cabin guide with real rate cards.",
      targetGeo: "US",
      keyword: "modular cabin",
      tldrAnswer: "Modular cabins cost between $18,500 and $42,000 delivered depending on R-value insulation, crane reach, and local permit rules.",
      contentMarkdown: paddedMd,
      sections: [
        { id: "s1", heading: "Intro", markdown: "Overview [Studio](/)", wordCount: 5 },
        { id: "s2", heading: "Deep Engineering Appendix 1: Field Inspection", markdown: "Padding", wordCount: 5 },
        { id: "s3", heading: "Verdict", markdown: "Verdict", wordCount: 5 },
      ],
      faqs: [],
      keyStats: [],
      citations: [
        { title: "ICC", publisher: "ICC", reference: "https://codes.iccsafe.org/", year: "2024" },
        { title: "ICC Duplicate", publisher: "ICC", reference: "https://codes.iccsafe.org/", year: "2024" },
      ],
      vendors: [],
      ymylDisclaimer: "Structural engineering, slab design, and permit compliance require local licensed review before installation.",
      sponsorshipDisclosure: "AI-assisted draft grounded on verified manufacturer rate cards and public codes.",
      priceVerifiedDate: "2026-12-05",
      authorName: "Arjun Mehta",
      reviewerName: null,
      reviewerCreds: null,
      reviewedAt: null,
    });

    const appCheck = paddedAudit.checks.find((c) => c.check === "Zero deterministic padding appendices");
    expect(appCheck?.status).toBe("FAIL");

    const score = scoreSeoPost({
      title: "Modular Cabin Guide",
      slug: "modular-cabin",
      metaTitle: "Modular Cabin Guide",
      metaDesc: "Detailed architectural guide.",
      keyword: "modular cabin",
      tldrAnswer: "Modular cabins cost between $18,500 and $42,000 delivered depending on R-value insulation.",
      contentMarkdown: paddedMd,
      faqs: [],
      keyStats: [],
      citations: [{ title: "ICC", publisher: "ICC", reference: "https://codes.iccsafe.org/", year: "2024" }],
      ymylDisclaimer: "Structural engineering, slab design, and permit compliance require local licensed review.",
      sponsorshipDisclosure: "AI-assisted draft grounded on verified manufacturer rate cards.",
      authorName: "Arjun Mehta",
      reviewerName: null,
    });
    const gate = evaluatePublishQualityGate(paddedAudit, score);
    expect(gate.ok).toBe(false);
    expect(gate.reasons.some((r) => r.includes("HITL Reviewer"))).toBe(true);
  });

  it("freezes editorial dates without dynamic new Date() and maps author URLs to /authors/*", () => {
    const schema = buildSchemaJsonLd({
      slug: "sample-guide",
      title: "Sample Guide",
      metaDesc: "Sample desc",
      keyword: "prefab cabin",
      authorName: "Arjun Mehta",
      authorRole: "Specialist",
      reviewerName: null,
      reviewerCreds: null,
      reviewedAt: null,
      faqs: [],
      wordCount: 2200,
      updatedAt: "2026-12-02T10:00:00Z",
    });
    const article = (schema["@graph"] as any[]).find((n) => Array.isArray(n["@type"]));
    expect(article.dateModified).toBe("2026-12-02T10:00:00Z");
    expect(article.author.url).toBe(getAuthorUrl("Arjun Mehta", "https://myprefabroom.com"));
    expect(AUTHOR_PROFILES.length).toBeGreaterThanOrEqual(3);

    const aboutCode = fs.readFileSync(path.join(process.cwd(), "src/app/about/page.tsx"), "utf8");
    expect(aboutCode).not.toContain("DATE_MODIFIED = new Date()");
    expect(aboutCode).toContain("TrainedAlgorithmicMedia");
  });

  it("embeds and detects IPTC TrainedAlgorithmicMedia XMP metadata in PNG, JPEG, and SVG", () => {
    const minimalSvg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>', "utf8");
    expect(inspectImageAiOriginMetadata(minimalSvg).detected).toBe(false);
    const taggedSvg = embedIptcTrainedAlgorithmicMedia(minimalSvg, "svg");
    const svgCheck = inspectImageAiOriginMetadata(taggedSvg);
    expect(svgCheck.detected).toBe(true);
    expect(svgCheck.digitalSourceType).toBe(IPTC_TRAINED_ALGORITHMIC_MEDIA_URI);

    // Minimal valid 1x1-like PNG buffer with IHDR + IEND
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(25);
    ihdr.writeUInt32BE(13, 0);
    ihdr.write("IHDR", 4, "ascii");
    const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
    const rawPng = Buffer.concat([pngSig, ihdr, iend]);
    const taggedPng = embedIptcTrainedAlgorithmicMedia(rawPng, "png");
    expect(inspectImageAiOriginMetadata(taggedPng).detected).toBe(true);

    // Minimal JPEG SOI + EOI
    const rawJpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const taggedJpg = embedIptcTrainedAlgorithmicMedia(rawJpg, "jpg");
    expect(inspectImageAiOriginMetadata(taggedJpg).detected).toBe(true);
  });

  it("renders separate Google-Extended and GoogleOther rules in robots.txt and data-nosnippet in guides", async () => {
    vi.resetModules();
    vi.doMock("@/lib/seoEngine/siteConfigReader", () => ({
      getPublicSiteSeoConfig: vi.fn().mockResolvedValue({
        siteUrl: "https://myprefabroom.com",
        googleExtendedPolicy: "disallow",
        googleOtherPolicy: "disallow",
      }),
    }));
    const { GET } = await import("@/app/robots.txt/route");
    const res = await GET();
    const txt = await res.text();
    expect(txt).toContain("User-agent: Google-Extended\nDisallow: /");
    expect(txt).toContain("User-agent: GoogleOther\nDisallow: /");

    const guidePageCode = fs.readFileSync(path.join(process.cwd(), "src/app/guides/[slug]/page.tsx"), "utf8");
    expect(guidePageCode).toContain("data-nosnippet");
    expect(guidePageCode).not.toContain("getSeededPostMetrics");
    expect(guidePageCode).toContain("PresetSchematicThumb");
  });
});
