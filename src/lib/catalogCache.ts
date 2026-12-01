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
      presets: presetsRes || [],
      guides: guidesRes.slice(0, 8),
      approvedVendors: approvedVendorsRes || [],
    };
  },
  ["home-studio-data-v1"],
  {
    revalidate: 60,
    tags: ["catalog", "vendors", "guides", "site-config"],
  }
);
