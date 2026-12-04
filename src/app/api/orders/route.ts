import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { notifyOrderEvent } from "@/lib/notifications/orderEvents";
import { getCountryPlaybook } from "@/lib/global/countryPlaybook";

export const dynamic = "force-dynamic";

const ALLOWED_ORDER_STATUSES = new Set([
  "LOCKED",
  "FABRICATING",
  "DISPATCHED",
  "INSTALLED",
  "HANDED_OVER",
  "COMPLETED",
  "DISPUTED",
]);

const ALLOWED_MILESTONE_STATUSES = new Set([
  "PENDING",
  "BUYER_PAID",
  "VENDOR_DONE",
  "VERIFIED",
]);

export async function GET() {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const where: Record<string, any> = {};
    if (auth.actor.role === "VENDOR") {
      if (!auth.actor.vendorId) return NextResponse.json({ orders: [] });
      where.vendorId = auth.actor.vendorId;
    } else if (auth.actor.role !== "ADMIN") {
      where.buyerId = auth.actor.id;
    }

    const orders = await prisma.order.findMany({
      where,
      include: {
        buyer: { select: { id: true, name: true, email: true, phone: true } },
        vendor: {
          select: {
            id: true,
            companyName: true,
            city: true,
            countryCode: true,
            currency: true,
            gstin: true,
            taxRegistrationId: true,
            kycVerified: true,
          },
        },
        milestones: { orderBy: { stepOrder: "asc" } },
        documents: { orderBy: { createdAt: "desc" } },
        disputes: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { updatedAt: "desc" },
      take: 60,
    });

    return NextResponse.json({ orders });
  } catch (error: any) {
    console.error("GET /api/orders error:", error);
    return NextResponse.json({ error: error?.message || "Failed to fetch orders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const quoteRequestId = String(body.quoteRequestId || "").trim();
    const paymentMethod =
      body.paymentMethod === "FINANCING"
        ? "FINANCING"
        : body.paymentMethod === "SELF_FUND"
        ? "SELF_FUND"
        : "MILESTONE_DIRECT";
    const countryCode = String(body.countryCode || "US").trim().toUpperCase();

    if (!quoteRequestId) {
      return NextResponse.json({ error: "quoteRequestId required to lock order" }, { status: 400 });
    }

    const quote = await prisma.quoteRequest.findUnique({
      where: { id: quoteRequestId },
      include: { vendor: true },
    });
    if (!quote) {
      return NextResponse.json({ error: "Quote request not found" }, { status: 404 });
    }
    const allowed =
      auth.actor.role === "ADMIN" ||
      quote.buyerId === auth.actor.id ||
      (auth.actor.vendorId && quote.vendorId === auth.actor.vendorId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const existingOrder = await prisma.order.findUnique({
      where: { quoteRequestId: quote.id },
      include: { milestones: true, documents: true },
    });
    if (existingOrder) {
      return NextResponse.json({ success: true, order: existingOrder });
    }

    const total = Math.max(1000, Number(quote.negotiatedTotal) || 350000);
    const playbook = getCountryPlaybook(countryCode);
    const orderNumber = `MPR-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const created = await prisma.$transaction(async (tx) => {
      await tx.quoteRequest.update({
        where: { id: quote.id },
        data: { status: "ACCEPTED" },
      });

      const order = await tx.order.create({
        data: {
          orderNumber,
          buyerId: quote.buyerId,
          vendorId: quote.vendorId,
          quoteRequestId: quote.id,
          designId: quote.designId,
          countryCode,
          currency: quote.currency || quote.vendor.currency || "USD",
          agreedTotal: total,
          incoterm:
            quote.vendor.countryCode && quote.vendor.countryCode !== countryCode
              ? "FOB / CIF Export Flat-Pack (HS 9406)"
              : playbook.defaultIncoterm,
          scopeJson: JSON.stringify({
            included: ["Steel frame", "Insulated wall/roof panels", "Factory internal wiring", "BOM equipment"],
            excluded: ["Site concrete plinth/piers", "External utility mains tie-in", "Local zoning/building permit fees"],
            warrantyTerms: `${quote.vendor.warrantyYears}-year leak & structural seam warranty (void if modified or placed on unlevel base).`,
          }),
          paymentMethod,
          milestones: {
            create: [
              {
                stepOrder: 1,
                title: "1. Booking & Design Lock (30%)",
                pct: 30,
                amount: Math.round(total * 0.3),
                status: "PENDING",
              },
              {
                stepOrder: 2,
                title: "2. Steel Frame & Panel QC Photos (40%)",
                pct: 40,
                amount: Math.round(total * 0.4),
                status: "PENDING",
              },
              {
                stepOrder: 3,
                title: "3. Pre-Dispatch, Delivery & Handover (30%)",
                pct: 30,
                amount: Math.round(total - Math.round(total * 0.3) - Math.round(total * 0.4)),
                status: "PENDING",
              },
            ],
          },
        },
        include: {
          milestones: { orderBy: { stepOrder: "asc" } },
          documents: true,
        },
      });

      return order;
    });

    await notifyOrderEvent({
      kind: "ORDER_LOCKED",
      entityId: created.id,
      countryCode,
      summary: `Order ${created.orderNumber} locked with ${quote.vendor.companyName}`,
      recipientPhone: quote.vendor.phone,
      actorId: auth.actor.id,
    });

    return NextResponse.json({ success: true, order: created });
  } catch (error: any) {
    console.error("POST /api/orders error:", error);
    return NextResponse.json({ error: error?.message || "Failed to lock order" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const orderId = String(body.orderId || "").trim();
    const action = String(body.action || "").trim().toUpperCase();

    if (!orderId) {
      return NextResponse.json({ error: "orderId required" }, { status: 400 });
    }

    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    const allowed =
      auth.actor.role === "ADMIN" ||
      order.buyerId === auth.actor.id ||
      (auth.actor.vendorId && order.vendorId === auth.actor.vendorId);
    if (!allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (action === "UPDATE_MILESTONE") {
      const milestoneId = String(body.milestoneId || "").trim();
      if (!milestoneId) {
        return NextResponse.json({ error: "milestoneId required" }, { status: 400 });
      }
      const status = body.status ? String(body.status).trim().toUpperCase() : "";
      if (status && !ALLOWED_MILESTONE_STATUSES.has(status)) {
        return NextResponse.json({ error: "Invalid milestone status" }, { status: 400 });
      }
      const nextOrderStatus = body.orderStatus ? String(body.orderStatus).trim().toUpperCase() : "";
      if (nextOrderStatus && !ALLOWED_ORDER_STATUSES.has(nextOrderStatus)) {
        return NextResponse.json({ error: "Invalid orderStatus" }, { status: 400 });
      }

      const existingMilestone = await prisma.orderMilestone.findFirst({
        where: { id: milestoneId, orderId: order.id },
      });
      if (!existingMilestone) {
        return NextResponse.json({ error: "Milestone not found for this order" }, { status: 404 });
      }

      const paymentRef = body.paymentRef ? String(body.paymentRef).trim().slice(0, 120) : undefined;
      const notes = body.notes ? String(body.notes).trim().slice(0, 300) : undefined;

      const updated = await prisma.orderMilestone.update({
        where: { id: existingMilestone.id },
        data: {
          ...(status ? { status } : {}),
          ...(paymentRef ? { paymentRef } : {}),
          ...(notes ? { notes } : {}),
        },
      });

      if (nextOrderStatus) {
        await prisma.order.update({
          where: { id: order.id },
          data: { status: nextOrderStatus },
        });
      }

      await notifyOrderEvent({
        kind: "MILESTONE_UPDATED",
        entityId: order.id,
        countryCode: order.countryCode,
        summary: `Order ${order.orderNumber} milestone #${updated.stepOrder} -> ${updated.status}`,
        actorId: auth.actor.id,
      });

      return NextResponse.json({ success: true, milestone: updated });
    }

    if (action === "RAISE_DISPUTE") {
      const category = String(body.category || "SPEC_OR_TIMELINE").trim().slice(0, 60);
      const summary = String(body.summary || "").trim().slice(0, 500);
      if (!summary) {
        return NextResponse.json({ error: "Dispute description required" }, { status: 400 });
      }
      const dispute = await prisma.orderDispute.create({
        data: {
          orderId: order.id,
          raisedByRole: auth.actor.role,
          raisedById: auth.actor.id,
          category,
          summary,
        },
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { status: "DISPUTED" },
      });
      await notifyOrderEvent({
        kind: "DISPUTE_OPENED",
        entityId: order.id,
        countryCode: order.countryCode,
        summary: `Dispute on ${order.orderNumber}: ${category}`,
        actorId: auth.actor.id,
      });
      return NextResponse.json({ success: true, dispute });
    }

    if (action === "RESOLVE_DISPUTE" && auth.actor.role === "ADMIN") {
      const disputeId = String(body.disputeId || "").trim();
      if (!disputeId) {
        return NextResponse.json({ error: "disputeId required" }, { status: 400 });
      }
      const nextOrderStatus = String(body.nextOrderStatus || "FABRICATING").trim().toUpperCase();
      if (!ALLOWED_ORDER_STATUSES.has(nextOrderStatus)) {
        return NextResponse.json({ error: "Invalid nextOrderStatus" }, { status: 400 });
      }
      const existingDispute = await prisma.orderDispute.findFirst({
        where: { id: disputeId, orderId: order.id },
      });
      if (!existingDispute) {
        return NextResponse.json({ error: "Dispute not found for this order" }, { status: 404 });
      }
      const resolutionNote = String(body.resolutionNote || "Mediated by MyPrefabRoom").trim().slice(0, 500);
      const dispute = await prisma.orderDispute.update({
        where: { id: existingDispute.id },
        data: { status: "RESOLVED", resolutionNote },
      });
      await prisma.order.update({
        where: { id: order.id },
        data: { status: nextOrderStatus },
      });
      return NextResponse.json({ success: true, dispute });
    }

    if (body.status) {
      const nextStatus = String(body.status).trim().toUpperCase();
      if (!ALLOWED_ORDER_STATUSES.has(nextStatus)) {
        return NextResponse.json({ error: "Invalid order status" }, { status: 400 });
      }
      const updated = await prisma.order.update({
        where: { id: order.id },
        data: { status: nextStatus },
      });
      return NextResponse.json({ success: true, order: updated });
    }

    return NextResponse.json({ error: "Unknown order action" }, { status: 400 });
  } catch (error: any) {
    console.error("PATCH /api/orders error:", error);
    return NextResponse.json({ error: error?.message || "Order update failed" }, { status: 500 });
  }
}
