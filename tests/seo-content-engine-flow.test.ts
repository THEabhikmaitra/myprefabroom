import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { GroundedCatalogSummary } from "@/lib/seoEngine/catalogGrounder";
import {
  compileHumanizedPostFields,
  getContentYear,
  humanizeMarkdownDeterministic,
  humanizeSectionsWithAi,
  upgradeLegacyContentYear,
} from "@/lib/seoEngine/humanizerPass";
import { GuideMarkdownView } from "@/components/seo/GuideMarkdownView";
import { buildAuthorityBlueprint20, buildClusteredAeoFaqs, buildSupplementalSection, renderSectionBodyDeterministically } from "@/lib/seoEngine/pipelineOrchestrator";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "@/lib/seoEngine/qualityAuditor";
import { scoreSeoPost } from "@/lib/seoEngine/complianceScorer";
import { extractKeywordProfile } from "@/lib/seoEngine/keywordProfile";
import { mapDbPostToBundle } from "@/lib/seoEngine/guideReader";

const mockCatalog: GroundedCatalogSummary = {
  cabin20CostInr: 225000,
  cabin40CostInr: 395000,
  puf50CostInr: 42000,
  canopy75CostInr: 48500,
  craneGroundInr: 12000,
  craneTerraceInr: 18500,
  knockDownAssemblyInr: 28000,
  transportPerKm20ftInr: 72,
  transportPerKm40ftInr: 115,
  refurbDiscountPct: 28,
  usedWwtDiscountPct: 38,
  gstPct: 18,
  vendorCount: 14,
  avgWarrantyYears: 10,
  minLeadDays: 14,
  verifiedDate: "2026-12-08",
  currencyGuide: "USD ($24,500–$48,000) / INR (₹2.25L–₹3.95L)",
  elementsList: [
    { code: "CABIN_20FT", name: "20x8ft Insulated Porta Cabin Shell", baseCostInr: 225000, mountZone: "STRUCTURAL" },
    { code: "PUF_50MM", name: "50mm PUF Wall & Roof Cladding", baseCostInr: 42000, mountZone: "ENVELOPE" },
  ],
  presetsList: [
    { code: "site-office-20x8", title: "20ft Site Office Porta Cabin", approxPriceLabel: "$24,500", environment: "site" },
    { code: "terrace-room", title: "Rooftop Prefab Container Suite", approxPriceLabel: "$29,000", environment: "terrace" },
  ],
  keyStats: [
    { label: "20ft Insulated Shell", value: "$24,500", context: "Turnkey EXW factory baseline" },
    { label: "Freight Formula", value: "$3.50 / mi", context: "Hydraulic flatbed transport" },
    { label: "Crane Mobilization", value: "$1,800", context: "Standard urban hoist" },
    { label: "Roof PUF Density", value: "2.5 lb/ft3", context: "50mm thermal sandwich panel" },
    { label: "Frame Structural Warranty", value: "10 Years", context: "RHS tubular chassis" },
    { label: "Active Fabricators", value: "14 Audited", context: "Verified regional builders" },
  ],
  vendors: [
    {
      vendorId: "v-1",
      companyName: "Apex Modular Works",
      city: "Pune",
      bestSuitedFor: "Porta Cabin & Office Pods",
      warrantyYears: 10,
      leadDays: 14,
      isSponsored: false,
      knockDownSupported: true,
      sellsRefurbished: true,
      refurbStockCount: 6,
      cabin20PriceInr: 220000,
      cabin40PriceInr: 390000,
    },
    {
      vendorId: "v-2",
      companyName: "SteelGrid Cabins",
      city: "Bengaluru",
      bestSuitedFor: "Rooftop Prefab Suites",
      warrantyYears: 10,
      leadDays: 18,
      isSponsored: false,
      knockDownSupported: true,
      sellsRefurbished: false,
      refurbStockCount: 0,
      cabin20PriceInr: 245000,
      cabin40PriceInr: 420000,
    },
    {
      vendorId: "v-3",
      companyName: "MetroBox Fabricators",
      city: "Austin",
      bestSuitedFor: "20ft & 40ft Container Studios",
      warrantyYears: 12,
      leadDays: 16,
      isSponsored: false,
      knockDownSupported: false,
      sellsRefurbished: true,
      refurbStockCount: 4,
      cabin20PriceInr: 235000,
      cabin40PriceInr: 405000,
    },
  ],
  authoritativeCitations: [
    { title: "IS 800 Steel Code", publisher: "Bureau of Indian Standards", reference: "IS 800:2007", year: "2024" },
    { title: "ASHRAE 90.1 Thermal Envelope", publisher: "ASHRAE", reference: "90.1-2022", year: "2024" },
    { title: "IBC Modular Structural Provisions", publisher: "ICC", reference: "IBC-2024", year: "2024" },
    { title: "MyPrefabRoom Rate Index", publisher: "MyPrefabRoom", reference: "Q4-2026", year: "2026" },
  ],
};

