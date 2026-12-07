import {
  CountryAuthorReviewerRecord,
  SeoProfileRoleType,
  generateAllCountryAuthorReviewerDefaults,
  normalizeGeoToCountryCode,
} from "./countryDeskGenerator";

export interface AuthorProfileEntry {
  slug: string;
  profileType?: SeoProfileRoleType;
  countryCode?: string;
  countryName?: string;
  name: string;
  role: string;
  credentials: string;
  licenseNumber?: string | null;
  climateCodeFocus?: string;
  avatarUrl: string;
  bio: string;
  specialties: string[];
  localCodes?: string[];
  verificationScope: string;
  sameAs?: string[];
  isVerifiedHuman?: boolean;
}

export const AUTHOR_PROFILES: AuthorProfileEntry[] = [
  {
    slug: "arjun-mehta",
    profileType: "AUTHOR",
    countryCode: "GLOBAL",
    countryName: "Global / International Markets",
    name: "Arjun Mehta",
    role: "Modular Construction Specialist & 3D Design Lead",
    credentials: "B.Arch • Global Prefab BOM, Crane Reach & Cross-Market Specs",
    avatarUrl: "/authors/arjun-mehta.svg",
    bio: "Leads MyPrefabRoom 3D configurator geometry, BOM bill-of-materials parameterization, and modular shipping/crane access modeling across residential backyard ADUs, rooftop studios, and commercial portacabins worldwide.",
    specialties: [
      "3D modular floorplan geometry & USDZ/GLB twin specs",
      "Multi-currency container BOM & freight benchmarking",
      "Crane reach vs bolted knock-down flat-pack delivery",
    ],
    verificationScope:
      "Authors structural layout comparisons and cost breakdowns grounded against active manufacturer rate cards under human editorial review.",
    isVerifiedHuman: true,
  },
  {
    slug: "priya-nair",
    profileType: "REVIEWER",
    countryCode: "GLOBAL",
    countryName: "Global / International Markets",
    name: "Dr. Priya Nair",
    role: "Principal Structural & Modular Engineering Reviewer",
    credentials: "Ph.D. Structural Engineering • IS 800, Eurocode 3 & IRC Cross-Audit",
    licenseNumber: "REG-INTL-STR-041",
    avatarUrl: "/authors/priya-nair.svg",
    bio: "Consults on cold-formed steel frame gauge calculations, live-load terrace limits, seismic/wind hold-downs, and PUF/Rockwool thermal envelope methodology used across MyPrefabRoom buyer standards.",
    specialties: [
      "Cold-formed HSS & ISO container chassis load paths",
      "Wind uplift, seismic bolting & terrace dead-load checks",
      "Cross-jurisdiction code alignment & YMYL risk disclaimers",
    ],
    verificationScope:
      "Audits core engineering methodology, calculation formulas, and cross-market buyer articles; local municipal PE stamping remains required before site fabrication.",
    isVerifiedHuman: true,
  },
  {
    slug: "myprefabroom-editorial",
    profileType: "AUTHOR",
    countryCode: "GLOBAL",
    countryName: "Global / International Markets",
    name: "MyPrefabRoom Editorial & Engineering Team",
    role: "AI-Assisted Technical Content & Rate-Card Verification Desk",
    credentials: "Automated Catalog Grounding + Human Editorial Review Workflow",
    avatarUrl: "/authors/arjun-mehta.svg",
    bio: "Compiles structured buyer guides by grounding large language model drafting directly against MyPrefabRoom's live PostgreSQL manufacturer rate-card tables, logistics formulas, and public government building code links.",
    specialties: [
      "Structured pricing & freight breakdowns",
      "Cross-country permit & tax lookup tables",
      "Interactive 3D preset schematic integration",
    ],
    verificationScope:
      "Transparency notice: Guides authored with AI drafting assistance undergo deterministic catalog grounding, deduplicated code citation checks, and human editorial review before final publishing.",
    isVerifiedHuman: true,
  },
];

