import { estimateGlobalRoadDistanceKm, findCountry, haversineGlobalKm } from "@/lib/geo/worldGeo";

export type VendorSortMode =
  | "recommended"
  | "nearby"
  | "price_asc"
  | "price_desc"
  | "quickest";

export type VendorFilterKey =
  | "within_radius"
  | "flat_pack"
  | "refurbished"
  | "warranty_5y"
  | "kyc_verified"
  | "milestones_ok"
  | "export_capable";

export interface BuyerGeoQuery {
  countryCode?: string | null;
  city?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

export interface RankableVendorItem {
  vendorId: string;
  companyName: string;
  city: string;
  countryCode?: string | null;
  rating: number;
  leadDays: number;
  warrantyYears: number;
  normalizedPriceInr: number;
  distanceKm?: number | null;
  inServiceArea?: boolean;
  isLocalCountry?: boolean;
  fulfillmentType?: "DOMESTIC" | "EXPORT";
  knockDownSupported?: boolean;
  sellsRefurbished?: boolean;
  refurbStockCount?: number;
  kycVerified?: boolean;
  supportsMilestones?: boolean;
  shipsInternationally?: boolean;
  isSponsored?: boolean;
  isPartnerFeatured?: boolean;
  sponsoredBidAmt?: number;
}

export function computeVendorDistanceKm(
  buyer: BuyerGeoQuery | undefined,
  vendor: {
    countryCode?: string | null;
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
  }
): number | null {
  const bLat = typeof buyer?.latitude === "number" && Number.isFinite(buyer.latitude) ? buyer.latitude : null;
  const bLng = typeof buyer?.longitude === "number" && Number.isFinite(buyer.longitude) ? buyer.longitude : null;
  const buyerCountry = buyer?.countryCode ? findCountry(buyer.countryCode) : null;

  const refLat = bLat ?? buyerCountry?.lat ?? null;
  const refLng = bLng ?? buyerCountry?.lng ?? null;

  const vLat = typeof vendor.latitude === "number" && Number.isFinite(vendor.latitude) ? vendor.latitude : null;
  const vLng = typeof vendor.longitude === "number" && Number.isFinite(vendor.longitude) ? vendor.longitude : null;
  const vendorCountry = vendor.countryCode ? findCountry(vendor.countryCode) : null;

  const targetLat = vLat ?? vendorCountry?.lat ?? null;
  const targetLng = vLng ?? vendorCountry?.lng ?? null;

  if (refLat === null || refLng === null || targetLat === null || targetLng === null) {
    return null;
  }

  // Check city-name exact match inside same country for short local haul
  if (
    buyer?.city &&
    vendor.city &&
    buyer.city.trim().toLowerCase() === vendor.city.trim().toLowerCase() &&
    (!buyer.countryCode ||
      !vendor.countryCode ||
      buyer.countryCode.toUpperCase() === vendor.countryCode.toUpperCase())
  ) {
    return 25;
  }

  const airKm = haversineGlobalKm(refLat, refLng, targetLat, targetLng);
  if (airKm > 6400) {
    return Math.round(airKm);
  }
  return estimateGlobalRoadDistanceKm(refLat, refLng, targetLat, targetLng);
}

export function estimateTransitDays(distanceKm?: number | null, fulfillmentType?: "DOMESTIC" | "EXPORT"): number {
  if (fulfillmentType === "EXPORT") return 24;
  if (!distanceKm || !Number.isFinite(distanceKm)) return 3;
  if (distanceKm <= 150) return 1;
  if (distanceKm <= 600) return 3;
  if (distanceKm <= 1500) return 5;
  return 8;
}

export function computeRecommendedScore(
  v: RankableVendorItem,
  prefersKnockDown = false
): number {
  let score = 0;
  if (v.isLocalCountry) score += 120;
  if (v.inServiceArea) score += 60;
  if (typeof v.distanceKm === "number" && Number.isFinite(v.distanceKm)) {
    score += Math.max(0, 45 - Math.min(45, v.distanceKm / 40));
  }
  score += Math.min(5, Math.max(0, v.rating || 4)) * 12;
  score += Math.min(10, Math.max(0, v.warrantyYears || 0)) * 3;
  score += Math.max(0, 20 - Math.min(20, v.leadDays || 14));
  if (v.kycVerified) score += 12;
  if (v.supportsMilestones) score += 8;
  if (v.isPartnerFeatured) score += 14;
  if (prefersKnockDown && v.knockDownSupported) score += 16;
  if (v.isSponsored) score += 10 + Math.min(10, (v.sponsoredBidAmt || 0) / 50);
  return score;
}

export function filterAndRankVendors<T extends RankableVendorItem>(
  vendors: T[],
  opts: {
    sortBy: VendorSortMode;
    filters?: VendorFilterKey[];
    prefersKnockDown?: boolean;
  }
): { sorted: T[]; featuredSlot: T | null } {
  const filters = new Set(opts.filters || []);

  const filtered = vendors.filter((v) => {
    if (filters.has("within_radius") && !v.inServiceArea && !v.isLocalCountry) return false;
    if (filters.has("flat_pack") && !v.knockDownSupported) return false;
    if (filters.has("refurbished") && !v.sellsRefurbished) return false;
    if (filters.has("warranty_5y") && (v.warrantyYears || 0) < 5) return false;
    if (filters.has("kyc_verified") && !v.kycVerified) return false;
    if (filters.has("milestones_ok") && !v.supportsMilestones) return false;
    if (filters.has("export_capable") && !v.shipsInternationally) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (opts.sortBy === "nearby") {
      if (Boolean(a.isLocalCountry) !== Boolean(b.isLocalCountry)) {
        return a.isLocalCountry ? -1 : 1;
      }
      if (Boolean(a.inServiceArea) !== Boolean(b.inServiceArea)) {
        return a.inServiceArea ? -1 : 1;
      }
      const distA = typeof a.distanceKm === "number" ? a.distanceKm : 999999;
      const distB = typeof b.distanceKm === "number" ? b.distanceKm : 999999;
      if (distA !== distB) return distA - distB;
      return a.normalizedPriceInr - b.normalizedPriceInr;
    }

    if (opts.sortBy === "price_asc") {
      return a.normalizedPriceInr - b.normalizedPriceInr;
    }

    if (opts.sortBy === "price_desc") {
      return b.normalizedPriceInr - a.normalizedPriceInr;
    }

    if (opts.sortBy === "quickest") {
      const etaA =
        (a.leadDays || 14) +
        estimateTransitDays(a.distanceKm, a.fulfillmentType) -
        (a.refurbStockCount && a.refurbStockCount > 0 ? 3 : 0);
      const etaB =
        (b.leadDays || 14) +
        estimateTransitDays(b.distanceKm, b.fulfillmentType) -
        (b.refurbStockCount && b.refurbStockCount > 0 ? 3 : 0);
      if (etaA !== etaB) return etaA - etaB;
      return (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999);
    }

    // Default: "recommended"
    return (
      computeRecommendedScore(b, opts.prefersKnockDown) -
      computeRecommendedScore(a, opts.prefersKnockDown)
    );
  });

  // Strict explicit sorts do not let sponsored entries hijack order; pick 1 optional separated spotlight.
  const featuredSlot =
    opts.sortBy !== "recommended"
      ? sorted.find((v) => v.isSponsored || v.isPartnerFeatured) || null
      : null;

  return { sorted, featuredSlot };
}
