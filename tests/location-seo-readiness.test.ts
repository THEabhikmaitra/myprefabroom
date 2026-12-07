import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  buildRecommendedTopicsForLocation,
  computeLocationContentGaps,
  countLocationGuideMatches,
  isLocationIndexReady,
  matchLocationGuides,
  prepareLocationGuideIndex,
  resolveCanonicalStateSlug,
} from "@/lib/seoEngine/locationBlogMatcher";
import { isValidPrefabTopicKeyword } from "@/lib/seoEngine/googleTopicDiscovery";
import { resolveGeoPathSegments } from "@/lib/geo/resolveGeoPath";

describe("Location SEO Readiness, 3-Blog Matcher & Canonical Hygiene", () => {
  const sampleGuides = [
    {
      slug: "prefab-room-cost-in-india-2026",
      title: "Prefab Room Cost in India (2026 Turnkey Rates)",
      keyword: "prefab room cost india",
      targetGeo: "IN",
      metaDesc: "India turnkey cabin pricing.",
    },
    {
      slug: "california-prefab-adu-permit-rules",
      title: "California Prefab ADU Permit & Setback Guide",
      keyword: "california prefab adu permits",
      targetGeo: "US",
      metaDesc: "Statewide California permit breakdown.",
    },
    {
      slug: "backyard-office-pod-guide-global",
      title: "Global Guide to Backyard Office Pods",
      keyword: "backyard office pod guide",
      targetGeo: "GLOBAL",
      metaDesc: "Insulation and transport checklist.",
    },
  ];

  it("identifies zero local blogs for unserved towns like Massape and flips index-ready after 3 blogs publish", () => {
    const massape = {
      countryCode: "BR",
      countryName: "Brazil",
      stateCode: "CE",
      stateName: "Ceará",
      stateSlug: "ceara",
      cityName: "Massapê",
      citySlug: "massape",
    };

    const before = matchLocationGuides(massape, sampleGuides);
    expect(before.cityMatchedCount).toBe(0);
    expect(before.countryMatchedCount).toBe(0);
    expect(before.ranked.length).toBeGreaterThanOrEqual(3);
    expect(
      isLocationIndexReady({
        isCuratedHub: false,
        directVendorCount: 0,
        cityBlogCount: before.cityMatchedCount,
      })
    ).toBe(false);

    const recommended = buildRecommendedTopicsForLocation(massape);
    expect(recommended).toHaveLength(3);
    for (const topic of recommended) {
      expect(isValidPrefabTopicKeyword(topic.keyword)).toBe(true);
    }

    const afterGuides = [
      ...sampleGuides,
      ...recommended.map((t) => ({
        slug: t.slug,
        title: t.keyword,
        keyword: t.keyword,
        targetGeo: t.targetGeo,
      })),
    ];

    const after = matchLocationGuides(massape, afterGuides);
    expect(after.cityMatchedCount).toBe(3);
    expect(after.ranked.slice(0, 3).every((r) => r.scope === "city")).toBe(true);
    expect(
      isLocationIndexReady({
        isCuratedHub: false,
        directVendorCount: 0,
        cityBlogCount: after.cityMatchedCount,
      })
    ).toBe(true);
  });

  it("tracks gap locations in computeLocationContentGaps and canonicalizes numeric state codes", () => {
    const resolvedAustrian = resolveGeoPathSegments(["at", "7", "hart-im-zillertal"]);
    expect(resolvedAustrian?.canonicalPath).toBe("/prefab-rooms/at/tyrol/hart-im-zillertal");

    const stateInfo = resolveCanonicalStateSlug("AT", "7");
    expect(stateInfo?.stateSlug).toBe("tyrol");

    const gaps = computeLocationContentGaps({
      cachedCities: [
        {
          countryCode: "BR",
          stateCode: "CE",
          citySlug: "massape",
          cityName: "Massapê",
          source: "baseline",
        },
        {
          countryCode: "AT",
          stateCode: "7",
          citySlug: "hart-im-zillertal",
          cityName: "Hart im Zillertal",
          source: "osm",
        },
      ],
      approvedVendors: [],
      publishedGuides: sampleGuides,
      queuedTopics: [],
    });

    const massapeGap = gaps.find((g) => g.citySlug === "massape");
    const austriaGap = gaps.find((g) => g.citySlug === "hart-im-zillertal");
    expect(massapeGap).toBeDefined();
    expect(massapeGap?.missingBlogsNeeded).toBe(3);
    expect(massapeGap?.indexReady).toBe(false);
    expect(austriaGap?.canonicalPath).toBe("/prefab-rooms/at/tyrol/hart-im-zillertal");
  });

  it("marks query-parameter CTA and filter links in CityHubView as rel=nofollow and avoids query URLs in LocalSeoSchema", () => {
    const cityHubCode = fs.readFileSync(path.join(process.cwd(), "src/components/geo/CityHubView.tsx"), "utf8");
    const schemaCode = fs.readFileSync(path.join(process.cwd(), "src/lib/geo/localSeoSchema.ts"), "utf8");

    expect(cityHubCode).toContain("href={studioLaunchHref}");
    expect(cityHubCode).toContain('rel="nofollow"');
    expect((cityHubCode.match(/rel="nofollow"/g) || []).length).toBeGreaterThanOrEqual(7);
    expect(schemaCode).not.toContain("/?vendor=");
  });

  it("matches countLocationGuideMatches identically to matchLocationGuides at sub-100ms scale", () => {
    const bulkGuides = [
      ...sampleGuides,
      ...Array.from({ length: 500 }, (_, i) => ({
        slug: `prefab-room-guide-${i}-city-${i % 25}`,
        title: `Prefab Room Cost Guide ${i}`,
        keyword: `prefab room cost city ${i % 25}`,
        targetGeo: "GLOBAL",
      })),
    ];
    const index = prepareLocationGuideIndex(bulkGuides);
    const texas = {
      countryCode: "US",
      countryName: "United States",
      stateCode: "TX",
      stateName: "Texas",
      stateSlug: "texas",
      cityName: "California",
      citySlug: "california",
    };
    const fast = countLocationGuideMatches(texas, index);
    const full = matchLocationGuides(texas, bulkGuides);
    expect(fast.cityMatchedCount).toBe(full.cityMatchedCount);
    expect(fast.cityOrStateMatchedCount).toBe(full.cityOrStateMatchedCount);
    expect(fast.countryMatchedCount).toBe(full.countryMatchedCount);

    // Ensure US state-named towns in foreign countries (e.g. Brazil "California", Honduras "Florida", NY "Alabama")
    // do not falsely match US statewide guides or pollute sitemap-locations.xml.
    const foreignCollisions = [
      {
        countryCode: "BR",
        countryName: "Brazil",
        stateCode: "PR",
        stateName: "Paraná",
        stateSlug: "parana",
        cityName: "Califórnia",
        citySlug: "california",
      },
      {
        countryCode: "US",
        countryName: "United States",
        stateCode: "NY",
        stateName: "New York",
        stateSlug: "new-york",
        cityName: "Alabama",
        citySlug: "alabama",
      },
    ];
    for (const loc of foreignCollisions) {
      const mFast = countLocationGuideMatches(loc, index);
      const mFull = matchLocationGuides(loc, bulkGuides);
      expect(mFast.cityMatchedCount).toBe(0);
      expect(mFull.cityMatchedCount).toBe(0);
    }

    const t0 = performance.now();
    for (let i = 0; i < 4000; i++) {
      countLocationGuideMatches(
        {
          countryCode: "BR",
          countryName: "Brazil",
          stateCode: `S${i}`,
          stateName: `Sample State ${i}`,
          stateSlug: `sample-state-${i}`,
          cityName: "",
          citySlug: "",
        },
        index
      );
    }
    expect(performance.now() - t0).toBeLessThan(250);
  });
});
