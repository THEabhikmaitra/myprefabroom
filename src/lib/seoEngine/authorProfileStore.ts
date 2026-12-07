import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import { generateWithBestLlm } from "./llmRouter";
import {
  clearGuideReaderCache,
  buildSchemaJsonLd,
  getGuidesStorageDir,
  listPublishedGuideSummaries,
  type PublishedGuideSummary,
} from "./guideReader";
import { AUTHOR_PROFILES, resolveAuthorProfile, resolveReviewerProfile } from "./authorsCatalog";
import { LlmRuntimeConfig } from "./types";
import {
  CountryAuthorReviewerRecord,
  SeoProfileRoleType,
  generateAllCountryAuthorReviewerDefaults,
  normalizeGeoToCountryCode,
} from "./countryDeskGenerator";

const PROFILE_CACHE_TTL_MS = 60_000;
let _cache: { expiresAt: number; profiles: CountryAuthorReviewerRecord[] } | null = null;
let _inFlight: Promise<CountryAuthorReviewerRecord[]> | null = null;

export function clearAuthorProfileStoreCache(): void {
  _cache = null;
  _inFlight = null;
}

function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map((x) => String(x).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function dbRowToRecord(row: any): CountryAuthorReviewerRecord {
  return {
    id: row.id,
    slug: String(row.slug),
    profileType: row.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR",
    countryCode: String(row.countryCode || "GLOBAL").toUpperCase(),
    countryName: String(row.countryName || "Global"),
    name: String(row.name),
    role: String(row.role),
    credentials: String(row.credentials || ""),
    licenseNumber: row.licenseNumber ? String(row.licenseNumber) : null,
    bio: String(row.bio || ""),
    climateCodeFocus: String(row.climateCodeFocus || ""),
    specialties: safeJsonArray(row.specialtiesJson),
    localCodes: safeJsonArray(row.localCodesJson),
    verificationScope: String(row.verificationScope || ""),
    avatarUrl: String(row.avatarUrl || `/api/authors/avatar/${row.slug}`),
    sameAs: safeJsonArray(row.sameAsJson),
    isVerifiedHuman: Boolean(row.isVerifiedHuman),
    isActive: row.isActive !== false,
  };
}

export async function listMergedAuthorReviewerProfiles(): Promise<CountryAuthorReviewerRecord[]> {
  const now = Date.now();
  if (_cache && _cache.expiresAt > now) {
    return _cache.profiles;
  }
  if (_inFlight) return _inFlight;

  _inFlight = (async () => {
    const defaults = generateAllCountryAuthorReviewerDefaults();
    const byKey = new Map<string, CountryAuthorReviewerRecord>();
    for (const def of defaults) {
      byKey.set(`${def.countryCode}::${def.profileType}`, def);
    }

    try {
      const rows = await prisma.seoAuthorProfile.findMany({
        where: { isActive: true },
        orderBy: [{ countryCode: "asc" }, { profileType: "asc" }],
      });
      for (const row of rows) {
        const rec = dbRowToRecord(row);
        byKey.set(`${rec.countryCode}::${rec.profileType}`, rec);
      }
    } catch {
      // Static build / pre-migration / test mocks fall back cleanly to deterministic defaults
    }

    const merged = Array.from(byKey.values());
    _cache = { expiresAt: Date.now() + PROFILE_CACHE_TTL_MS, profiles: merged };
    return merged;
  })();

  try {
    return await _inFlight;
  } finally {
    _inFlight = null;
  }
}

export async function getCountryProfilePair(countryCode: string): Promise<{
  countryCode: string;
  author: CountryAuthorReviewerRecord;
  reviewer: CountryAuthorReviewerRecord;
}> {
  const cc = normalizeGeoToCountryCode(countryCode);
  const all = await listMergedAuthorReviewerProfiles();
  const fallbackAuthor = all.find((p) => p.countryCode === "GLOBAL" && p.profileType === "AUTHOR") || all[0];
  const fallbackReviewer = all.find((p) => p.countryCode === "GLOBAL" && p.profileType === "REVIEWER") || all[1];
  return {
    countryCode: cc,
    author: all.find((p) => p.countryCode === cc && p.profileType === "AUTHOR") || fallbackAuthor,
    reviewer: all.find((p) => p.countryCode === cc && p.profileType === "REVIEWER") || fallbackReviewer,
  };
}

export async function resolveProfileForGeoAsync(
  targetGeo?: string | null,
  profileType: SeoProfileRoleType = "AUTHOR"
): Promise<CountryAuthorReviewerRecord> {
  const cc = normalizeGeoToCountryCode(targetGeo);
  const all = await listMergedAuthorReviewerProfiles();
  return (
    all.find((p) => p.countryCode === cc && p.profileType === profileType) ||
    all.find((p) => p.countryCode === "GLOBAL" && p.profileType === profileType) ||
    all[0]
  );
}

export async function getProfileBySlugAsync(
  slug: string,
  expectedType?: SeoProfileRoleType
): Promise<CountryAuthorReviewerRecord | null> {
  const clean = String(slug || "").trim().toLowerCase();
  if (!clean) return null;
  const all = await listMergedAuthorReviewerProfiles();
  if (expectedType) {
    const exactTyped = all.find((p) => p.slug.toLowerCase() === clean && p.profileType === expectedType);
    if (exactTyped) return exactTyped;
  }
  return all.find((p) => p.slug.toLowerCase() === clean) || null;
}

export async function seedAllCountryProfilesToDb(overwriteExisting = false): Promise<{
  totalDefaults: number;
  insertedCount: number;
  updatedCount: number;
}> {
  const defaults = generateAllCountryAuthorReviewerDefaults();
  const existing = await prisma.seoAuthorProfile.findMany({
    select: { id: true, countryCode: true, profileType: true },
  });
  const existingKey = new Set(existing.map((r) => `${r.countryCode}::${r.profileType}`));

  let insertedCount = 0;
  let updatedCount = 0;

  const CHUNK = 40;
  for (let i = 0; i < defaults.length; i += CHUNK) {
    const slice = defaults.slice(i, i + CHUNK);
    await Promise.all(
      slice.map(async (p) => {
        const key = `${p.countryCode}::${p.profileType}`;
        const exists = existingKey.has(key);
        if (exists && !overwriteExisting) return;

        const payload = {
          slug: p.slug,
          profileType: p.profileType,
          countryCode: p.countryCode,
          countryName: p.countryName,
          name: p.name,
          role: p.role,
          credentials: p.credentials,
          licenseNumber: p.licenseNumber,
          bio: p.bio,
          climateCodeFocus: p.climateCodeFocus,
          specialtiesJson: JSON.stringify(p.specialties),
          localCodesJson: JSON.stringify(p.localCodes),
          verificationScope: p.verificationScope,
          avatarUrl: p.avatarUrl,
          sameAsJson: JSON.stringify(p.sameAs),
          isVerifiedHuman: p.isVerifiedHuman,
          isActive: p.isActive,
        };

        if (exists) {
          await prisma.seoAuthorProfile.update({
            where: {
              countryCode_profileType: {
                countryCode: p.countryCode,
                profileType: p.profileType,
              },
            },
            data: payload,
          });
          updatedCount++;
        } else {
          await prisma.seoAuthorProfile.create({ data: payload });
          insertedCount++;
        }
      })
    );
  }

  clearAuthorProfileStoreCache();
  return { totalDefaults: defaults.length, insertedCount, updatedCount };
}

export async function upsertAuthorReviewerProfile(input: {
  countryCode: string;
  profileType: SeoProfileRoleType;
  slug?: string;
  countryName?: string;
  name: string;
  role: string;
  credentials: string;
  licenseNumber?: string | null;
  bio: string;
  climateCodeFocus?: string;
  specialties?: string[];
  localCodes?: string[];
  verificationScope: string;
  avatarUrl?: string;
  sameAs?: string[];
  isVerifiedHuman?: boolean;
  isActive?: boolean;
}): Promise<CountryAuthorReviewerRecord> {
  const cc = normalizeGeoToCountryCode(input.countryCode);
  const type: SeoProfileRoleType = input.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR";
  const allDefaults = generateAllCountryAuthorReviewerDefaults();
  const def = allDefaults.find((p) => p.countryCode === cc && p.profileType === type);

  const cleanSlug =
    String(input.slug || def?.slug || `${input.name}-${cc}-${type === "REVIEWER" ? "rev" : "auth"}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || `desk-${cc.toLowerCase()}-${type.toLowerCase()}`;

  const saved = await prisma.seoAuthorProfile.upsert({
    where: {
      countryCode_profileType: {
        countryCode: cc,
        profileType: type,
      },
    },
    create: {
      slug: cleanSlug,
      profileType: type,
      countryCode: cc,
      countryName: input.countryName || def?.countryName || cc,
      name: input.name.trim(),
      role: input.role.trim(),
      credentials: input.credentials.trim(),
      licenseNumber: input.licenseNumber?.trim() || null,
      bio: input.bio.trim(),
      climateCodeFocus: (input.climateCodeFocus ?? def?.climateCodeFocus ?? "").trim(),
      specialtiesJson: JSON.stringify(input.specialties || def?.specialties || []),
      localCodesJson: JSON.stringify(input.localCodes || def?.localCodes || []),
      verificationScope: input.verificationScope.trim(),
      avatarUrl: input.avatarUrl?.trim() || def?.avatarUrl || `/api/authors/avatar/${cleanSlug}`,
      sameAsJson: JSON.stringify(input.sameAs || []),
      isVerifiedHuman: Boolean(input.isVerifiedHuman),
      isActive: input.isActive !== false,
    },
    update: {
      slug: cleanSlug,
      countryName: input.countryName || def?.countryName || cc,
      name: input.name.trim(),
      role: input.role.trim(),
      credentials: input.credentials.trim(),
      licenseNumber: input.licenseNumber !== undefined ? input.licenseNumber?.trim() || null : undefined,
      bio: input.bio.trim(),
      climateCodeFocus: input.climateCodeFocus !== undefined ? input.climateCodeFocus.trim() : undefined,
      specialtiesJson: input.specialties ? JSON.stringify(input.specialties) : undefined,
      localCodesJson: input.localCodes ? JSON.stringify(input.localCodes) : undefined,
      verificationScope: input.verificationScope.trim(),
      avatarUrl: input.avatarUrl?.trim() || `/api/authors/avatar/${cleanSlug}`,
      sameAsJson: input.sameAs ? JSON.stringify(input.sameAs) : undefined,
      isVerifiedHuman: input.isVerifiedHuman !== undefined ? Boolean(input.isVerifiedHuman) : undefined,
      isActive: input.isActive !== undefined ? Boolean(input.isActive) : undefined,
    },
  });

  clearAuthorProfileStoreCache();
  return dbRowToRecord(saved);
}

export async function aiEnrichCountryProfileBio(params: {
  countryCode: string;
  profileType: SeoProfileRoleType;
  llmConfig?: LlmRuntimeConfig;
}): Promise<{ profile: CountryAuthorReviewerRecord; engineUsed: string }> {
  const cc = normalizeGeoToCountryCode(params.countryCode);
  const type: SeoProfileRoleType = params.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR";
  const all = await listMergedAuthorReviewerProfiles();
  const current =
    all.find((p) => p.countryCode === cc && p.profileType === type) ||
    all.find((p) => p.countryCode === "GLOBAL" && p.profileType === type)!;

  const sys = `You are a Chief Editorial Director writing a genuinely helpful E-E-A-T bio for a MyPrefabRoom modular construction & porta-cabin ${type.toLowerCase()} covering ${current.countryName} (${cc}). Return strict JSON ONLY:
{"role":"concise professional title","credentials":"verified credential & code summary","bio":"3 concise paragraphs (~130 words) covering local climate thermal panels, wind/seismic/foundation anchoring, crane vs knock-down freight, and local building permits in ${current.countryName}","verificationScope":"45-60 word transparent editorial/audit methodology statement","specialties":["spec 1","spec 2","spec 3"],"localCodes":["code 1","code 2","code 3"]}`;

  const user = `Persona: ${current.name} (${type})
Country: ${current.countryName} (${cc})
Current Focus: ${current.climateCodeFocus}
Existing Local Codes: ${current.localCodes.join(" | ")}
Existing Bio Draft:
${current.bio}`;

  const res = await generateWithBestLlm(sys, user, params.llmConfig, { jsonMode: true });
  if (!res.ok) {
    return { profile: current, engineUsed: res.engineUsed };
  }

  try {
    const clean = res.text.replace(/```json/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(clean);
    const updated = await upsertAuthorReviewerProfile({
      countryCode: cc,
      profileType: type,
      slug: current.slug,
      countryName: current.countryName,
      name: current.name,
      role: typeof parsed.role === "string" && parsed.role.trim() ? parsed.role : current.role,
      credentials:
        typeof parsed.credentials === "string" && parsed.credentials.trim()
          ? parsed.credentials
          : current.credentials,
      licenseNumber: current.licenseNumber,
      bio: typeof parsed.bio === "string" && parsed.bio.trim().length > 60 ? parsed.bio : current.bio,
      climateCodeFocus: current.climateCodeFocus,
      specialties: Array.isArray(parsed.specialties) && parsed.specialties.length >= 2
        ? parsed.specialties.map(String)
        : current.specialties,
      localCodes: Array.isArray(parsed.localCodes) && parsed.localCodes.length >= 2
        ? parsed.localCodes.map(String)
        : current.localCodes,
      verificationScope:
        typeof parsed.verificationScope === "string" && parsed.verificationScope.trim().length > 25
          ? parsed.verificationScope
          : current.verificationScope,
      avatarUrl: current.avatarUrl,
      sameAs: current.sameAs,
      isVerifiedHuman: current.isVerifiedHuman,
      isActive: true,
    });
    return { profile: updated, engineUsed: res.engineUsed };
  } catch {
    return { profile: current, engineUsed: res.engineUsed };
  }
}

export async function backfillGuidesAttributionByGeo(): Promise<{
  updatedDbCount: number;
  updatedFileCount: number;
  byCountry: Record<string, number>;
}> {
  const allProfiles = await listMergedAuthorReviewerProfiles();
  const pickPair = (geo?: string | null) => {
    const cc = normalizeGeoToCountryCode(geo);
    const author =
      allProfiles.find((p) => p.countryCode === cc && p.profileType === "AUTHOR") ||
      allProfiles.find((p) => p.countryCode === "GLOBAL" && p.profileType === "AUTHOR")!;
    const reviewer =
      allProfiles.find((p) => p.countryCode === cc && p.profileType === "REVIEWER") ||
      allProfiles.find((p) => p.countryCode === "GLOBAL" && p.profileType === "REVIEWER")!;
    return { cc, author, reviewer };
  };

  const byCountry: Record<string, number> = {};
  let updatedDbCount = 0;

  const posts = await prisma.seoPost.findMany({
    select: {
      id: true,
      slug: true,
      targetGeo: true,
      reviewerName: true,
      status: true,
    },
  });

  const DB_CHUNK = 25;
  for (let i = 0; i < posts.length; i += DB_CHUNK) {
    const batch = posts.slice(i, i + DB_CHUNK);
    await Promise.all(
      batch.map(async (post) => {
        const { cc, author, reviewer } = pickPair(post.targetGeo);
        const assignReviewer = Boolean(post.reviewerName) || post.status === "PUBLISHED" || post.status === "CONSOLIDATED";
        await prisma.seoPost.update({
          where: { id: post.id },
          data: {
            authorName: author.name,
            authorRole: author.role,
            authorSlug: author.slug,
            ...(assignReviewer
              ? {
                  reviewerName: reviewer.name,
                  reviewerCreds: reviewer.credentials,
                  reviewerSlug: reviewer.slug,
                }
              : {}),
          },
        });
        updatedDbCount++;
        byCountry[cc] = (byCountry[cc] || 0) + 1;
      })
    );
  }

  let updatedFileCount = 0;
  try {
    const dir = getGuidesStorageDir();
    if (fs.existsSync(dir)) {
      const files = (await fs.promises.readdir(dir)).filter((f) => f.endsWith(".json"));
      const FILE_CHUNK = 32;
      for (let i = 0; i < files.length; i += FILE_CHUNK) {
        const chunk = files.slice(i, i + FILE_CHUNK);
        await Promise.all(
          chunk.map(async (fname) => {
            const fullPath = path.join(dir, fname);
            try {
              const raw = await fs.promises.readFile(fullPath, "utf8");
              const bundle = JSON.parse(raw);
              const { author, reviewer } = pickPair(bundle.targetGeo);
              bundle.authorName = author.name;
              bundle.authorRole = author.role;
              bundle.authorSlug = author.slug;
              bundle.reviewerName = reviewer.name;
              bundle.reviewerCreds = reviewer.credentials;
              bundle.reviewerSlug = reviewer.slug;
              bundle.schemaJsonLd = buildSchemaJsonLd({
                slug: bundle.slug,
                title: bundle.title,
                metaDesc: bundle.metaDesc,
                keyword: bundle.keyword,
                targetGeo: bundle.targetGeo,
                authorName: bundle.authorName,
                authorRole: bundle.authorRole,
                authorSlug: bundle.authorSlug,
                reviewerName: bundle.reviewerName,
                reviewerCreds: bundle.reviewerCreds,
                reviewerSlug: bundle.reviewerSlug,
                reviewedAt: bundle.reviewedAt || null,
                faqs: bundle.faqs || [],
                sections: bundle.sections || [],
                vendors: bundle.vendors || [],
                guideImages: bundle.guideImages || [],
                citations: bundle.citations || [],
                linkedPresetCode: bundle.linkedPresetCode || null,
                video: bundle.video || null,
                wordCount: Number(bundle.wordCount || 2000),
                updatedAt: bundle.pushedLiveAt || bundle.reviewedAt || undefined,
              });
              await fs.promises.writeFile(fullPath, JSON.stringify(bundle, null, 2), "utf8");
              updatedFileCount++;
            } catch {
              // ignore malformed file
            }
          })
        );
      }
    }
  } catch {
    // ignore fs errors if read-only
  }

  clearGuideReaderCache();
  return { updatedDbCount, updatedFileCount, byCountry };
}

export interface DirectoryArchiveProfileItem extends CountryAuthorReviewerRecord {
  guideCount: number;
  countryGuideCount: number;
}

export async function getArchiveProfilesWithCounts(
  mode: SeoProfileRoleType
): Promise<DirectoryArchiveProfileItem[]> {
  const [allProfiles, summaries] = await Promise.all([
    listMergedAuthorReviewerProfiles(),
    listPublishedGuideSummaries().catch(() => [] as PublishedGuideSummary[]),
  ]);

  const byPersonCount = new Map<string, number>();
  const byCountryCount = new Map<string, number>();

  for (const g of summaries) {
    const cc = normalizeGeoToCountryCode(g.targetGeo);
    byCountryCount.set(cc, (byCountryCount.get(cc) || 0) + 1);
    const keySlug = mode === "REVIEWER" ? g.reviewerSlug : g.authorSlug;
    const keyName = mode === "REVIEWER" ? g.reviewerName : g.authorName;
    if (keySlug) {
      byPersonCount.set(keySlug.toLowerCase(), (byPersonCount.get(keySlug.toLowerCase()) || 0) + 1);
    }
    if (keyName) {
      byPersonCount.set(keyName.toLowerCase(), (byPersonCount.get(keyName.toLowerCase()) || 0) + 1);
    }
  }

  return allProfiles
    .filter((p) => p.profileType === mode)
    .map((p) => ({
      ...p,
      guideCount: Math.max(
        byPersonCount.get(p.slug.toLowerCase()) || 0,
        byPersonCount.get(p.name.toLowerCase()) || 0
      ),
      countryGuideCount: byCountryCount.get(p.countryCode) || 0,
    }))
    .sort((a, b) => {
      if (b.guideCount !== a.guideCount) return b.guideCount - a.guideCount;
      if (a.countryCode === "GLOBAL") return -1;
      if (b.countryCode === "GLOBAL") return 1;
      return a.countryName.localeCompare(b.countryName);
    });
}

export async function getProfileDetailWithMatches(slug: string): Promise<{
  profile: CountryAuthorReviewerRecord | null;
  pairedCounterpart: CountryAuthorReviewerRecord | null;
  matchedGuides: PublishedGuideSummary[];
}> {
  const clean = String(slug || "").trim().toLowerCase();
  const [allProfiles, summaries] = await Promise.all([
    listMergedAuthorReviewerProfiles(),
    listPublishedGuideSummaries().catch(() => [] as PublishedGuideSummary[]),
  ]);

  let profile = allProfiles.find((p) => p.slug.toLowerCase() === clean) || null;
  if (!profile) {
    const legacy = AUTHOR_PROFILES.find((a) => a.slug.toLowerCase() === clean);
    if (legacy) {
      profile = {
        slug: legacy.slug,
        profileType: legacy.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR",
        countryCode: legacy.countryCode || "GLOBAL",
        countryName: legacy.countryName || "Global / International Markets",
        name: legacy.name,
        role: legacy.role,
        credentials: legacy.credentials,
        licenseNumber: legacy.licenseNumber || null,
        bio: legacy.bio,
        climateCodeFocus: legacy.climateCodeFocus || "Multi-Climate Global Reference",
        specialties: legacy.specialties,
        localCodes: legacy.localCodes || [],
        verificationScope: legacy.verificationScope,
        avatarUrl: legacy.avatarUrl,
        sameAs: legacy.sameAs || [],
        isVerifiedHuman: Boolean(legacy.isVerifiedHuman),
        isActive: true,
      };
    }
  }

  if (!profile) {
    return { profile: null, pairedCounterpart: null, matchedGuides: [] };
  }

  const counterpartType: SeoProfileRoleType =
    profile.profileType === "REVIEWER" ? "AUTHOR" : "REVIEWER";
  const pairedCounterpart =
    allProfiles.find(
      (p) => p.countryCode === profile!.countryCode && p.profileType === counterpartType
    ) ||
    allProfiles.find(
      (p) => p.countryCode === "GLOBAL" && p.profileType === counterpartType
    ) ||
    null;

  const isRev = profile.profileType === "REVIEWER";
  const matchedGuides = summaries
    .filter((g) => {
      if (isRev) {
        if (!g.reviewerName && !g.reviewerSlug) return false;
        const resolved = resolveReviewerProfile(g.reviewerSlug || g.reviewerName, g.targetGeo);
        return (
          resolved.slug.toLowerCase() === profile!.slug.toLowerCase() ||
          String(g.reviewerName || "").toLowerCase() === profile!.name.toLowerCase()
        );
      }
      const resolved = resolveAuthorProfile(g.authorSlug || g.authorName, g.targetGeo);
      return (
        resolved.slug.toLowerCase() === profile!.slug.toLowerCase() ||
        String(g.authorName || "").toLowerCase() === profile!.name.toLowerCase()
      );
    })
    .slice(0, 24);

  return { profile, pairedCounterpart, matchedGuides };
}

