import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import {
  canRoleCreateListingType,
  normalizeCabinFormat,
  normalizeCondition,
  normalizeListingType,
  normalizeMarketplaceStatus,
  sanitizePhotoList,
} from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const listing = await prisma.marketplaceListing.findFirst({
      where: { OR: [{ slug: params.slug }, { id: params.slug }] },
      include: {
        seller: { select: { id: true, name: true, role: true } },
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
            tagline: true,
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
              orderBy: { versionNumber: "desc" },
              take: 1,
            },
          },
        },
      },
    });

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const ua = req.headers.get("user-agent") || "";
    const shouldTrack =
      new URL(req.url).searchParams.get("track") === "1" &&
      !/bot|crawl|spider|slurp|mediapartners|lighthouse/i.test(ua);

    if (shouldTrack) {
      void prisma.marketplaceListing
        .update({
          where: { id: listing.id },
          data: { viewCount: { increment: 1 } },
        })
        .catch(() => {});
    }

    return NextResponse.json({ listing });
  } catch (error: any) {
    console.error("GET /api/marketplace/[slug] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const existing = await prisma.marketplaceListing.findFirst({
      where: { OR: [{ slug: params.slug }, { id: params.slug }] },
    });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }
    if (existing.sellerUserId !== auth.actor.id && auth.actor.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const nextType = body.listingType ? normalizeListingType(body.listingType) : existing.listingType;
    if (!nextType) {
      return NextResponse.json({ error: "Invalid listingType" }, { status: 400 });
    }

    const perm = canRoleCreateListingType({
      role: auth.actor.role,
      listingType: nextType,
      vendorId: auth.actor.vendorId,
      vendorApprovalStatus: auth.actor.vendorApprovalStatus,
    });
    if (!perm.allowed) {
      return NextResponse.json({ error: perm.reason || "Forbidden" }, { status: 403 });
    }

    const nextStatus =
      perm.forcedStatus ||
      (body.status ? normalizeMarketplaceStatus(body.status) : existing.status);

    const updated = await prisma.marketplaceListing.update({
      where: { id: existing.id },
      data: {
        listingType: nextType,
        ...(body.title ? { title: String(body.title).trim().slice(0, 140) } : {}),
        ...(typeof body.description === "string"
          ? { description: body.description.trim().slice(0, 1200) }
          : {}),
        ...(body.price !== undefined && Number.isFinite(Number(body.price)) && Number(body.price) >= 0
          ? { price: Math.round(Number(body.price)) }
          : {}),
        ...(body.currency
          ? { currency: normalizeCurrencyCode(body.currency, existing.currency) }
          : {}),
        ...(typeof body.isNegotiable === "boolean" ? { isNegotiable: body.isNegotiable } : {}),
        ...(body.condition
          ? { condition: normalizeCondition(body.condition, nextType as any) }
          : {}),
        ...(body.cabinFormat ? { cabinFormat: normalizeCabinFormat(body.cabinFormat) } : {}),
        ...(body.dimensionsFt
          ? { dimensionsFt: String(body.dimensionsFt).trim().slice(0, 48) }
          : {}),
        ...(typeof body.city === "string" ? { city: body.city.trim().slice(0, 80) } : {}),
        ...(typeof body.stateCode === "string"
          ? { stateCode: body.stateCode.trim().toUpperCase().slice(0, 12) }
          : {}),
        ...(body.countryCode
          ? { countryCode: String(body.countryCode).trim().toUpperCase().slice(0, 4) }
          : {}),
        ...(body.photos !== undefined
          ? { photosJson: JSON.stringify(sanitizePhotoList(body.photos)) }
          : {}),
        ...(body.specs && typeof body.specs === "object"
          ? { specsJson: JSON.stringify(body.specs) }
          : {}),
        status: nextStatus,
      },
    });

    return NextResponse.json({ success: true, listing: updated });
  } catch (error: any) {
    console.error("PATCH /api/marketplace/[slug] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const existing = await prisma.marketplaceListing.findFirst({
      where: { OR: [{ slug: params.slug }, { id: params.slug }] },
    });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }
    if (existing.sellerUserId !== auth.actor.id && auth.actor.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await prisma.marketplaceListing.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/marketplace/[slug] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
