import { describe, expect, it, vi, beforeEach } from "vitest";

const { mockPrisma, mockFetch } = vi.hoisted(() => ({
  mockPrisma: {
    siteSeoConfig: { findUnique: vi.fn() },
    geoZoneCache: { findUnique: vi.fn(), upsert: vi.fn() },
  },
  mockFetch: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma: mockPrisma }));
vi.stubGlobal("fetch", mockFetch);

import {
  clearSiteConfigCache,
  getPublicSiteSeoConfig,
} from "@/lib/seoEngine/siteConfigReader";
import { getNeighborhoodsForCity } from "@/lib/geo/zoneLookup";
import nextConfig from "../next.config.mjs";

describe("SSR Speed Caches, Non-Blocking Geo Lookup & CDN Headers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearSiteConfigCache();
  });

  it("caches getPublicSiteSeoConfig in memory within TTL across repeated SSR calls", async () => {
    mockPrisma.siteSeoConfig.findUnique.mockResolvedValue({
      siteUrl: "https://myprefabroom.com",
      headerHtml: "",
      bodyTopHtml: "",
      footerHtml: "",
      customGlobalSchemaJson: "",
      indexNowKey: "testkey1234",
      llmsSummaryNote: "Cached note",
    });

    const first = await getPublicSiteSeoConfig();
    const second = await getPublicSiteSeoConfig();

    expect(first.llmsSummaryNote).toBe("Cached note");
    expect(second.llmsSummaryNote).toBe("Cached note");
    expect(mockPrisma.siteSeoConfig.findUnique).toHaveBeenCalledTimes(1);
  });

  it("returns baseline city zones without blocking SSR on Overpass API when uncached", async () => {
    mockPrisma.geoZoneCache.findUnique.mockResolvedValue(null);
    mockPrisma.geoZoneCache.upsert.mockResolvedValue({});

    const res = await getNeighborhoodsForCity({
      countryCode: "ZZ",
      stateCode: "Z1",
      citySlug: "testville-nonblocking",
      cityName: "Testville",
      lat: 19.07,
      lng: 72.87,
      allowLiveFetch: false,
    });

    expect(res.source).toBe("baseline");
    expect(res.zones.length).toBeGreaterThanOrEqual(3);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("sets long-lived CDN Cache-Control headers on dynamic opengraph-image endpoints", async () => {
    const headerRules = (await nextConfig.headers?.()) || [];
    const ogRule = headerRules.find((r) => String(r.source).includes("opengraph-image"));
    expect(ogRule).toBeDefined();
    const cc = ogRule?.headers.find((h) => h.key === "Cache-Control")?.value || "";
    expect(cc).toContain("s-maxage=604800");
    expect(cc).toContain("stale-while-revalidate=86400");
  });
});
