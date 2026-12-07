import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  analyzeGscRowsForSinglePost,
  classifyGscQueryRegex,
  GSC_INTENT_FILTERS,
  GSC_LENGTH_FILTERS,
} from "@/lib/seoEngine/gscQueryIntelligence";

const mockFindUniquePost = vi.fn();
const mockUpdatePost = vi.fn();
const mockFindSiteConfig = vi.fn();
const mockGenerateWithBestLlm = vi.fn();
const mockLoadGroundedCatalog = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    seoPost: {
      findUnique: (...args: any[]) => mockFindUniquePost(...args),
      update: (...args: any[]) => mockUpdatePost(...args),
    },
    siteSeoConfig: {
      findUnique: (...args: any[]) => mockFindSiteConfig(...args),
    },
  },
}));

vi.mock("@/lib/seoEngine/llmRouter", () => ({
  generateWithBestLlm: (...args: any[]) => mockGenerateWithBestLlm(...args),
}));

vi.mock("@/lib/seoEngine/catalogGrounder", () => ({
  loadGroundedCatalog: (...args: any[]) => mockLoadGroundedCatalog(...args),
}));

vi.mock("@/lib/seoEngine/batchJobManager", () => ({
  syncPublishedGuideFileAndCache: vi.fn(),
}));

import { applyGscIntentAiOptimization } from "@/lib/seoEngine/gscPostOptimizer";

