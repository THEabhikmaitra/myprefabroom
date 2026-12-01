import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";

const HOME_MEM_TTL_MS = 15_000;
let memHomeCache: {
  expiresAt: number;
  data: {
    siteCfg: Awaited<ReturnType<typeof getPublicSiteSeoConfig>>;
    presets: Array<any>;
    guides: Awaited<ReturnType<typeof listPublishedGuideSummaries>>;
    approvedVendors: Array<{ rating: number | null; updatedAt: string }>;
  };
} | null = null;

const _getCachedHomeDataNext = unstable_cache(
  async () => {
    const [siteCfg, presetsRes, guidesRes, approvedVendorsRes] = await Promise.all([
      getPublicSiteSeoConfig(),
      prisma.roomPreset
        .findMany({
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          take: 10,
        })
        .catch(() => []),
      listPublishedGuideSummaries().catch(() => []),
      prisma.vendorProfile
        .findMany({
          where: { approvalStatus: "APPROVED" },
          select: { rating: true, updatedAt: true },
        })
        .catch(() => []),
    ]);

    return {
      siteCfg,
      presets: (presetsRes || []).map((p) => ({
        ...p,
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt || ""),
        updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt || ""),
      })),
      guides: guidesRes.slice(0, 8),
      approvedVendors: (approvedVendorsRes || []).map((v) => ({
        rating: v.rating,
        updatedAt: v.updatedAt instanceof Date ? v.updatedAt.toISOString() : String(v.updatedAt || ""),
      })),
    };
  },
  ["home-studio-data-v2"],
  {
    revalidate: 60,
    tags: ["catalog", "vendors", "guides", "site-config"],
  }
);

export async function getCachedHomeData() {
  const now = Date.now();
  if (memHomeCache && memHomeCache.expiresAt > now) {
    return memHomeCache.data;
  }
  const data = await _getCachedHomeDataNext();
  memHomeCache = { data, expiresAt: now + HOME_MEM_TTL_MS };
  return data;
}
