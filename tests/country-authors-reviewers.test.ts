import { describe, expect, it } from "vitest";
import { getAllCountries } from "@/lib/geo/worldGeo";
import {
  generateAllCountryAuthorReviewerDefaults,
  normalizeGeoToCountryCode,
} from "@/lib/seoEngine/countryDeskGenerator";
import {
  getAuthorUrl,
  getReviewerUrl,
  resolveProfileForGeoSync,
} from "@/lib/seoEngine/authorsCatalog";
import { buildSchemaJsonLd } from "@/lib/seoEngine/guideReader";

describe("250+ Country Author & Reviewer Profiles", () => {
  it("generates exactly 1 distinct Author and 1 distinct Reviewer for every ISO country + GLOBAL", () => {
    const countries = getAllCountries();
    const profiles = generateAllCountryAuthorReviewerDefaults();

    expect(countries.length).toBeGreaterThanOrEqual(250);
    expect(profiles.length).toBe((countries.length + 1) * 2);

    const authors = profiles.filter((p) => p.profileType === "AUTHOR");
    const reviewers = profiles.filter((p) => p.profileType === "REVIEWER");
    expect(authors.length).toBe(countries.length + 1);
    expect(reviewers.length).toBe(countries.length + 1);

    const slugSet = new Set(profiles.map((p) => p.slug));
    const nameSet = new Set(profiles.map((p) => p.name.toLowerCase()));
    const pairKeySet = new Set(profiles.map((p) => `${p.countryCode}::${p.profileType}`));

    expect(slugSet.size).toBe(profiles.length);
    expect(nameSet.size).toBe(profiles.length);
    expect(pairKeySet.size).toBe(profiles.length);
  });

  it("assigns different localized experts per country with substantive multi-paragraph bios", () => {
    const usAuth = resolveProfileForGeoSync("US", "AUTHOR");
    const usRev = resolveProfileForGeoSync("US", "REVIEWER");
    const ukAuth = resolveProfileForGeoSync("UK", "AUTHOR");
    const inAuth = resolveProfileForGeoSync("IN", "AUTHOR");
    const auAuth = resolveProfileForGeoSync("AU", "AUTHOR");
    const deAuth = resolveProfileForGeoSync("DE", "AUTHOR");

    const distinctNames = new Set([
      usAuth.name,
      usRev.name,
      ukAuth.name,
      inAuth.name,
      auAuth.name,
      deAuth.name,
    ]);
    expect(distinctNames.size).toBe(6);

    for (const p of [usAuth, usRev, ukAuth, inAuth, auAuth, deAuth]) {
      expect(p.bio.length).toBeGreaterThanOrEqual(250);
      expect(p.specialties.length).toBeGreaterThanOrEqual(3);
      expect(p.localCodes.length).toBeGreaterThanOrEqual(3);
      expect(p.verificationScope.length).toBeGreaterThanOrEqual(40);
    }

    expect(usAuth.bio).toContain("United States");
    expect(inAuth.bio).toContain("India");
    expect(normalizeGeoToCountryCode("UK")).toBe("GB");
  });

  it("maps TechArticle schema author -> /authors/* and reviewedBy -> /reviewers/* for targetGeo", () => {
    const usAuth = resolveProfileForGeoSync("US", "AUTHOR");
    const usRev = resolveProfileForGeoSync("US", "REVIEWER");

    const schema = buildSchemaJsonLd({
      slug: "us-site-office-costs",
      title: "US 20ft Porta Cabin Cost Guide",
      metaDesc: "Turnkey 20ft site office pricing in the US.",
      keyword: "20ft porta cabin price us",
      targetGeo: "US",
      authorName: usAuth.name,
      authorRole: usAuth.role,
      authorSlug: usAuth.slug,
      reviewerName: usRev.name,
      reviewerCreds: usRev.credentials,
      reviewerSlug: usRev.slug,
      reviewedAt: "2026-12-07T00:00:00.000Z",
      faqs: [],
      wordCount: 2400,
    });

    const article = (schema["@graph"] as any[]).find(
      (n) => Array.isArray(n["@type"]) && n["@type"].includes("TechArticle")
    );
    expect(article.areaServed?.name).toBe("United States");
    expect(article.author?.url).toBe(getAuthorUrl(usAuth.slug, "https://myprefabroom.com", "US"));
    expect(article.author?.url).toContain(`/authors/${usAuth.slug}`);
    expect(article.reviewedBy?.url).toBe(getReviewerUrl(usRev.slug, "https://myprefabroom.com", "US"));
    expect(article.reviewedBy?.url).toContain(`/reviewers/${usRev.slug}`);
  });

  it("includes /authors, /reviewers, and all author/reviewer profile URLs in sitemap.ts", async () => {
    const sitemapMod = await import("@/app/sitemap");
    const entries = await sitemapMod.default();
    const urls = new Set(entries.map((e) => e.url));

    expect(Array.from(urls).some((u) => u.endsWith("/authors"))).toBe(true);
    expect(Array.from(urls).some((u) => u.endsWith("/reviewers"))).toBe(true);
    expect(Array.from(urls).some((u) => u.endsWith("/authors/arjun-mehta"))).toBe(true);
    expect(Array.from(urls).some((u) => u.endsWith("/authors/myprefabroom-editorial"))).toBe(true);
    expect(Array.from(urls).some((u) => u.endsWith("/reviewers/priya-nair"))).toBe(true);

    const usAuth = resolveProfileForGeoSync("US", "AUTHOR");
    const usRev = resolveProfileForGeoSync("US", "REVIEWER");
    expect(Array.from(urls).some((u) => u.endsWith(`/authors/${usAuth.slug}`))).toBe(true);
    expect(Array.from(urls).some((u) => u.endsWith(`/reviewers/${usRev.slug}`))).toBe(true);
  }, 15000);
});