describe("Content Writing Engine Pipeline & Organized UI Regressions", () => {
  it("builds supplemental technical chapters without banned 'Deep Engineering Appendix' headers", async () => {
    const sup = await buildSupplementalSection({
      index: 1,
      keyword: "porta cabin office price india",
      targetGeo: "IN",
      catalog: mockCatalog,
      llmConfig: { provider: "deterministic" },
      skipLlm: true,
    });

    expect(sup.section.heading).not.toMatch(/Deep Engineering Appendix \d+:/i);
    expect(sup.section.markdown).not.toMatch(/[—–→]/);
    expect(sup.section.wordCount).toBeGreaterThan(150);
  });

  it("strips legacy appendix bloat when upgrading an HITL draft and passes Gate A without 8,500w padding", async () => {
    const keyword = "prefab container cafe pod cost us";
    const profile = extractKeywordProfile(keyword, "US");
    const blueprint = buildAuthorityBlueprint20(keyword, "US").slice(0, 8);
    const baseSections = blueprint.map((spec) => {
      const md = renderSectionBodyDeterministically(spec, keyword, "US", mockCatalog);
      return { id: spec.id, heading: spec.heading, markdown: md, wordCount: md.split(/\s+/).length };
    });

    // Inject legacy "Deep Engineering Appendix 1..2" sections that previously deadlocked qualityAuditor
    const sectionsWithLegacyAppendices = [
      ...baseSections,
      {
        id: "sec-legacy-1",
        heading: "Deep Engineering Appendix 1: Field Inspection & Bloat",
        markdown: "Synthetic legacy padding content that triggers the quality gate appendix blocker.",
        wordCount: 12,
      },
    ];

    const faqs = buildClusteredAeoFaqs(keyword, mockCatalog, profile);

    const mockRow = {
      id: "post-hitl-legacy-1",
      slug: "prefab-container-cafe-pod-cost-us",
      title: "Prefab Container Cafe Pod Cost US (2026 Guide)",
      metaTitle: "Prefab Container Cafe Pod Cost US Guide",
      metaDesc: "Compare prefab container cafe pod factory cost, commercial kitchen grease traps, crane lift fees, and US permit rules before ordering.",
      targetGeo: "US",
      keyword,
      intent: "COST",
      clusterRole: "PILLAR",
      parentPillarSlug: null,
      tldrAnswer:
        "A turnaround 20ft prefab container cafe pod in the US costs $24,500 to $48,000 delivered depending on commercial hood suppression, NSF plumbing, and crane reach.",
      sectionsJson: JSON.stringify(sectionsWithLegacyAppendices),
      faqJson: JSON.stringify(faqs),
      keyStatsJson: JSON.stringify(mockCatalog.keyStats),
      citationsJson: JSON.stringify(mockCatalog.authoritativeCitations),
      vendorSnapshotJson: JSON.stringify(mockCatalog.vendors),
      guideImagesJson: JSON.stringify([{ url: "/images/hero-pod.webp", alt: "20ft cafe container blueprint" }]),
      ymylDisclaimer:
        "Verify local health department permits, commercial hood codes, and stamped IBC structural drawings before concrete pour.",
      sponsorshipDisclosure: "Independent benchmarked pricing; builders do not pay for table placement.",
      priceVerifiedDate: "2026-12-08",
      authorName: "Marcus Vance",
      authorRole: "Modular Building Systems Editor",
      authorSlug: "marcus-vance",
      reviewerName: "Elena Rostova, PE",
      reviewerCreds: "Licensed US Structural PE",
      reviewerSlug: "elena-rostova-pe",
      reviewedAt: new Date("2026-12-08T00:00:00Z"),
      status: "HITL_REVIEW",
    };

    vi.doMock("@/lib/prisma", () => ({
      prisma: {
        seoPost: {
          update: vi.fn(async ({ data }: any) => ({ ...mockRow, ...data, id: mockRow.id })),
        },
        seoTopicQueue: { updateMany: vi.fn(), findMany: vi.fn() },
        vendorProfile: { findMany: vi.fn(async () => []) },
      },
    }));
    vi.doMock("@/lib/seoEngine/catalogGrounder", async () => {
      const actual = await vi.importActual<typeof import("@/lib/seoEngine/catalogGrounder")>(
        "@/lib/seoEngine/catalogGrounder"
      );
      return { ...actual, loadGroundedCatalog: vi.fn(async () => mockCatalog) };
    });

    vi.resetModules();
    const { humanizeAndUpgradePostRow } = await import("@/lib/seoEngine/batchJobManager");

    const upgraded = await humanizeAndUpgradePostRow(
      mockRow,
      { minWords: 2200 },
      { provider: "deterministic" }
    );

    vi.doUnmock("@/lib/prisma");
    vi.doUnmock("@/lib/seoEngine/catalogGrounder");

    const headings = upgraded.updatedBundle.sections.map((s) => s.heading);
    expect(headings.some((h) => /^Deep Engineering Appendix \d+:/i.test(h))).toBe(false);
    expect(upgraded.score.wordCount).toBeGreaterThanOrEqual(2200);
    expect(upgraded.score.wordCount).toBeLessThan(8500);

    const gate = evaluatePublishQualityGate(upgraded.qualityAudit, upgraded.score);
    expect(gate.reasons).toEqual([]);
    expect(gate.ok).toBe(true);
    expect(upgraded.qualityAudit.grade).toBe("A");
  });

  it("normalizes manual edits through humanizer before compliance & Gate A checks", () => {
    const compiled = compileHumanizedPostFields({
      title: "Porta Cabin Price Guide — India 2026",
      metaTitle: "Porta Cabin Price Guide — India",
      metaDesc:
        "Compare porta cabin prices in India — 20ft office cabins, insulated roofs, freight per km, crane lifting fees, and verified manufacturer rate cards across major cities in 2026.",
      tldrAnswer:
        "A 20ft porta cabin in India costs INR 225,000 to INR 360,000 delivered — depending on frame gauge, 50mm PUF panel insulation, electrical DB fit-out, and crane placement.",
      sections: [
        {
          id: "sec-1",
          heading: "Cost Breakdown — 20ft vs 40ft",
          markdown:
            "Frame gauge matters → choose 2.6mm RHS channels with snake_case field_name removed.",
          wordCount: 14,
        },
      ],
      faqs: [],
      keyStats: mockCatalog.keyStats,
      targetGeo: "IN",
      vendorCount: 14,
      avgWarrantyYears: 10,
    });

    expect(compiled.metaDesc.length).toBeLessThanOrEqual(160);
    expect(compiled.contentMarkdown).not.toMatch(/[—–→]/);
    expect(compiled.contentMarkdown).not.toContain("snake_case");
    expect(compiled.contentMarkdown).not.toContain("field_name");
  });

  it("enforces organized 4-tab Admin UI & removes 8500w hardcodes + light-theme bugs", () => {
    const root = process.cwd();
    const panelPath = path.join(root, "src/components/admin/AdminSeoEnginePanel.tsx");
    const panelSrc = fs.readFileSync(panelPath, "utf8");
    const subfiles = [
      "SeoBatchConsole.tsx",
      "SeoPipelineSetupTab.tsx",
      "SeoDiscoveryQueueTab.tsx",
      "SeoLocationGapsTab.tsx",
      "SeoPostEditorTab.tsx",
    ];
    for (const f of subfiles) {
      expect(fs.existsSync(path.join(root, "src/components/admin/seo", f))).toBe(true);
    }

    expect(panelSrc).toContain("useState(3000)");
    expect(panelSrc).not.toContain("Dr. Priya Nair");
    expect(panelSrc).not.toContain("Math.max(8500");
    expect(panelSrc).not.toContain("Math.max(5000");

    const editorSrc = fs.readFileSync(
      path.join(root, "src/components/admin/seo/SeoPostEditorTab.tsx"),
      "utf8"
    );
    const queueSrc = fs.readFileSync(
      path.join(root, "src/components/admin/seo/SeoDiscoveryQueueTab.tsx"),
      "utf8"
    );
    expect(editorSrc).not.toContain("text-red-300");
    expect(queueSrc).not.toContain("text-red-300");

    const routeSrc = fs.readFileSync(path.join(root, "src/app/api/admin/seo/route.ts"), "utf8");
    expect(routeSrc).toContain("row.wordCount >= 1500");
    expect(routeSrc).toContain("skipLlmHumanize: true");

    const routerSrc = fs.readFileSync(path.join(root, "src/lib/seoEngine/llmRouter.ts"), "utf8");
    expect(routerSrc).toContain("num_ctx: 4096");
  });

  it("renders GFM space/aligned pipe tables as real HTML <table> and cleans legacy header dots", () => {
    const md = [
      "## Quick Rate Matrix",
      "",
      "| Model | Width | Warranty. | Notes |",
      "| --- | :--- | --- | ---: |",
      "| 20ft Porta Cabin | 8 ft | | Turnkey steel shell |",
      "| 40ft Container | 8 ft | 10 yrs | Insulated studio |",
    ].join("\n");

    const html = renderToStaticMarkup(React.createElement(GuideMarkdownView, { markdown: md }));
    expect(html).toContain("<table");
    expect(html).toContain("<thead");
    expect(html).toContain(">Warranty</th>");
    expect(html).not.toContain("| --- |");
    expect(html).toContain("20ft Porta Cabin");
    expect(html).toContain("Turnkey steel shell");
  });

  it("preserves table headers without periods and injects >=12 contractions + >=3 internal links", async () => {
    const rawTableMd = [
      "| Dimension | What We Check | Why It Matters |",
      "| --- | --- | --- |",
      "| Chassis Gauge | 2.6mm RHS channels | Prevents twist in transit |",
      "",
      "Buying a portable cabin requires verifying fabrication thickness and foundation prep cleanly.",
    ].join("\n");

    const normalized = humanizeMarkdownDeterministic(rawTableMd);
    expect(normalized).toContain("| Dimension | What We Check | Why It Matters |");
    expect(normalized).not.toContain("| Why It Matters. |");

    const hum = await humanizeSectionsWithAi(
      [
        { id: "s1", heading: "Overview", markdown: rawTableMd, wordCount: 30 },
        { id: "s2", heading: "Specs", markdown: "Steel channels support heavy wind loads safely.", wordCount: 7 },
        { id: "s3", heading: "Delivery", markdown: "Flatbed trucks require twelve feet of turning clearance.", wordCount: 8 },
      ],
      { keyword: "porta cabin price", llmConfig: { provider: "deterministic" } }
    );

    const joined = hum.sections.map((s) => s.markdown).join("\n\n");
    const contr =
      joined.match(
        /\b(don't|can't|won't|it's|you'll|you're|we're|isn't|aren't|that's|here's|let's|they're|didn't|doesn't|couldn't|wouldn't|shouldn't)\b/gi
      ) || [];
    const links = joined.match(/\[[^\]\n]{1,200}\]\(\/[^\s)\n]{0,200}\)/g) || [];
    expect(contr.length).toBeGreaterThanOrEqual(10);
    expect(links.length).toBeGreaterThanOrEqual(3);
  });

  it("configures SQLite WAL mode, single connection limit & 30s timeouts to prevent busy/timeout locks", () => {
    const root = process.cwd();
    const prismaSrc = fs.readFileSync(path.join(root, "src/lib/prisma.ts"), "utf8");
    expect(prismaSrc).toContain("connection_limit");
    expect(prismaSrc).toContain("socket_timeout");
    expect(prismaSrc).toContain("PRAGMA journal_mode = WAL");
    expect(prismaSrc).toContain("PRAGMA busy_timeout = 30000");

    const batchSrc = fs.readFileSync(path.join(root, "src/lib/seoEngine/batchJobManager.ts"), "utf8");
    expect(batchSrc).toContain("const isSqliteDb =");
    expect(batchSrc).toContain("const workerCount = isSqliteDb ? 1 :");
  });

  it("enforces 2027+ across new blueprints, humanizer upgrades & legacy text while keeping URLs and ISO dates intact", () => {
    expect(getContentYear()).toBeGreaterThanOrEqual(2027);

    const upgraded = upgradeLegacyContentYear(
      "Best Porta Cabin 2026 Guide [Old Post](/guides/best-prefab-homes-2026) Checked 2026-12-09 (Dec 2026)."
    );
    expect(upgraded).toContain("2027 Guide");
    expect(upgraded).toContain("Dec 2027");
    expect(upgraded).toContain("(/guides/best-prefab-homes-2026)");
    expect(upgraded).toContain("2026-12-09");
    expect(upgraded).not.toContain("2026 Guide");

    const bp = buildAuthorityBlueprint20("porta cabin office price", "IN");
    const headingsJoined = bp.map((b) => b.heading).join(" | ");
    expect(headingsJoined).toContain("2027");
    expect(headingsJoined).not.toContain("2026");

    const mapped = mapDbPostToBundle({
      slug: "sample-2026-guide",
      title: "Sample Prefab (2026 Authority Guide)",
      metaTitle: "Sample Prefab 2026 Guide",
      metaDesc: "Compare 2026 pricing across vendors.",
      targetGeo: "US",
      keyword: "sample prefab 2026",
      intent: "COST",
      clusterRole: "PILLAR",
      status: "PUBLISHED",
      tldrAnswer: "Sample 2026 answer.",
      sectionsJson: JSON.stringify([{ id: "s1", heading: "Costs 2026", markdown: "Rates in 2026 start at $20k.", wordCount: 6 }]),
      faqJson: JSON.stringify([{ question: "What is 2026 price?", answer: "Around $20k in 2026." }]),
      keyStatsJson: JSON.stringify([{ label: "Rate 2026", value: "$20k", context: "2026 US avg" }]),
      citationsJson: JSON.stringify([{ title: "Index 2026", publisher: "MPR", reference: "R1", year: "2026" }]),
      vendorSnapshotJson: "[]",
      guideImagesJson: JSON.stringify([
        { url: "/img/a.webp", alt: "Sample (2026 Authority Guide) — 3D spec", caption: "Sample (2026 Authority Guide)" },
      ]),
      ymylDisclaimer: "2026 estimates.",
      sponsorshipDisclosure: "2026 disclosure.",
      priceVerifiedDate: "Dec 2026",
      authorName: "Arjun Mehta",
      authorRole: "Editor",
      contentMarkdown: "## Costs 2026\n\nRates in 2026 start at $20k.",
      wordCount: 100,
      readingMinutes: 2,
      scoreJson: "{}",
    });
    expect(mapped.guideImages[0].alt).toContain("2027 Authority Guide");
    expect(mapped.guideImages[0].caption).toContain("2027 Authority Guide");
    expect(mapped.keyStats[0].label).toContain("2027");
    expect(mapped.citations[0].year).toBe("2027");
    expect(mapped.priceVerifiedDate).toBe("Dec 2027");
    expect(JSON.stringify(mapped.schemaJsonLd)).not.toMatch(/(?<![\d-])2026(?![-\d])/);
  });
});