describe("GSC Intent, AEO, GEO & Query Length Content Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("matches all 6 Search Intent regex filters and all 7 Word Count/Length regex filters", () => {
    expect(GSC_INTENT_FILTERS).toHaveLength(6);
    expect(GSC_LENGTH_FILTERS).toHaveLength(7);

    const q1 = classifyGscQueryRegex("how much does a 20ft portacabin office cost near me?");
    expect(q1.intents).toEqual(
      expect.arrayContaining([
        "QUESTION_STARTS",
        "QUESTION_ANYWHERE",
        "TRANSACTIONAL_BUYING",
        "LOCAL_INTENT",
      ])
    );
    expect(q1.lengthFilters).toEqual(
      expect.arrayContaining(["WORDS_3_PLUS", "WORDS_5_PLUS", "WORDS_8_PLUS", "WORDS_10_PLUS", "CHARS_50_PLUS"])
    );

    const qHowTo = classifyGscQueryRegex("step by step prefab site office installation checklist");
    expect(qHowTo.intents).toContain("HOWTO_TUTORIAL");
    expect(qHowTo.lengthFilters).toContain("WORDS_8_PLUS");
    expect(qHowTo.lengthFilters).toContain("CHARS_50_PLUS");

    const qComp = classifyGscQueryRegex("portacabin vs modular steel cabin pricing");
    expect(qComp.intents).toContain("COMMERCIAL_COMPARISON");
    expect(qComp.lengthFilters).toContain("WORDS_5_PLUS");

    const q1Word = classifyGscQueryRegex("portacabin");
    expect(q1Word.lengthFilters).toContain("EXACT_1_WORD");
    expect(q1Word.lengthFilters).not.toContain("EXACT_2_WORDS");

    const q2Word = classifyGscQueryRegex("rancher 7");
    expect(q2Word.lengthFilters).toContain("EXACT_2_WORDS");
  });

  it("analyzes live GSC rows for a single blog into AEO gaps, GEO gaps, striking distance & spinoffs", () => {
    const analysis = analyzeGscRowsForSinglePost({
      postSlug: "prefab-homes-kansas-city",
      postKeyword: "prefab homes kansas city",
      postTitle: "Prefab Homes in Kansas City: 2026 Turnkey Costs & Permits",
      postTargetGeo: "US",
      compiledContentText:
        "Modular homes in Kansas City Missouri follow state PSC seals. Compare flatbed delivery and concrete piers.",
      faqs: [
        {
          cluster: "E. Permits",
          question: "Do prefab homes in Kansas City need municipal permits?",
          answer: "Yes, municipal foundation permits and Missouri PSC insignia apply.",
        },
      ],
      rows: [
        {
          query: "prefab homes kansas city",
          page: "https://myprefabroom.com/guides/prefab-homes-kansas-city",
          clicks: 1,
          impressions: 19,
          ctr: 5.3,
          position: 16,
        },
        {
          query: "how to finance a modular cabin in kansas city missouri",
          page: "https://myprefabroom.com/",
          clicks: 0,
          impressions: 3,
          ctr: 0,
          position: 14,
        },
        {
          query: "50mm wall thickness modular prefab quarters price near me",
          page: "https://myprefabroom.com/guides/affordable-prefab-homes",
          clicks: 0,
          impressions: 2,
          ctr: 0,
          position: 24.5,
        },
      ],
    });

    expect(analysis.intentCounts.QUESTION_STARTS).toBeGreaterThanOrEqual(1);
    expect(analysis.intentCounts.LOCAL_INTENT).toBeGreaterThanOrEqual(1);
    expect(analysis.lengthCounts.WORDS_8_PLUS).toBeGreaterThanOrEqual(2);
    expect(analysis.lengthCounts.CHARS_50_PLUS).toBeGreaterThanOrEqual(2);

    const kansas = analysis.items.find((i) => i.query === "prefab homes kansas city");
    expect(kansas?.matchedOnTargetUrl).toBe(true);
    expect(["LOW_CTR_META", "STRIKING_DISTANCE"]).toContain(kansas?.opportunityType);

    const aeoGap = analysis.items.find((i) =>
      i.query.includes("how to finance a modular cabin in kansas city")
    );
    expect(aeoGap?.isAeoCandidate).toBe(true);
    expect(aeoGap?.coveredInPost).toBe(false);
    expect(aeoGap?.opportunityType).toBe("AEO_ANSWER_GAP");
  });

  it("applies single-blog GSC+AI optimization, deduplicates AEO FAQs, appends section, and saves post", async () => {
    const longProse = Array.from({ length: 18 }, (_, i) =>
      `Modular steel portacabin engineering section sentence ${i} checks load paths, PUF insulation, and site cranes across regional codes.`
    ).join(" ");

    mockLoadGroundedCatalog.mockResolvedValue({
      verifiedDate: "2026-12-07",
      vendorCount: 12,
      avgWarrantyYears: 5,
      cabin20CostInr: 225000,
      canopy75CostInr: 45000,
      vendors: [{ name: "Demo Maker", city: "Austin" }],
      authoritativeCitations: [{ title: "IRC Modular Code", url: "https://codes.iccsafe.org" }],
      keyStats: [{ label: "Base 20ft", value: "$18k", context: "Ex-works" }],
    });

    mockFindUniquePost.mockResolvedValue({
      id: "post-1",
      slug: "site-office-20x8-guide",
      title: "Portable Site Office 20ft Guide",
      metaTitle: "Portable Site Office 20ft Guide",
      metaDesc: "Portable 20ft office specs, pricing, and delivery planning guide.",
      keyword: "portable site office cabin 20ft",
      targetGeo: "US",
      intent: "COST",
      clusterRole: "PILLAR",
      parentPillarSlug: null,
      tldrAnswer:
        "Portable site office 20ft portacabin shells start cleanly near baseline ex-works rates, with turnkey delivery adding concrete piers, crane rigging, electrical hookups, and local permit sign-offs.",
      sectionsJson: JSON.stringify([
        { id: "s1", heading: "Structural Specs & Steel Frame", markdown: longProse, wordCount: 250 },
      ]),
      faqJson: JSON.stringify([
        {
          cluster: "A. Basics",
          question: "How fast is a 20ft site office delivered?",
          answer: "Ready-built units crane onto piers in one day.",
        },
      ]),
      keyStatsJson: JSON.stringify([{ label: "Footprint", value: "160 sq ft", context: "20x8" }]),
      citationsJson: JSON.stringify([{ title: "IRC", url: "https://codes.iccsafe.org" }]),
      vendorSnapshotJson: JSON.stringify([{ companyName: "Test Maker" }]),
      guideImagesJson: JSON.stringify([]),
      ymylDisclaimer: "Engineering advisory disclaimer for buyers.",
      sponsorshipDisclosure: "Independent marketplace disclosure.",
      authorName: "Arjun Mehta",
      authorRole: "Principal Architect",
      reviewerName: "Dr. Priya Nair",
      reviewerCreds: "Licensed Structural & Modular Reviewer (PE)",
      reviewedAt: new Date("2026-12-01"),
      priceVerifiedDate: "2026-12-07",
      status: "PUBLISHED",
      scoreJson: "{}",
      wordCount: 300,
    });

    mockGenerateWithBestLlm.mockResolvedValue({
      ok: true,
      engineUsed: "gemini",
      text: JSON.stringify({
        metaTitle: "20ft Site Office & 50mm Wall Quarters: 2026 Prices",
        metaDesc: "Compare 20ft portable site office prices, 50mm wall PUF insulation specs, and local crane permits before ordering.",
        tldrAnswer:
          "A 20ft portable site office cabin with 50mm PUF wall insulation offers fast crane installation, turnkey climate control, and modular permit compliance for construction and backyard work zones across US regions.",
        faqs: [
          {
            question: "What R-value does 50mm wall thickness modular prefab quarters provide?",
            answer:
              "A 50mm polyurethane foam insulated sandwich panel wall delivers roughly R-11 thermal resistance with airtight vapor seals, keeping compact 160 to 320 sq ft steel modules comfortable under split inverter HVAC loads.",
          },
        ],
        sectionHeading: "50mm Wall Thickness & Permit Checklist for Site Quarters",
        sectionMarkdown: "Steel portacabin site offices combine 50mm PUF panels with galvanized corner castings for fast crane lifting.",
      }),
    });

    mockUpdatePost.mockImplementation(async ({ data }: any) => ({
      ...(await mockFindUniquePost()),
      ...data,
      id: "post-1",
      slug: "site-office-20x8-guide",
      keyword: "portable site office cabin 20ft",
      targetGeo: "US",
    }));

    const analyzed = analyzeGscRowsForSinglePost({
      postSlug: "site-office-20x8-guide",
      postKeyword: "portable site office cabin 20ft",
      postTitle: "Portable Site Office 20ft Guide",
      postTargetGeo: "US",
      compiledContentText: longProse,
      faqs: [],
      rows: [
        {
          query: "what does 50mm wall thickness modular prefab quarters cost near me?",
          page: "https://myprefabroom.com/guides/site-office-20x8-guide",
          clicks: 0,
          impressions: 5,
          ctr: 0,
          position: 14,
        },
      ],
    });

    const res = await applyGscIntentAiOptimization({
      postId: "post-1",
      selectedQueries: analyzed.items,
      llmConfig: { provider: "gemini" },
    });

    expect(res.success).toBe(true);
    expect(res.engineUsed).toBe("gemini");
    expect(res.addedFaqsCount).toBeGreaterThanOrEqual(1);
    expect(res.appendedHeading).toContain("50mm Wall Thickness");
    expect(mockUpdatePost).toHaveBeenCalledTimes(1);
    const savedData = mockUpdatePost.mock.calls[0][0].data;
    const savedFaqs = JSON.parse(savedData.faqJson);
    expect(savedFaqs.some((f: any) => f.question.includes("50mm wall thickness"))).toBe(true);
  });
});
