import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import { matchLocationGuides } from "@/lib/seoEngine/locationBlogMatcher";
import { getAllCountries } from "@/lib/geo/worldGeo";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { listPublicMakers } from "@/lib/vendors/publicMakerReader";
import { resolveValidPreviewImage } from "@/lib/previewImageResolver";
import { AUTHOR_PROFILES } from "@/lib/seoEngine/authorsCatalog";
import { listMergedAuthorReviewerProfiles } from "@/lib/seoEngine/authorProfileStore";

export const dynamic = "force-dynamic";

const SITE_REVISION_DATE = new Date("2026-12-05T00:00:00Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [cfg, allProfiles] = await Promise.all([
    getPublicSiteSeoConfig(),
    listMergedAuthorReviewerProfiles().catch(() =>
      AUTHOR_PROFILES.map((a) => ({ ...a, profileType: a.profileType || "AUTHOR" }))
    ),
  ]);
  const baseUrl = cfg.siteUrl;

  const profileRoutes: MetadataRoute.Sitemap = allProfiles.map((p) => ({
    url: `${baseUrl}/${p.profileType === "REVIEWER" ? "reviewers" : "authors"}/${encodeURIComponent(p.slug)}`,
    lastModified: SITE_REVISION_DATE,
    changeFrequency: "monthly" as const,
    priority: 0.55,
  }));

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 1.0 },
    { url: `${baseUrl}/guides`, lastModified: SITE_REVISION_DATE, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/floorplans`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/calculators`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/calculators/prefab-cost`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/calculators/crane-delivery`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/calculators/solar-insulation`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/makers`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/partners`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/prefab-rooms`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/marketplace`, lastModified: SITE_REVISION_DATE, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/designs`, lastModified: SITE_REVISION_DATE, changeFrequency: "daily", priority: 0.85 },
    { url: `${baseUrl}/authors`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.65 },
    { url: `${baseUrl}/reviewers`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.65 },
    ...profileRoutes,
    { url: `${baseUrl}/vendor`, lastModified: SITE_REVISION_DATE, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: SITE_REVISION_DATE, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/privacy`, lastModified: new Date("2026-11-01T00:00:00Z"), changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms`, lastModified: SITE_REVISION_DATE, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/contact`, lastModified: new Date("2026-11-01T00:00:00Z"), changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/feed.xml`, lastModified: SITE_REVISION_DATE, changeFrequency: "daily", priority: 0.5 },
  ];

  const guideRegionRoutes: MetadataRoute.Sitemap = ["global", "us", "uk", "au", "in"].map((geo) => ({
    url: `${baseUrl}/guides/region/${geo}`,
    lastModified: SITE_REVISION_DATE,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const [guides, approvedVendors, publicMakers, activePresetRows] = await Promise.all([
    listPublishedGuideSummaries().catch(() => []),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        select: { countryCode: true },
        take: 100,
      })
      .catch(() => []),
    listPublicMakers(150).catch(() => []),
    prisma.roomPreset
      .findMany({ where: { isActive: true }, select: { code: true, updatedAt: true } })
      .catch(() => []),
  ]);

  const presetMap = new Map<string, Date>();
  for (const p of ROOM_PRESETS) presetMap.set(p.id, SITE_REVISION_DATE);
  for (const r of activePresetRows) presetMap.set(r.code, r.updatedAt);

  const floorplanRoutes: MetadataRoute.Sitemap = Array.from(presetMap.entries()).map(([code, updated]) => ({
    url: `${baseUrl}/floorplans/${encodeURIComponent(code)}`,
    lastModified: updated,
    changeFrequency: "weekly",
    priority: 0.85,
    images: [`${baseUrl}/floorplans/${encodeURIComponent(code)}/opengraph-image`],
  }));

  const makerRoutes: MetadataRoute.Sitemap = publicMakers.map((m) => ({
    url: `${baseUrl}/makers/${encodeURIComponent(m.slug)}`,
    lastModified: SITE_REVISION_DATE,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  const curatedCountries = new Set(GLOBAL_CITY_HUBS.map((h) => h.country.toUpperCase()));
  const vendorCountries = new Set(approvedVendors.map((v) => String(v.countryCode || "").toUpperCase()));

  const countryRoutes: MetadataRoute.Sitemap = getAllCountries()
    .filter((c) => {
      const cc = c.code.toUpperCase();
      if (curatedCountries.has(cc) || vendorCountries.has(cc)) return true;
      const m = matchLocationGuides(
        { countryCode: cc, countryName: c.name, stateName: "", stateSlug: "", cityName: "", citySlug: "" },
        guides
      );
      return m.countryMatchedCount > 0;
    })
    .map((c) => ({
      url: `${baseUrl}/prefab-rooms/${c.code.toLowerCase()}`,
      lastModified: SITE_REVISION_DATE,
      changeFrequency: "weekly",
      priority: 0.75,
    }));

  const cityRoutes: MetadataRoute.Sitemap = GLOBAL_CITY_HUBS.map((hub) => ({
    url: `${baseUrl}/prefab-rooms/${hub.slug}`,
    lastModified: SITE_REVISION_DATE,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const guideRoutes: MetadataRoute.Sitemap = guides.map((g) => ({
    url: `${baseUrl}/guides/${g.slug}`,
    lastModified: new Date(g.pushedLiveAt || g.reviewedAt || SITE_REVISION_DATE),
    changeFrequency: "weekly",
    priority: 0.85,
    images: [`${baseUrl}/guides/${g.slug}/opengraph-image`],
  }));

  let designRoutes: MetadataRoute.Sitemap = [];
  try {
    const publicDesigns = await prisma.design.findMany({
      where: { isPublic: true },
      select: { slug: true, previewImage: true, updatedAt: true },
      take: 200,
    });
    designRoutes = publicDesigns.map((d) => {
      const imgPath = resolveValidPreviewImage(
        d.previewImage,
        `/design/${encodeURIComponent(d.slug)}/opengraph-image`
      );
      const absImg = imgPath.startsWith("http") ? imgPath : `${baseUrl}${imgPath}`;
      return {
        url: `${baseUrl}/design/${d.slug}`,
        lastModified: d.updatedAt,
        changeFrequency: "monthly",
        priority: 0.65,
        images: [absImg],
      };
    });
  } catch {
    designRoutes = [];
  }

  return [
    ...staticRoutes,
    ...guideRegionRoutes,
    ...floorplanRoutes,
    ...makerRoutes,
    ...countryRoutes,
    ...cityRoutes,
    ...guideRoutes,
    ...designRoutes,
  ];
}
