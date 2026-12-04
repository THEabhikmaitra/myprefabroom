import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { notifyOrderEvent, normalizeSafeHttpUrl } from "@/lib/notifications/orderEvents";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const countryCode = searchParams.get("country")?.trim().toUpperCase() || null;
    const includeLeads = searchParams.get("includeLeads") === "1";

    const lenders = await prisma.lenderPartner
      .findMany({
        where: {
          isActive: true,
          ...(countryCode ? { countryCode: { in: [countryCode, "GLOBAL"] } } : {}),
        },
        orderBy: [{ countryCode: "desc" }, { createdAt: "desc" }],
        take: 40,
      })
      .catch(() => []);

    if (includeLeads) {
      const auth = await requireRole(["ADMIN"]);
      if (auth.error) return auth.error;
      const leads = await prisma.loanLead.findMany({
        include: { lenderPartner: { select: { name: true, countryCode: true } } },
        orderBy: { createdAt: "desc" },
        take: 80,
      });
      return NextResponse.json({ lenders, leads });
    }

    return NextResponse.json({ lenders });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to load lenders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Admin creating a curated regulated lending partner
    if (body.mode === "CREATE_LENDER") {
      const auth = await requireRole(["ADMIN"]);
      if (auth.error) return auth.error;

      const applyUrl = body.applyUrl ? normalizeSafeHttpUrl(String(body.applyUrl)) : null;
      if (body.applyUrl && !applyUrl) {
        return NextResponse.json({ error: "Invalid http(s) applyUrl" }, { status: 400 });
      }
      const webhookUrl = body.webhookUrl
        ? normalizeSafeHttpUrl(String(body.webhookUrl), { requireHttps: true })
        : null;
      if (body.webhookUrl && !webhookUrl) {
        return NextResponse.json({ error: "Invalid HTTPS webhookUrl" }, { status: 400 });
      }

      const lender = await prisma.lenderPartner.create({
        data: {
          name: String(body.name || "").trim().slice(0, 120),
          countryCode: String(body.countryCode || "GLOBAL").trim().toUpperCase(),
          buyerSegmentsCsv: String(body.buyerSegmentsCsv || "RESIDENTIAL,COMMERCIAL,HOSPITALITY_CLINIC"),
          productTypesCsv: String(body.productTypesCsv || "Personal,Business Asset"),
          minAmount: Number(body.minAmount) || 100000,
          maxAmount: Number(body.maxAmount) || 10000000,
          indicativeAprMin: Number(body.indicativeAprMin) || 9.5,
          indicativeAprMax: Number(body.indicativeAprMax) || 16.0,
          regulatorName: String(body.regulatorName || "Regulated Financial Partner").trim(),
          applyUrl,
          webhookUrl,
        },
      });
      return NextResponse.json({ success: true, lender });
    }

    // Guest or buyer submitting a standardized BOM LoanLead
    const ip = getClientIp(req);
    const rl = checkRateLimit(`loan-lead:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many financing inquiries." }, { status: 429 });
    }

    const buyerName = String(body.buyerName || "").trim().slice(0, 100);
    const buyerPhone = String(body.buyerPhone || "").trim().slice(0, 40);
    const countryCode = String(body.countryCode || "US").trim().toUpperCase();
    const buyerSegment = String(body.buyerSegment || "RESIDENTIAL").trim().toUpperCase();
    const requestedAmount = Math.max(1000, Number(body.requestedAmount) || 350000);
    const currency = String(body.currency || "USD").trim().toUpperCase().slice(0, 3);
    const tenureMonths = Math.max(6, Math.min(84, Number(body.tenureMonths) || 36));

    if (!buyerName || buyerPhone.replace(/\D/g, "").length < 6) {
      return NextResponse.json({ error: "Name and valid phone required" }, { status: 400 });
    }

    const lead = await prisma.loanLead.create({
      data: {
        buyerName,
        buyerPhone,
        buyerEmail: body.buyerEmail ? String(body.buyerEmail).trim() : null,
        countryCode,
        buyerSegment,
        requestedAmount,
        currency,
        tenureMonths,
        quoteRequestId: body.quoteRequestId ? String(body.quoteRequestId) : null,
        feasibilityLeadId: body.feasibilityLeadId ? String(body.feasibilityLeadId) : null,
        lenderPartnerId: body.lenderPartnerId ? String(body.lenderPartnerId) : null,
        bomSnapshotJson:
          typeof body.bomSnapshotJson === "string"
            ? body.bomSnapshotJson
            : JSON.stringify(body.bomSnapshot || {}),
      },
    });

    await notifyOrderEvent({
      kind: "LOAN_LEAD_SUBMITTED",
      entityId: lead.id,
      countryCode,
      summary: `Loan packet submitted (${buyerSegment} ${requestedAmount} ${currency})`,
      recipientPhone: buyerPhone,
    });

    return NextResponse.json({ success: true, lead });
  } catch (error: any) {
    console.error("POST /api/lenders error:", error);
    return NextResponse.json({ error: error?.message || "Financing inquiry failed" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const id = String(body.id || "").trim();
    if (!id) return NextResponse.json({ error: "Lead id required" }, { status: 400 });

    const updated = await prisma.loanLead.update({
      where: { id },
      data: {
        ...(body.status ? { status: String(body.status).trim().toUpperCase() } : {}),
        ...(body.lenderPartnerId !== undefined ? { lenderPartnerId: body.lenderPartnerId || null } : {}),
        ...(body.lenderNotes !== undefined ? { lenderNotes: String(body.lenderNotes) } : {}),
      },
    });
    return NextResponse.json({ success: true, lead: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Failed to update loan lead" }, { status: 500 });
  }
}
