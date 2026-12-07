import { describe, expect, it } from "vitest";
import {
  buildProductOfferLogisticsFields,
  buildProductReviewFields,
} from "@/lib/seoEngine/productReviewSchema";
import {
  TOP_CITY_HUBS,
  GLOBAL_CITY_HUBS,
  groupHubsByCountry,
  resolveHubForVendor,
  toPostalAddress,
} from "@/lib/seoEngine/regionalHubs";
import {
  getAllCountries,
  getStatesForCountry,
  getCitiesForState,
  findCountry,
  findState,
  findCityInState,
  searchWorldGeo,
} from "@/lib/geo/worldGeo";
import { buildSchemaJsonLd } from "@/lib/seoEngine/guideReader";
import { clampMetaDesc, compileHumanizedPostFields } from "@/lib/seoEngine/humanizerPass";
import { countForeignInrLeaks, formatLocalizedCatalogInr } from "@/lib/seoEngine/geoPricing";
import { auditSeoPostQuality, evaluatePublishQualityGate } from "@/lib/seoEngine/qualityAuditor";

describe("SEO & Structured Schema Helpers", () => {
  it("computes grounded Product review + aggregateRating with and without DB vendors", () => {
    const base = buildProductReviewFields({
      productName: "20ft Prefab Cabin",
      datePublished: "2026-11-30T00:00:00Z",
      reviewBody: "Verified BOM & thermal envelope.",
      vendorRatings: [],
    });
    expect(base.review["@type"]).toBe("Review");
    expect(base.review.reviewRating.ratingValue).toBe(4.8);
    expect(base.aggregateRating.reviewCount).toBe(1);

    const averaged = buildProductReviewFields({
      productName: "20ft Prefab Cabin",
      reviewBody: "Verified across makers.",
      vendorRatings: [4.6, 5.0, null, -2, 99],
    });
    expect(averaged.aggregateRating.reviewCount).toBe(3);
    expect(averaged.aggregateRating.ratingValue).toBe(4.8);
  });

  it("provides unique top-city addresses and telephones for all 8 hubs", () => {
    const postalCodes = new Set(TOP_CITY_HUBS.map((h) => h.postalCode));
    const phones = new Set(TOP_CITY_HUBS.map((h) => h.telephone));
    expect(TOP_CITY_HUBS.length).toBe(8);
    expect(postalCodes.size).toBe(8);
    expect(phones.size).toBe(8);

    const puneHub = resolveHubForVendor("Pune, Maharashtra", 0);
    expect(puneHub.slug).toBe("pune");
    const addr = toPostalAddress(puneHub);
    expect(addr.postalCode).toBe("411019");
    expect(addr.addressCountry).toBe("IN");

    // Global hierarchy: Countries -> States -> Cities -> Neighborhoods -> Localities
    expect(GLOBAL_CITY_HUBS.length).toBe(22);
    expect(new Set(GLOBAL_CITY_HUBS.map((h) => h.postalCode)).size).toBe(22);
    expect(new Set(GLOBAL_CITY_HUBS.map((h) => h.telephone)).size).toBe(22);
    const countries = groupHubsByCountry();
    expect(countries.length).toBe(8);
    expect(resolveHubForVendor("Whitefield, Karnataka").slug).toBe("bengaluru");
    expect(resolveHubForVendor("Al Quoz, Dubai").slug).toBe("dubai");
    expect(resolveHubForVendor("Venice, Los Angeles").slug).toBe("los-angeles");
  });

  it("covers all world countries, states, and cities offline via worldGeo", () => {
    const countries = getAllCountries();
    expect(countries.length).toBeGreaterThanOrEqual(240);

    const us = findCountry("united-states");
    expect(us?.code).toBe("US");
    const tx = findState("US", "texas");
    expect(tx?.code).toBe("TX");
    const txCities = getCitiesForState("US", "TX");
    expect(txCities.length).toBeGreaterThan(200);
    expect(findCityInState("US", "TX", "austin")?.name).toBe("Austin");

    const inStates = getStatesForCountry("IN");
    expect(inStates.length).toBeGreaterThanOrEqual(35);

    const hits = searchWorldGeo("Bengaluru", 5);
    expect(hits.some((h) => h.kind === "city" && h.cityName === "Bengaluru")).toBe(true);
  });

  it("emits compliant editorial TechArticle JSON-LD without benchmark LocalBusiness or fake guide Product schemas", () => {
    const doc = buildSchemaJsonLd({
      slug: "rooftop-pod-guide",
      title: "Rooftop Pod Guide",
      metaDesc: "Guide summary",
      keyword: "rooftop pod",
      authorName: "Arjun Mehta",
      authorRole: "Lead Architect",
      reviewerName: "Dr. Priya Nair",
      reviewerCreds: "PE",
      reviewedAt: "2026-11-30T00:00:00Z",
      faqs: [{ question: "Load limit?", answer: "Verify RCC slab capacity." }],
      sections: [{ id: "sec-1", heading: "Costs", markdown: "Costs vary.", wordCount: 2 }],
      vendors: [
        {
          vendorId: "benchmark-1",
          companyName: "Tier A",
          city: "Metro Hub",
          phone: null,
          warrantyYears: 5,
          leadDays: 14,
          isSponsored: false,
          knockDownSupported: true,
          sellsRefurbished: false,
          refurbStockCount: 0,
          cabin20PriceInr: 250000,
          cabin40PriceInr: 450000,
          bestSuitedFor: "Terrace",
        },
        {
          vendorId: "real-vendor-1",
          companyName: "Approved Steel Cabins",
          city: "Pune, Maharashtra",
          phone: "+91-20-5555-0100",
          warrantyYears: 5,
          leadDays: 14,
          isSponsored: false,
          knockDownSupported: true,
          sellsRefurbished: false,
          refurbStockCount: 0,
          cabin20PriceInr: 250000,
          cabin40PriceInr: 450000,
          bestSuitedFor: "Terrace",
        },
      ],
      relatedGuides: [
        { slug: "guide-a", title: "Guide A" },
        { slug: "guide-b", title: "Guide B" },
      ],
      wordCount: 2400,
    });

    const graph = doc["@graph"] as Array<Record<string, any>>;
    const itemLists = graph.filter((n) => n["@type"] === "ItemList");
    expect(itemLists.length).toBe(1);
    for (const li of itemLists[0].itemListElement) {
      expect(li.url).toBeTruthy();
      expect(li.item).toBeUndefined();
      expect(li.name).toBeUndefined();
    }

    // Editorial guides should NOT emit synthetic Product / AggregateRating nodes
    expect(graph.some((n) => n["@type"] === "Product")).toBe(false);

    const article = graph.find((n) => Array.isArray(n["@type"]) && n["@type"].includes("TechArticle"));
    expect(article?.author?.url).toContain("/authors/arjun-mehta");
    expect(article?.reviewedBy?.url).toContain("/reviewers/priya-nair");
    // Only real DB vendor emits LocalBusiness (benchmark-* placeholder excluded)
    expect(article?.mentions).toHaveLength(1);
    expect(article?.mentions?.[0]?.["@type"]).toBe("LocalBusiness");
    expect(article?.mentions?.[0]?.name).toBe("Approved Steel Cabins");
    expect(article?.mentions?.[0]?.telephone).toBe("+91-20-5555-0100");
    expect(article?.mentions?.[0]?.address?.postalCode).toBeTruthy();
  });

  it("clamps metaDesc to <= 158 chars on word boundaries and injects >=4 internal sub-links", () => {
    const short = clampMetaDesc("Tiny prefab costs.");
    expect(short.length).toBeGreaterThanOrEqual(40);
    expect(short.length).toBeLessThanOrEqual(158);

    const longInput =
      "Complete modular cabin buyer pricing guide covering factory PUF walls, crane transport fees, municipal permits, structural slabs, off-grid solar battery backup, and regional maker warranties across major metros.";
    const clamped = clampMetaDesc(longInput);
    expect(clamped.length).toBeGreaterThanOrEqual(110);
    expect(clamped.length).toBeLessThanOrEqual(158);
    expect(clamped).not.toMatch(/[,;:\s\-&]$/);

    const compiled = compileHumanizedPostFields({
      title: "Modular Cabin Cost Guide",
      metaTitle: "Modular Cabin Cost Guide",
      metaDesc: longInput,
      tldrAnswer: "Modular cabins cost less than brick construction.",
      sections: [{ id: "s1", heading: "Costs", markdown: "Base steel cabins start fast.", wordCount: 5 }],
      faqs: [],
      keyStats: [],
      targetGeo: "GLOBAL",
      vendorCount: 3,
      avgWarrantyYears: 5,
    });
    expect(compiled.metaDesc.length).toBeLessThanOrEqual(158);
    const subLinks = compiled.contentMarkdown.match(/\[[^\]\n]{1,200}\]\(\/[^\s)\n]{1,200}\)/g) || [];
    expect(subLinks.length).toBeGreaterThanOrEqual(4);
  });

  it("localizes pricing, hubs, JSON-LD currency & blocks foreign INR leaks in non-IN guides", () => {
    expect(resolveHubForVendor("Metro Fabrication Hub", 0, "US").country).toBe("US");
    expect(resolveHubForVendor("Metro Fabrication Hub", 0, "UK").country).toBe("GB");
    expect(resolveHubForVendor("Metro Fabrication Hub", 0, "AU").country).toBe("AU");
    expect(resolveHubForVendor("Metro Fabrication Hub", 0, "CA").country).toBe("CA");

    expect(formatLocalizedCatalogInr(245000, "US")).toMatch(/^\$/);
    expect(formatLocalizedCatalogInr(245000, "UK")).toMatch(/^£/);
    expect(formatLocalizedCatalogInr(245000, "AU")).toMatch(/^A\$/);
    expect(formatLocalizedCatalogInr(245000, "IN")).toMatch(/^₹/);

    const usDoc = buildSchemaJsonLd({
      slug: "us-adu-guide",
      title: "US ADU Guide",
      metaDesc: "US backyard modular guide",
      keyword: "prefab adu usa",
      targetGeo: "US",
      authorName: "Arjun Mehta",
      authorRole: "Lead Architect",
      reviewerName: "Dr. Priya Nair",
      reviewerCreds: "PE",
      reviewedAt: "2026-12-02T00:00:00Z",
      faqs: [{ question: "Permit needed?", answer: "Verify municipal IRC ADU setbacks." }],
      sections: [{ id: "s1", heading: "Costs", markdown: "Turnkey units start at $18,500.", wordCount: 5 }],
      vendors: [
        {
          vendorId: "real-us-vendor",
          companyName: "Austin Modular Builders",
          city: "Metro Fabrication Hub",
          phone: "+1-512-555-0199",
          warrantyYears: 5,
          leadDays: 14,
          isSponsored: false,
          knockDownSupported: true,
          sellsRefurbished: false,
          refurbStockCount: 0,
          cabin20PriceInr: 245000,
          cabin40PriceInr: 440000,
          bestSuitedFor: "Backyard ADU",
        },
      ],
      wordCount: 2400,
    });

    const usGraph = usDoc["@graph"] as Array<Record<string, any>>;
    const article = usGraph.find((n) => Array.isArray(n["@type"]) && n["@type"].includes("TechArticle"));
    const ukLogistics = buildProductOfferLogisticsFields({ currency: "GBP", countryCode: "UK" });
    expect(ukLogistics.shippingDetails.shippingDestination.addressCountry).toBe("GB");
    expect(ukLogistics.hasMerchantReturnPolicy.applicableCountry).toBe("GB");
    expect(ukLogistics.shippingDetails.shippingRate.currency).toBe("GBP");
    expect(article?.mentions?.[0]?.address?.addressCountry).toBe("US");
    expect(article?.mentions?.[0]?.priceRange).toMatch(/^\$/);
    expect(countForeignInrLeaks(JSON.stringify(usDoc))).toBe(0);

    const leakAudit = auditSeoPostQuality({
      title: "US Prefab Homes",
      metaTitle: "US Prefab Homes Guide",
      metaDesc: "Compare modular US homes, IRC permits, delivery costs, and floorplans across regional builders.",
      targetGeo: "US",
      keyword: "prefab homes",
      tldrAnswer: "Modular homes start around ₹2,50,000.",
      contentMarkdown: "## Costs\n\nModular units start at ₹2,50,000 INR.",
      sections: [{ id: "s1", heading: "Costs", markdown: "Units cost ₹2,50,000.", wordCount: 4 }],
      faqs: [],
      keyStats: [],
      citations: [],
      vendors: [],
      ymylDisclaimer: "Consult local civil engineer and contractor.",
      sponsorshipDisclosure: "Editorial disclosure applies.",
      priceVerifiedDate: "2026-12-02",
      authorName: "Arjun Mehta",
      reviewerName: "Dr. Priya Nair",
      reviewerCreds: "PE",
      reviewedAt: "2026-12-02T00:00:00Z",
    });
    const leakCheck = leakAudit.checks.find((c) => c.check === "Zero foreign currency leaks (targetGeo)");
    expect(leakCheck?.status).toBe("FAIL");
    const leakGate = evaluatePublishQualityGate(leakAudit, {
      total: 92,
      wordCount: 2500,
      wordFloorOk: true,
      eeat: 23,
      ymyl: 18,
      aeo: 18,
      geo: 18,
      seo: 15,
      reviewerSignedOff: true,
      readyToPublish: true,
      flags: [],
    });
    expect(leakGate.ok).toBe(false);
    expect(leakGate.reasons.some((r) => r.includes("Zero foreign currency leaks"))).toBe(true);
  });
});
