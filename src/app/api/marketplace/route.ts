import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import {
  canRoleCreateListingType,
  normalizeCabinFormat,
  normalizeCondition,
  normalizeListingType,
  normalizeMarketplaceStatus,
  sanitizePhotoList,
  slugifyMarketplaceTitle,
} from "@/lib/marketplace";

export const dynamic = "force-dynamic";

const LISTING_INCLUDE = {
  seller: {
    select: { id: true, name: true, role: true },
  },
  vendor: {
    select: {
      id: true,
      companyName: true,
      slug: true,
      city: true,
      countryCode: true,
      currency: true,
      rating: true,
      leadDays: true,
      warrantyYears: true,
      kycVerified: true,
      approvalStatus: true,
      logoUrl: true,
    },
  },
  design: {
    select: {
      id: true,
      slug: true,
      title: true,
      previewImage: true,
      viewCount: true,
      shareCount: true,
      remixCount: true,
      quoteCount: true,
      versions: {
        orderBy: { versionNumber: "desc" as const },
        take: 1,
        select: { versionNumber: true, bomJson: true, sceneJson: true },
      },
    },
  },
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mine = searchParams.get("mine") === "1";

    if (mine) {
      const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
      if (auth.error) return auth.error;

      const requestedVendorId = searchParams.get("vendorId");
      const where: Record<string, any> =
        auth.actor.role === "ADMIN" && requestedVendorId
          ? { vendorId: requestedVendorId }
          : { sellerUserId: auth.actor.id };

      const listings = await prisma.marketplaceListing.findMany({
        where,
        include: LISTING_INCLUDE,
        orderBy: { updatedAt: "desc" },
        take: 100,
      });

      return NextResponse.json({ listings });
    }

    const typeFilter = normalizeListingType(searchParams.get("type"));
    const condRaw = String(searchParams.get("condition") || "").trim().toUpperCase();
    const country = String(searchParams.get("country") || "").trim().toUpperCase();
    const city = String(searchParams.get("city") || "").trim().toLowerCase();
    const q = String(searchParams.get("q") || "").trim().toLowerCase();
    const sort = String(searchParams.get("sort") || "newest").toLowerCase();

    const where: Record<string, any> = { status: "ACTIVE" };
    if (typeFilter) where.listingType = typeFilter;
    if (condRaw && ["NEW", "REFURB_READY", "USED_WWT"].includes(condRaw)) {
      where.condition = condRaw;
    }
    if (country && country !== "ALL") {
      where.countryCode = country;
    }

    const orderBy =
      sort === "price_asc"
        ? [{ price: "asc" as const }, { createdAt: "desc" as const }]
        : sort === "price_desc"
        ? [{ price: "desc" as const }, { createdAt: "desc" as const }]
        : sort === "quoted"
        ? [{ quoteCount: "desc" as const }, { viewCount: "desc" as const }]
        : [{ createdAt: "desc" as const }];

    let listings = await prisma.marketplaceListing.findMany({
      where,
      include: LISTING_INCLUDE,
      orderBy,
      take: 120,
    });

    // Enforce visibility if non-admin vendor listing is paused or vendor suspended
    const session = await getServerSession(authOptions).catch(() => null);
    const isAdmin = (session?.user as any)?.role === "ADMIN";
    if (!isAdmin) {
      listings = listings.filter(
        (item) => item.listingType !== "READYMADE" || !item.vendor || item.vendor.approvalStatus === "APPROVED"
      );
    }

    if (city) {
      listings = listings.filter((item) => item.city.toLowerCase().includes(city));
    }
    if (q) {
      listings = listings.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.description || "").toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q) ||
          item.dimensionsFt.toLowerCase().includes(q) ||
          (item.vendor?.companyName || "").toLowerCase().includes(q) ||
          (item.design?.title || "").toLowerCase().includes(q)
      );
    }

    return NextResponse.json({ listings });
  } catch (error: any) {
    console.error("GET /api/marketplace error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const ip = getClientIp(req);
    const rl = checkRateLimit(`marketplace-create:${auth.actor.id}:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many listings created. Wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const listingType = normalizeListingType(body.listingType);
    if (!listingType) {
      return NextResponse.json(
        { error: "listingType must be READYMADE, USED, or PRE_DESIGN" },
        { status: 400 }
      );
    }

    const perm = canRoleCreateListingType({
      role: auth.actor.role,
      listingType,
      vendorId: auth.actor.vendorId,
      vendorApprovalStatus: auth.actor.vendorApprovalStatus,
    });
    if (!perm.allowed) {
      return NextResponse.json({ error: perm.reason || "Forbidden" }, { status: 403 });
    }

    const title = String(body.title || "").trim().slice(0, 140);
    if (title.length < 3) {
      return NextResponse.json({ error: "Listing title must be at least 3 characters" }, { status: 400 });
    }

    let rawPrice = Number(body.price);
    if (!Number.isFinite(rawPrice) || rawPrice < 0) {
      return NextResponse.json({ error: "Valid price required" }, { status: 400 });
    }
    if (listingType !== "PRE_DESIGN" && rawPrice <= 0) {
      return NextResponse.json(
        { error: "Readymade & Used Porta Cabins require a positive asking price" },
        { status: 400 }
      );
    }

    const description = body.description ? String(body.description).trim().slice(0, 1200) : null;
    const condition = normalizeCondition(body.condition, listingType);
    const cabinFormat = normalizeCabinFormat(body.cabinFormat);
    const dimensionsFt = String(body.dimensionsFt || "20x8 ft").trim().slice(0, 48) || "20x8 ft";

    const vendorProfile = auth.actor.vendorId
      ? await prisma.vendorProfile.findUnique({ where: { id: auth.actor.vendorId } })
      : null;

    const countryCode =
      String(body.countryCode || vendorProfile?.countryCode || "IN")
        .trim()
        .toUpperCase()
        .slice(0, 4) || "IN";
    const city = String(body.city || vendorProfile?.city || "").trim().slice(0, 80);
    const stateCode = body.stateCode ? String(body.stateCode).trim().toUpperCase().slice(0, 12) : null;
    const currency = normalizeCurrencyCode(body.currency, vendorProfile?.currency || "INR");

    const photos = sanitizePhotoList(body.photos);
    const specsObj =
      body.specs && typeof body.specs === "object"
        ? {
            wallInsulation: String(body.specs.wallInsulation || "50mm PUF").slice(0, 60),
            frameMaterial: String(body.specs.frameMaterial || "MS Hollow Section").slice(0, 60),
            ...(body.specs.ageYears !== undefined ? { ageYears: Math.max(0, Number(body.specs.ageYears) || 0) } : {}),
            electricalReady: Boolean(body.specs.electricalReady ?? true),
            plumbingReady: Boolean(body.specs.plumbingReady ?? false),
            craneHooks: Boolean(body.specs.craneHooks ?? true),
            notes: body.specs.notes ? String(body.specs.notes).slice(0, 300) : undefined,
          }
        : {};

    let linkedDesignId: string | null = null;
    const requestedDesignId = body.designId ? String(body.designId).trim() : "";
    const requestedPresetCode = body.presetCode ? String(body.presetCode).trim() : "";

    if (requestedDesignId) {
      const d = await prisma.design.findUnique({
        where: { id: requestedDesignId },
        include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
      });
      if (!d) {
        return NextResponse.json({ error: "Linked 3D design not found" }, { status: 404 });
      }
      if (d.userId !== auth.actor.id && !d.isPublic && auth.actor.role !== "ADMIN") {
        return NextResponse.json({ error: "Cannot link a private design owned by another user" }, { status: 403 });
      }
      linkedDesignId = d.id;
      if (rawPrice <= 0 && d.versions[0]?.bomJson) {
        try {
          const parsedBom = JSON.parse(d.versions[0].bomJson);
          if (Number(parsedBom?.totalCost) > 0) rawPrice = Number(parsedBom.totalCost);
        } catch {}
      }
    } else if (listingType === "PRE_DESIGN") {
      // Auto-create a public 3D Design snapshot from selected RoomPreset (defaulting to first cabin preset)
      const preset = ROOM_PRESETS.find((p) => p.id === requestedPresetCode) || ROOM_PRESETS[0];
      const bom = computePrefabBom({
        cabins: preset.cabins,
        equipment: preset.equipment,
        countryCode,
        quantity: 1,
      });
      if (rawPrice <= 0) rawPrice = bom.totalCost || 250000;

      const dSlug = slugifyMarketplaceTitle(title);
      const createdDesign = await prisma.design.create({
        data: {
          userId: auth.actor.id,
          title,
          slug: dSlug,
          description: description || `${dimensionsFt} Porta Cabin / Prefab 3D pre-design blueprint`,
          isPublic: true,
          previewImage: photos[0] || null,
          versions: {
            create: [
              {
                versionNumber: 1,
                commitNote: "Marketplace Pre-Design Blueprint",
                sceneJson: JSON.stringify({
                  environment: preset.environment || "forest",
                  dayNight: "day",
                  cabins: preset.cabins,
                  equipment: preset.equipment,
                }),
                bomJson: JSON.stringify(bom),
              },
            ],
          },
        },
      });
      linkedDesignId = createdDesign.id;
    }

    const requestedStatus = body.status ? normalizeMarketplaceStatus(body.status) : "ACTIVE";
    const finalStatus = perm.forcedStatus || requestedStatus;
    const slug = slugifyMarketplaceTitle(title);

    const listing = await prisma.marketplaceListing.create({
      data: {
        slug,
        sellerUserId: auth.actor.id,
        vendorId: vendorProfile?.id || null,
        designId: linkedDesignId,
        listingType,
        condition,
        cabinFormat,
        dimensionsFt,
        title,
        description,
        price: Math.round(rawPrice),
        currency,
        isNegotiable: body.isNegotiable !== false,
        city,
        stateCode,
        countryCode,
        photosJson: JSON.stringify(photos),
        specsJson: JSON.stringify(specsObj),
        status: finalStatus,
      },
      include: LISTING_INCLUDE,
    });

    return NextResponse.json(
      {
        success: true,
        listing,
        notice: perm.reason || undefined,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("POST /api/marketplace error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
