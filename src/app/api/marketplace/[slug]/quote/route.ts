import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { normalizeCurrencyCode } from "@/lib/currency/fxEngine";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const ip = getClientIp(req);
    const rl = checkRateLimit(`marketplace-quote:${auth.actor.id}:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many quote requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const listing = await prisma.marketplaceListing.findFirst({
      where: { OR: [{ slug: params.slug }, { id: params.slug }] },
      include: {
        vendor: true,
        design: {
          include: {
            versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!listing || listing.status !== "ACTIVE") {
      return NextResponse.json({ error: "Listing is unavailable or no longer active" }, { status: 404 });
    }

    const body = await req.json();
    const messageText = String(body.messageText || "").trim().slice(0, 1000);
    const buyerPhone = body.buyerPhone ? String(body.buyerPhone).trim().slice(0, 32) : undefined;
    const customerContact = body.customerContact || undefined;
    const logistics = body.logistics || undefined;
    const offerAmount =
      body.offerAmount !== undefined && Number(body.offerAmount) > 0
        ? Number(body.offerAmount)
        : undefined;

    // Path C: Used cabin listed by normal user (C2C direct inquiry/offer)
    if (listing.listingType === "USED" && !listing.vendorId) {
      if (listing.sellerUserId === auth.actor.id) {
        return NextResponse.json({ error: "Cannot send quote inquiry on your own listing" }, { status: 400 });
      }

      const initMsgs = [
        {
          id: `inq-${Date.now()}`,
          sender: "BUYER",
          text:
            messageText ||
            `Interested in your ${listing.dimensionsFt} used cabin (${listing.title}). Is inspection/pickup available?`,
          timestamp: new Date().toISOString(),
          ...(offerAmount ? { offerAmount } : {}),
        },
      ];

      const { inquiry, updatedListing } = await prisma.$transaction(async (tx) => {
        const created = await tx.marketplaceInquiry.create({
          data: {
            listingId: listing.id,
            buyerId: auth.actor.id,
            sellerUserId: listing.sellerUserId,
            buyerPhone: buyerPhone || customerContact?.phone || null,
            currency: normalizeCurrencyCode(body.currency, listing.currency),
            offerAmount: offerAmount ?? listing.price,
            status: offerAmount ? "NEGOTIATING" : "PENDING",
            messagesJson: JSON.stringify(initMsgs),
          },
        });
        const ul = await tx.marketplaceListing.update({
          where: { id: listing.id },
          data: { quoteCount: { increment: 1 } },
          select: { id: true, slug: true, quoteCount: true },
        });
        return { inquiry: created, updatedListing: ul };
      });

      return NextResponse.json({
        success: true,
        mode: "C2C_INQUIRY",
        inquiry,
        listingQuoteCount: updatedListing.quoteCount,
      });
    }

    // Path A (PRE_DESIGN multi-vendor RFQ) or Path B (READYMADE / Vendor USED)
    let targetVendorIds: string[] = Array.isArray(body.vendorIds)
      ? body.vendorIds.map((v: unknown) => String(v || "").trim()).filter(Boolean).slice(0, 10)
      : [];

    if (targetVendorIds.length === 0 && body.vendorId) {
      targetVendorIds = [String(body.vendorId).trim()];
    }
    if (targetVendorIds.length === 0 && listing.vendorId) {
      targetVendorIds = [listing.vendorId];
    }

    if (targetVendorIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one approved vendor to request a quote" },
        { status: 400 }
      );
    }

    const approvedVendors = await prisma.vendorProfile.findMany({
      where: {
        id: { in: targetVendorIds },
        approvalStatus: "APPROVED",
        user: { status: "ACTIVE" },
      },
    });

    if (approvedVendors.length === 0) {
      return NextResponse.json({ error: "No approved vendors found for this quote request" }, { status: 400 });
    }

    const rfqBatchId = `rfq-${crypto.randomUUID().slice(0, 8)}`;
    const vendorTotals: Record<string, number> =
      body.vendorTotals && typeof body.vendorTotals === "object" ? body.vendorTotals : {};

    const summaryText =
      messageText ||
      (listing.listingType === "PRE_DESIGN"
        ? `Quote request for Pre-Design "${listing.title}" (${listing.dimensionsFt}).`
        : `Inquiry for ${listing.listingType.toLowerCase()} unit "${listing.title}" (${listing.dimensionsFt}).`);

    const msgObj = {
      id: `msg-${Date.now()}`,
      sender: "BUYER",
      text: summaryText,
      timestamp: new Date().toISOString(),
      ...(offerAmount ? { offerAmount } : {}),
      ...(customerContact || logistics ? { siteSheet: { customerContact, logistics } } : {}),
    };

    const result = await prisma.$transaction(async (tx) => {
      let designId = listing.designId;
      if (!designId) {
        const snapshot = await tx.design.create({
          data: {
            userId: listing.sellerUserId,
            title: listing.title,
            slug: `mkt-${listing.slug}-${crypto.randomUUID().slice(0, 4)}`,
            description: listing.description || `${listing.dimensionsFt} Porta Cabin Listing`,
            isPublic: false,
            versions: {
              create: [
                {
                  versionNumber: 1,
                  commitNote: `Marketplace ${listing.listingType} snapshot`,
                  sceneJson: JSON.stringify({ cabins: [], equipment: [], marketplaceListingId: listing.id }),
                  bomJson: JSON.stringify({ totalCost: listing.price, dimensionsFt: listing.dimensionsFt }),
                },
              ],
            },
          },
        });
        designId = snapshot.id;
      }

      const createdQuotes = [];
      for (const v of approvedVendors) {
        const qTotal = Number(vendorTotals[v.id]) || Number(body.negotiatedTotal) || listing.price || 350000;
        const q = await tx.quoteRequest.create({
          data: {
            designId,
            buyerId: auth.actor.id,
            vendorId: v.id,
            listingId: listing.id,
            rfqBatchId,
            currency: normalizeCurrencyCode(body.currency, v.currency || listing.currency || "INR"),
            negotiatedTotal: qTotal,
            messagesJson: JSON.stringify([msgObj]),
            status: offerAmount ? "NEGOTIATING" : "PENDING",
          },
          include: {
            vendor: { select: { id: true, companyName: true, city: true, currency: true } },
            design: { select: { id: true, title: true, slug: true } },
          },
        });
        createdQuotes.push(q);
      }

      const updatedListing = await tx.marketplaceListing.update({
        where: { id: listing.id },
        data: { quoteCount: { increment: 1 } },
        select: { id: true, slug: true, quoteCount: true },
      });

      const designCounters = await tx.design.update({
        where: { id: designId },
        data: { quoteCount: { increment: 1 } },
        select: { id: true, slug: true, viewCount: true, shareCount: true, remixCount: true, quoteCount: true },
      });

      return { createdQuotes, updatedListing, designCounters };
    });

    return NextResponse.json({
      success: true,
      mode: "VENDOR_RFQ",
      rfqBatchId,
      quotes: result.createdQuotes,
      listingQuoteCount: result.updatedListing.quoteCount,
      designCounters: result.designCounters,
    });
  } catch (error: any) {
    console.error("POST /api/marketplace/[slug]/quote error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
