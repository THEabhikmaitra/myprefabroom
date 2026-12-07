import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";

export const dynamic = "force-dynamic";

const ALLOWED_INQUIRY_STATUSES = new Set([
  "PENDING",
  "NEGOTIATING",
  "ACCEPTED",
  "DECLINED",
  "CLOSED",
]);

export async function GET() {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const where =
      auth.actor.role === "ADMIN"
        ? {}
        : {
            OR: [{ buyerId: auth.actor.id }, { sellerUserId: auth.actor.id }],
          };

    const inquiries = await prisma.marketplaceInquiry.findMany({
      where,
      include: {
        listing: {
          select: {
            id: true,
            slug: true,
            title: true,
            listingType: true,
            condition: true,
            price: true,
            currency: true,
            status: true,
            city: true,
            countryCode: true,
          },
        },
        buyer: { select: { id: true, name: true, email: true } },
        seller: { select: { id: true, name: true, email: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 60,
    });

    return NextResponse.json({ inquiries });
  } catch (error: any) {
    console.error("GET /api/marketplace/inquiries error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const inquiryId = String(body.inquiryId || "").trim();
    if (!inquiryId) {
      return NextResponse.json({ error: "inquiryId required" }, { status: 400 });
    }

    const existing = await prisma.marketplaceInquiry.findUnique({ where: { id: inquiryId } });
    if (!existing) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }

    const isAllowed =
      auth.actor.role === "ADMIN" ||
      existing.buyerId === auth.actor.id ||
      existing.sellerUserId === auth.actor.id;

    if (!isAllowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let messages: Array<{
      id: string;
      sender: string;
      text: string;
      timestamp: string;
      offerAmount?: number;
    }> = [];
    try {
      messages = JSON.parse(existing.messagesJson || "[]");
    } catch {}

    const messageText = String(body.messageText || "").trim().slice(0, 1000);
    const parsedOffer =
      body.offerAmount !== undefined && Number(body.offerAmount) > 0
        ? Number(body.offerAmount)
        : undefined;

    if (messageText) {
      messages.push({
        id: `inq-msg-${Date.now()}`,
        sender: existing.sellerUserId === auth.actor.id ? "SELLER" : "BUYER",
        text: messageText,
        timestamp: new Date().toISOString(),
        ...(parsedOffer ? { offerAmount: parsedOffer } : {}),
      });
    }

    const requestedStatus = String(body.status || "").trim().toUpperCase();
    const nextStatus = ALLOWED_INQUIRY_STATUSES.has(requestedStatus)
      ? requestedStatus
      : parsedOffer
      ? "NEGOTIATING"
      : existing.status;

    const updated = await prisma.marketplaceInquiry.update({
      where: { id: inquiryId },
      data: {
        status: nextStatus,
        offerAmount: parsedOffer ?? existing.offerAmount,
        messagesJson: JSON.stringify(messages),
      },
      include: {
        listing: { select: { id: true, slug: true, title: true, currency: true, price: true } },
        buyer: { select: { id: true, name: true, email: true } },
        seller: { select: { id: true, name: true, email: true } },
      },
    });

    return NextResponse.json({ success: true, inquiry: updated });
  } catch (error: any) {
    console.error("PATCH /api/marketplace/inquiries error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
