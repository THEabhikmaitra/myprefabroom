import { prisma } from "@/lib/prisma";

function slugifyToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function buildMakerSlug(vendor: {
  id: string;
  slug?: string | null;
  companyName: string;
  city: string;
}): string {
  if (vendor.slug && vendor.slug.trim()) return vendor.slug.trim();
  const base = slugifyToken(`${vendor.companyName}-${vendor.city}`);
  return `${base || "maker"}-${vendor.id.slice(-4).toLowerCase()}`;
}

export interface PublicMakerSummary {
  id: string;
  slug: string;
  companyName: string;
  city: string;
  countryCode: string | null;
  stateCode: string | null;
  latitude: number | null;
  longitude: number | null;
  serviceRadiusKm: number;
  currency: string;
  tagline: string | null;
  websiteUrl: string | null;
  logoUrl: string | null;
  leadDays: number;
  warrantyYears: number;
  rating: number;
  isSponsored: boolean;
  isPartnerFeatured: boolean;
  partnerTier: string | null;
  knockDownSupported: boolean;
  sellsRefurbished: boolean;
  refurbStockCount: number;
  kycVerified: boolean;
  supportsMilestones: boolean;
  shipsInternationally: boolean;
  cabin20RateInr: number | null;
  cabin40RateInr: number | null;
  serviceAreas: Array<{
    countryCode: string;
    stateCode: string;
    citySlug: string;
    cityName: string;
  }>;
  logisticsConfig: Record<string, any>;
}

function mapVendorRow(v: any): PublicMakerSummary {
  let parsedLog: Record<string, any> = {};
  const logCard = v.rateCards?.find((r: any) => r.elementCode === "__VENDOR_LOGISTICS__");
  try {
    parsedLog = JSON.parse(logCard?.attributeModifiersJson || v.logisticsConfigJson || "{}");
  } catch {}
  const c20 = v.rateCards?.find((r: any) => r.elementCode === "CABIN_20FT");
  const c40 = v.rateCards?.find((r: any) => r.elementCode === "CABIN_40FT");
  const kycVerified = Boolean(v.kycVerified || (v.gstin && String(v.gstin).trim()) || v.kycDocUrl);

  return {
    id: v.id,
    slug: buildMakerSlug(v),
    companyName: v.companyName,
    city: v.city,
    countryCode: v.countryCode || null,
    stateCode: v.stateCode || null,
    latitude: typeof v.latitude === "number" ? v.latitude : null,
    longitude: typeof v.longitude === "number" ? v.longitude : null,
    serviceRadiusKm: Number(v.serviceRadiusKm) || 150,
    currency: v.currency || "INR",
    tagline: v.tagline || null,
    websiteUrl: v.websiteUrl || null,
    logoUrl: v.logoUrl || null,
    leadDays: Number(v.leadDays) || 14,
    warrantyYears: Number(v.warrantyYears) || 5,
    rating: Number(v.rating) || 4.5,
    isSponsored: Boolean(v.isSponsored),
    isPartnerFeatured: Boolean(v.isPartnerFeatured),
    partnerTier: v.partnerTier || null,
    knockDownSupported: parsedLog.knockDownSupported !== false,
    sellsRefurbished: Boolean(parsedLog.sellsRefurbished),
    refurbStockCount: Number(parsedLog.refurbStockCount) || 0,
    kycVerified,
    supportsMilestones: parsedLog.supportsMilestones !== false,
    shipsInternationally: Boolean(parsedLog.shipsInternationally ?? v.shipsInternationally ?? parsedLog.knockDownSupported !== false),
    cabin20RateInr: typeof c20?.baseUnitPrice === "number" ? c20.baseUnitPrice : null,
    cabin40RateInr: typeof c40?.baseUnitPrice === "number" ? c40.baseUnitPrice : null,
    serviceAreas: Array.isArray(v.serviceAreas) ? v.serviceAreas : [],
    logisticsConfig: parsedLog,
  };
}

export async function listPublicMakers(limit = 60): Promise<PublicMakerSummary[]> {
  const rows = await prisma.vendorProfile
    .findMany({
      where: { approvalStatus: "APPROVED" },
      orderBy: [{ isPartnerFeatured: "desc" }, { isSponsored: "desc" }, { rating: "desc" }],
      take: limit,
      include: {
        rateCards: {
          where: { elementCode: { in: ["CABIN_20FT", "CABIN_40FT", "__VENDOR_LOGISTICS__"] } },
          select: { elementCode: true, baseUnitPrice: true, attributeModifiersJson: true },
        },
        serviceAreas: {
          select: { countryCode: true, stateCode: true, citySlug: true, cityName: true },
          take: 12,
        },
      },
    })
    .catch(() => []);

  return rows.map(mapVendorRow);
}

export async function getPublicMakerBySlug(slugOrId: string): Promise<PublicMakerSummary | null> {
  const clean = decodeURIComponent(slugOrId).trim();
  if (!clean) return null;

  const direct = await prisma.vendorProfile
    .findFirst({
      where: {
        approvalStatus: "APPROVED",
        OR: [{ slug: clean }, { id: clean }],
      },
      include: {
        rateCards: { select: { elementCode: true, baseUnitPrice: true, attributeModifiersJson: true } },
        serviceAreas: {
          select: { countryCode: true, stateCode: true, citySlug: true, cityName: true },
        },
      },
    })
    .catch(() => null);

  if (direct) return mapVendorRow(direct);

  // Fallback match against derived slug
  const all = await listPublicMakers(150);
  return all.find((m) => m.slug === clean) || null;
}
