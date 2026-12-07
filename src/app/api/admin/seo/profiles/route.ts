import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole, logAdminAction } from "@/lib/authGuard";
import {
  aiEnrichCountryProfileBio,
  backfillGuidesAttributionByGeo,
  clearAuthorProfileStoreCache,
  listMergedAuthorReviewerProfiles,
  resolveProfileForGeoAsync,
  seedAllCountryProfilesToDb,
  upsertAuthorReviewerProfile,
} from "@/lib/seoEngine/authorProfileStore";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { normalizeGeoToCountryCode, SeoProfileRoleType } from "@/lib/seoEngine/countryDeskGenerator";

export async function GET(req: NextRequest) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const roleFilter = (url.searchParams.get("profileType") || "ALL").toUpperCase();
    const countryFilter = (url.searchParams.get("countryCode") || "").trim().toUpperCase();
    const onlyWithGuides = url.searchParams.get("onlyWithGuides") === "true";
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize") || 40)));

    const [allProfiles, dbCount, summaries] = await Promise.all([
      listMergedAuthorReviewerProfiles(),
      prisma.seoAuthorProfile.count().catch(() => 0),
      listPublishedGuideSummaries().catch(() => []),
    ]);

    const guideCountsByCountry = new Map<string, number>();
    const guideCountsByPerson = new Map<string, number>();
    for (const g of summaries) {
      const cc = normalizeGeoToCountryCode(g.targetGeo);
      guideCountsByCountry.set(cc, (guideCountsByCountry.get(cc) || 0) + 1);
      if (g.authorSlug) {
        guideCountsByPerson.set(g.authorSlug.toLowerCase(), (guideCountsByPerson.get(g.authorSlug.toLowerCase()) || 0) + 1);
      }
      if (g.authorName) {
        guideCountsByPerson.set(g.authorName.toLowerCase(), (guideCountsByPerson.get(g.authorName.toLowerCase()) || 0) + 1);
      }
      if (g.reviewerSlug) {
        guideCountsByPerson.set(g.reviewerSlug.toLowerCase(), (guideCountsByPerson.get(g.reviewerSlug.toLowerCase()) || 0) + 1);
      }
      if (g.reviewerName) {
        guideCountsByPerson.set(g.reviewerName.toLowerCase(), (guideCountsByPerson.get(g.reviewerName.toLowerCase()) || 0) + 1);
      }
    }

    let filtered = allProfiles.map((p) => {
      const byPerson = Math.max(
        guideCountsByPerson.get(p.slug.toLowerCase()) || 0,
        guideCountsByPerson.get(p.name.toLowerCase()) || 0
      );
      const countryGuides = guideCountsByCountry.get(p.countryCode) || 0;
      return {
        ...p,
        inDatabase: Boolean(p.id),
        guideCount: byPerson,
        countryGuideCount: countryGuides,
      };
    });

    if (roleFilter === "AUTHOR" || roleFilter === "REVIEWER") {
      filtered = filtered.filter((p) => p.profileType === roleFilter);
    }
    if (countryFilter && countryFilter !== "ALL") {
      filtered = filtered.filter((p) => p.countryCode === normalizeGeoToCountryCode(countryFilter));
    }
    if (onlyWithGuides) {
      filtered = filtered.filter((p) => p.guideCount > 0 || p.countryGuideCount > 0);
    }
    if (q) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.countryName.toLowerCase().includes(q) ||
          p.countryCode.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q)
      );
    }

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
    const safePage = Math.min(page, totalPages);
    const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

    return NextResponse.json({
      stats: {
        totalProfiles: allProfiles.length,
        totalCountries: Math.floor(allProfiles.length / 2),
        dbStoredCount: dbCount,
        totalPublishedGuides: summaries.length,
      },
      pagination: {
        page: safePage,
        pageSize,
        totalFiltered,
        totalPages,
      },
      profiles: paged,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to load profiles" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    const action = String(body.action || "UPSERT_PROFILE").toUpperCase();

    if (action === "RESOLVE_COUNTRY_PAIR") {
      const geo = normalizeGeoToCountryCode(body.countryCode || body.targetGeo || "GLOBAL");
      const [author, reviewer] = await Promise.all([
        resolveProfileForGeoAsync(geo, "AUTHOR"),
        resolveProfileForGeoAsync(geo, "REVIEWER"),
      ]);
      return NextResponse.json({ success: true, countryCode: geo, author, reviewer });
    }

    if (action === "SEED_ALL_COUNTRIES") {
      const overwrite = Boolean(body.overwrite);
      const res = await seedAllCountryProfilesToDb(overwrite);
      await logAdminAction(auth.actor.id, "SEO_SEED_COUNTRY_PROFILES", "SeoAuthorProfile", undefined, res);
      revalidatePath("/authors");
      revalidatePath("/reviewers");
      revalidatePath("/sitemap.xml");
      return NextResponse.json({ success: true, ...res });
    }

    if (action === "BACKFILL_POSTS_BY_GEO") {
      await seedAllCountryProfilesToDb(false);
      const res = await backfillGuidesAttributionByGeo();
      await logAdminAction(auth.actor.id, "SEO_BACKFILL_COUNTRY_ATTRIBUTION", "SeoPost", undefined, {
        updatedDbCount: res.updatedDbCount,
        updatedFileCount: res.updatedFileCount,
      });
      revalidatePath("/guides");
      revalidatePath("/authors");
      revalidatePath("/reviewers");
      revalidatePath("/sitemap.xml");
      return NextResponse.json({ success: true, ...res });
    }

    if (action === "AI_ENRICH_BIO") {
      const countryCode = String(body.countryCode || "GLOBAL");
      const profileType: SeoProfileRoleType = body.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR";
      const res = await aiEnrichCountryProfileBio({
        countryCode,
        profileType,
        llmConfig: body.llmConfig,
      });
      await logAdminAction(auth.actor.id, "SEO_AI_ENRICH_PROFILE_BIO", "SeoAuthorProfile", res.profile.slug, {
        countryCode: res.profile.countryCode,
        profileType: res.profile.profileType,
        engineUsed: res.engineUsed,
      });
      revalidatePath("/authors");
      revalidatePath("/reviewers");
      revalidatePath(`/authors/${res.profile.slug}`);
      revalidatePath(`/reviewers/${res.profile.slug}`);
      return NextResponse.json({ success: true, ...res });
    }

    if (action === "UPSERT_PROFILE") {
      const countryCode = String(body.countryCode || "").trim().toUpperCase();
      const profileType: SeoProfileRoleType = body.profileType === "REVIEWER" ? "REVIEWER" : "AUTHOR";
      const name = String(body.name || "").trim();
      const role = String(body.role || "").trim();
      const credentials = String(body.credentials || "").trim();
      const bio = String(body.bio || "").trim();
      const verificationScope = String(body.verificationScope || "").trim();

      if (!countryCode || !name || !role || bio.length < 30) {
        return NextResponse.json(
          { error: "countryCode, name, role, and a substantive bio (>=30 chars) are required." },
          { status: 400 }
        );
      }

      const specialties = Array.isArray(body.specialties)
        ? body.specialties.map(String).filter(Boolean)
        : String(body.specialties || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
      const localCodes = Array.isArray(body.localCodes)
        ? body.localCodes.map(String).filter(Boolean)
        : String(body.localCodes || "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
      const sameAs = Array.isArray(body.sameAs)
        ? body.sameAs.map(String).filter(Boolean)
        : String(body.sameAs || "")
            .split(/[\n,]/)
            .map((s) => s.trim())
            .filter((s) => /^https?:\/\//i.test(s));

      const saved = await upsertAuthorReviewerProfile({
        countryCode,
        profileType,
        slug: body.slug ? String(body.slug) : undefined,
        countryName: body.countryName ? String(body.countryName) : undefined,
        name,
        role,
        credentials,
        licenseNumber: body.licenseNumber !== undefined ? String(body.licenseNumber || "") : null,
        bio,
        climateCodeFocus: body.climateCodeFocus ? String(body.climateCodeFocus) : undefined,
        specialties,
        localCodes,
        verificationScope: verificationScope || "Country-grounded modular engineering & buyer pricing workflow.",
        avatarUrl: body.avatarUrl ? String(body.avatarUrl) : undefined,
        sameAs,
        isVerifiedHuman: Boolean(body.isVerifiedHuman),
        isActive: body.isActive !== false,
      });

      await logAdminAction(auth.actor.id, "SEO_UPSERT_COUNTRY_PROFILE", "SeoAuthorProfile", saved.id, {
        slug: saved.slug,
        countryCode: saved.countryCode,
        profileType: saved.profileType,
      });

      revalidatePath("/authors");
      revalidatePath("/reviewers");
      revalidatePath(`/authors/${saved.slug}`);
      revalidatePath(`/reviewers/${saved.slug}`);
      revalidatePath("/sitemap.xml");

      return NextResponse.json({ success: true, profile: saved });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Profile operation failed" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id query param required" }, { status: 400 });

    const deleted = await prisma.seoAuthorProfile.delete({ where: { id } });
    clearAuthorProfileStoreCache();
    await logAdminAction(auth.actor.id, "SEO_RESET_COUNTRY_PROFILE", "SeoAuthorProfile", id, {
      slug: deleted.slug,
      countryCode: deleted.countryCode,
    });
    revalidatePath("/authors");
    revalidatePath("/reviewers");
    return NextResponse.json({ success: true, resetToDefault: true });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Delete failed" }, { status: 500 });
  }
}
