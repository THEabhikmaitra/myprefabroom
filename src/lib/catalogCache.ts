import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";

export const getCachedHomeData = unstable_cache(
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
      listPublishedGuides().catch(() => []),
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
  ["home-studio-data-v1"],
  {
    revalidate: 60,
    tags: ["catalog", "vendors", "guides", "site-config"],
  }
);
