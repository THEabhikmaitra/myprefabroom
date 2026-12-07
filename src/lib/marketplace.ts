export const MARKETPLACE_LISTING_TYPES = ["READYMADE", "USED", "PRE_DESIGN"] as const;
export type MarketplaceListingType = (typeof MARKETPLACE_LISTING_TYPES)[number];

export const MARKETPLACE_CONDITIONS = ["NEW", "REFURB_READY", "USED_WWT"] as const;
export type MarketplaceCondition = (typeof MARKETPLACE_CONDITIONS)[number];

export const MARKETPLACE_CABIN_FORMATS = [
  "PORTA_CABIN",
  "PREFAB_CONTAINER",
  "MODULAR_OFFICE",
  "KIOSK_GUARD_BOOTH",
  "DUPLEX_CONTAINER",
  "FLAT_PACK_KIT",
] as const;
export type MarketplaceCabinFormat = (typeof MARKETPLACE_CABIN_FORMATS)[number];

export const MARKETPLACE_STATUSES = ["ACTIVE", "PAUSED", "SOLD", "ARCHIVED"] as const;
export type MarketplaceStatus = (typeof MARKETPLACE_STATUSES)[number];

export const LISTING_TYPE_META: Record<
  MarketplaceListingType,
  { label: string; shortLabel: string; badgeClass: string; desc: string }
> = {
  READYMADE: {
    label: "Readymade New",
    shortLabel: "Readymade",
    badgeClass: "bg-emerald-50 border-emerald-300 text-emerald-800",
    desc: "Factory-built ready-to-dispatch new porta cabin or prefab container",
  },
  USED: {
    label: "Used / 2nd Hand",
    shortLabel: "Used",
    badgeClass: "bg-amber-50 border-amber-300 text-amber-800",
    desc: "Pre-owned refurbished or wind-&-watertight used porta cabin or container",
  },
  PRE_DESIGN: {
    label: "Pre-Design 3D",
    shortLabel: "Pre-Design",
    badgeClass: "bg-cyan-50 border-cyan-300 text-cyan-800",
    desc: "Interactive 3D modular cabin blueprint — inspect BOM, remix, or request vendor quotes",
  },
};

export const CONDITION_LABELS: Record<MarketplaceCondition, string> = {
  NEW: "Brand New",
  REFURB_READY: "2nd Hand Refurbished",
  USED_WWT: "Used Shell (WWT)",
};

export const CABIN_FORMAT_LABELS: Record<MarketplaceCabinFormat, string> = {
  PORTA_CABIN: "Porta Cabin",
  PREFAB_CONTAINER: "Prefab Container",
  MODULAR_OFFICE: "Modular Site Office",
  KIOSK_GUARD_BOOTH: "Guard / Kiosk Cabin",
  DUPLEX_CONTAINER: "2-Story Container",
  FLAT_PACK_KIT: "Flat-Pack Knock-Down Kit",
};

export function normalizeListingType(val: unknown): MarketplaceListingType | null {
  const s = String(val || "").trim().toUpperCase();
  return (MARKETPLACE_LISTING_TYPES as readonly string[]).includes(s)
    ? (s as MarketplaceListingType)
    : null;
}

export function normalizeCondition(
  val: unknown,
  listingType: MarketplaceListingType
): MarketplaceCondition {
  const s = String(val || "").trim().toUpperCase();
  if ((MARKETPLACE_CONDITIONS as readonly string[]).includes(s)) {
    if (listingType === "USED" && s === "NEW") return "REFURB_READY";
    if (listingType === "READYMADE" && s !== "NEW") return "NEW";
    return s as MarketplaceCondition;
  }
  return listingType === "USED" ? "REFURB_READY" : "NEW";
}

export function normalizeCabinFormat(val: unknown): MarketplaceCabinFormat {
  const s = String(val || "").trim().toUpperCase();
  return (MARKETPLACE_CABIN_FORMATS as readonly string[]).includes(s)
    ? (s as MarketplaceCabinFormat)
    : "PORTA_CABIN";
}

export function normalizeMarketplaceStatus(val: unknown): MarketplaceStatus {
  const s = String(val || "").trim().toUpperCase();
  return (MARKETPLACE_STATUSES as readonly string[]).includes(s)
    ? (s as MarketplaceStatus)
    : "ACTIVE";
}

export function canRoleCreateListingType(params: {
  role: string;
  listingType: string;
  vendorId?: string | null;
  vendorApprovalStatus?: string | null;
}): { allowed: boolean; forcedStatus?: MarketplaceStatus; reason?: string } {
  const lt = normalizeListingType(params.listingType);
  if (!lt) {
    return { allowed: false, reason: "Invalid listing type. Must be READYMADE, USED, or PRE_DESIGN." };
  }

  const role = String(params.role || "").trim().toUpperCase();
  if (role === "ADMIN") {
    return { allowed: true };
  }

  if (role === "VENDOR") {
    if (!params.vendorId) {
      return { allowed: false, reason: "Complete Vendor Portal profile before publishing vendor listings." };
    }
    if (lt === "READYMADE" && params.vendorApprovalStatus !== "APPROVED") {
      return {
        allowed: true,
        forcedStatus: "PAUSED",
        reason: "Vendor account pending admin approval; listing saved as PAUSED until approved.",
      };
    }
    return { allowed: true };
  }

  if (role === "BUYER") {
    if (lt === "READYMADE") {
      return {
        allowed: false,
        reason:
          "Normal users can only add Used or Pre-Design listings. Ready-Made New units require a Verified Vendor account.",
      };
    }
    return { allowed: true };
  }

  return { allowed: false, reason: "Unauthorized account role." };
}

export function slugifyMarketplaceTitle(title: string): string {
  const base = String(title || "porta-cabin")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 48);
  const rand = Math.random().toString(36).slice(2, 7);
  return `${base || "porta-cabin"}-${rand}`;
}

export function parsePhotosJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((u) => String(u || "").trim())
      .filter((u) => u.startsWith("/uploads/") || /^https?:\/\//i.test(u))
      .slice(0, 8);
  } catch {
    return [];
  }
}

export function sanitizePhotoList(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((u) => String(u || "").trim())
    .filter((u) => u.startsWith("/uploads/") || /^https?:\/\//i.test(u))
    .slice(0, 8);
}

export interface MarketplaceSpecs {
  wallInsulation?: string;
  frameMaterial?: string;
  ageYears?: number;
  flooring?: string;
  electricalReady?: boolean;
  plumbingReady?: boolean;
  craneHooks?: boolean;
  notes?: string;
}

export function parseSpecsJson(raw: string | null | undefined): MarketplaceSpecs {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as MarketplaceSpecs) : {};
  } catch {
    return {};
  }
}
