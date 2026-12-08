import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  buildRecommendedTopicsForLocation,
  computeLocationContentGaps,
  countLocationGuideMatches,
  isLocationIndexReady,
  isNeighborhoodIndexReady,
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

  it("marks studio/vendor action CTAs in CityHubView as rel=nofollow and avoids query URLs in LocalSeoSchema", () => {
    const cityHubCode = fs.readFileSync(path.join(process.cwd(), "src/components/geo/CityHubView.tsx"), "utf8");
    const schemaCode = fs.readFileSync(path.join(process.cwd(), "src/lib/geo/localSeoSchema.ts"), "utf8");

    expect(cityHubCode).toContain("href={studioLaunchHref}");
    expect(cityHubCode).toContain('rel="nofollow"');
    expect((cityHubCode.match(/rel="nofollow"/g) || []).length).toBeGreaterThanOrEqual(5);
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
    expect(performance.now() - t0).toBeLessThan(600);
  });

  it("resolves clean slash neighborhood/locality paths and enforces strict real-proof indexability", () => {
    const mumbaiZone = resolveGeoPathSegments(["mumbai", "andheri-powai"]);
    expect(mumbaiZone?.kind).toBe("curated-city");
    expect(mumbaiZone?.canonicalPath).toBe("/prefab-rooms/mumbai");
    expect(mumbaiZone && "neighborhoodSeg" in mumbaiZone ? mumbaiZone.neighborhoodSeg : null).toBe("andheri-powai");

    const mumbaiLocality = resolveGeoPathSegments(["mumbai", "andheri-powai", "midc-marol"]);
    expect(mumbaiLocality?.kind).toBe("curated-city");
    expect(mumbaiLocality && "localitySeg" in mumbaiLocality ? mumbaiLocality.localitySeg : null).toBe("midc-marol");

    const osmTownZone = resolveGeoPathSegments(["ca", "bc", "armstrong", "central-metro", "outer-metro-ring"]);
    expect(osmTownZone?.kind).toBe("city");
    expect(osmTownZone?.canonicalPath).toBe("/prefab-rooms/ca/british-columbia/armstrong");

    // Baseline synthetic zones (e.g. "Outer Metro Ring") NEVER index or self-canonicalize
    expect(
      isNeighborhoodIndexReady({
        cityIndexReady: true,
        zoneSource: "baseline",
        matchedZoneSlug: "suburban-residential",
        matchedZoneName: "Armstrong Suburbs",
        matchedLocalityName: "Outer Metro Ring",
        vendors: [],
        guides: [],
      })
    ).toBe(false);

    // Curated metro zones index cleanly as self-canonical hubs
    expect(
      isNeighborhoodIndexReady({
        cityIndexReady: true,
        zoneSource: "curated",
        matchedZoneSlug: "andheri-powai",
        matchedZoneName: "Andheri & Powai",
        matchedLocalityName: null,
        vendors: [],
        guides: [],
      })
    ).toBe(true);

    // Non-curated OSM locality ONLY indexes when a real vendor serviceArea or matching local guide backs it
    expect(
      isNeighborhoodIndexReady({
        cityIndexReady: true,
        zoneSource: "osm",
        matchedZoneSlug: "downtown",
        matchedZoneName: "Downtown Austin",
        matchedLocalityName: "Mueller",
        vendors: [],
        guides: [],
      })
    ).toBe(false);

    expect(
      isNeighborhoodIndexReady({
        cityIndexReady: true,
        zoneSource: "osm",
        matchedZoneSlug: "downtown",
        matchedZoneName: "Downtown Austin",
        matchedLocalityName: "Mueller",
        vendors: [{ serviceAreas: [{ neighborhood: "Downtown Austin", locality: "Mueller" }] }],
        guides: [],
      })
    ).toBe(true);
  });

  it("emits zero crawl-wasting ?location, /vendor?country, ?neighborhood, or ?ar=1 links in location/floorplan views", () => {
    const root = process.cwd();
    const cityHubSrc = fs.readFileSync(path.join(root, "src/components/geo/CityHubView.tsx"), "utf8");
    const explorerSrc = fs.readFileSync(path.join(root, "src/components/geo/GlobalLocationExplorer.tsx"), "utf8");
    const prefabIndexSrc = fs.readFileSync(path.join(root, "src/app/prefab-rooms/page.tsx"), "utf8");
    const floorplanSrc = fs.readFileSync(path.join(root, "src/app/floorplans/[code]/page.tsx"), "utf8");
    const middlewareSrc = fs.readFileSync(path.join(root, "src/middleware.ts"), "utf8");

    expect(cityHubSrc).not.toContain("/?location=");
    expect(cityHubSrc).not.toContain("/vendor?country=");
    expect(cityHubSrc).not.toContain("?neighborhood=");
    expect(explorerSrc).not.toContain("?neighborhood=");
    expect(prefabIndexSrc).not.toContain("?neighborhood=");
    expect(floorplanSrc).not.toContain("?ar=1");

    expect(cityHubSrc).toContain("/#location=");
    expect(cityHubSrc).toContain("/vendor#country=");
    expect(floorplanSrc).toContain("#ar");
    expect(middlewareSrc).toContain('searchParams.has("location")');
    expect(middlewareSrc).toContain('searchParams.has("neighborhood")');
  });
});