export function getAllCountryProfilesSync(): CountryAuthorReviewerRecord[] {
  return generateAllCountryAuthorReviewerDefaults();
}

export function resolveProfileForGeoSync(
  geo?: string | null,
  profileType: SeoProfileRoleType = "AUTHOR"
): CountryAuthorReviewerRecord {
  const cc = normalizeGeoToCountryCode(geo);
  const all = generateAllCountryAuthorReviewerDefaults();
  return (
    all.find((p) => p.countryCode === cc && p.profileType === profileType) ||
    all.find((p) => p.countryCode === "GLOBAL" && p.profileType === profileType) ||
    all[0]
  );
}

export function resolveAuthorProfile(nameOrSlug?: string | null, targetGeo?: string | null): AuthorProfileEntry {
  const raw = String(nameOrSlug || "").trim().toLowerCase();
  if (!raw && targetGeo) {
    return resolveProfileForGeoSync(targetGeo, "AUTHOR");
  }
  if (raw.includes("priya") || raw.includes("nair")) {
    return AUTHOR_PROFILES[1];
  }
  if (raw.includes("editorial") || raw.includes("team")) {
    return AUTHOR_PROFILES[2];
  }
  if (!raw || raw.includes("arjun") || raw.includes("mehta")) {
    return AUTHOR_PROFILES[0];
  }
  const all = generateAllCountryAuthorReviewerDefaults();
  const matched =
    all.find(
      (p) =>
        p.slug.toLowerCase() === raw ||
        p.name.toLowerCase() === raw
    ) || null;
  if (matched) return matched;
  if (targetGeo) return resolveProfileForGeoSync(targetGeo, "AUTHOR");
  return AUTHOR_PROFILES[0];
}

export function resolveReviewerProfile(nameOrSlug?: string | null, targetGeo?: string | null): AuthorProfileEntry {
  const raw = String(nameOrSlug || "").trim().toLowerCase();
  if (raw.includes("priya") || raw.includes("nair")) {
    return AUTHOR_PROFILES[1];
  }
  const all = generateAllCountryAuthorReviewerDefaults();
  if (raw) {
    const matched =
      all.find(
        (p) =>
          (p.slug.toLowerCase() === raw || p.name.toLowerCase() === raw) &&
          p.profileType === "REVIEWER"
      ) ||
      all.find((p) => p.slug.toLowerCase() === raw || p.name.toLowerCase() === raw);
    if (matched) return matched;
  }
  if (targetGeo) return resolveProfileForGeoSync(targetGeo, "REVIEWER");
  return AUTHOR_PROFILES[1];
}

export function getAuthorProfileBySlug(slug: string): AuthorProfileEntry | null {
  const clean = String(slug || "").trim().toLowerCase();
  if (!clean) return null;
  const legacy = AUTHOR_PROFILES.find((a) => a.slug === clean);
  if (legacy) return legacy;
  return generateAllCountryAuthorReviewerDefaults().find((a) => a.slug === clean) || null;
}

export function getReviewerProfileBySlug(slug: string): CountryAuthorReviewerRecord | null {
  const clean = String(slug || "").trim().toLowerCase();
  if (!clean) return null;
  return (
    generateAllCountryAuthorReviewerDefaults().find(
      (a) => a.slug === clean && a.profileType === "REVIEWER"
    ) || null
  );
}

export function getAuthorUrl(
  nameOrSlug?: string | null,
  siteUrl?: string,
  targetGeo?: string | null
): string {
  const prof = resolveAuthorProfile(nameOrSlug, targetGeo);
  const basePath = `/authors/${prof.slug}`;
  return siteUrl ? `${siteUrl.replace(/\/$/, "")}${basePath}` : basePath;
}

export function getReviewerUrl(
  nameOrSlug?: string | null,
  siteUrl?: string,
  targetGeo?: string | null
): string {
  const prof = resolveReviewerProfile(nameOrSlug, targetGeo);
  const basePath = `/reviewers/${prof.slug}`;
  return siteUrl ? `${siteUrl.replace(/\/$/, "")}${basePath}` : basePath;
}
