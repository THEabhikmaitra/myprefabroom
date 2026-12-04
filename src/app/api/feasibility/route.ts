import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { calculateCraneAndDeliveryAccess } from "@/lib/prefabBomCalculator";
import { getCountryPlaybook, type BuyerSegmentKey } from "@/lib/global/countryPlaybook";
import { notifyOrderEvent } from "@/lib/notifications/orderEvents";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`feasibility:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many site checks. Retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json();
    const countryCode = String(body.countryCode || "US").trim().toUpperCase();
    const city = String(body.city || "").trim().slice(0, 100);
    const postalCode = String(body.postalCode || "").trim().slice(0, 24);
    const roadWidth = body.roadWidth === "NARROW" ? "NARROW" : "WIDE";
    const placementLevel =
      body.placementLevel === "TERRACE"
        ? "TERRACE"
        : body.placementLevel === "MID_FLOOR"
        ? "MID_FLOOR"
        : "GROUND";
    const powerReady = Boolean(body.powerReady !== false);
    const waterReady = Boolean(body.waterReady !== false);
    const paymentIntent =
      body.paymentIntent === "FINANCING"
        ? "FINANCING"
        : body.paymentIntent === "MILESTONE"
        ? "MILESTONE"
        : "SELF_FUND";
    const buyerName = String(body.buyerName || "").trim().slice(0, 100);
    const buyerPhone = String(body.buyerPhone || "").trim().slice(0, 40);
    const buyerEmail = body.buyerEmail ? String(body.buyerEmail).trim().slice(0, 120) : null;
    const buyerSegment: BuyerSegmentKey =
      body.buyerSegment === "COMMERCIAL"
        ? "COMMERCIAL"
        : body.buyerSegment === "HOSPITALITY_CLINIC"
        ? "HOSPITALITY_CLINIC"
        : "RESIDENTIAL";
    const presetCode = body.presetCode ? String(body.presetCode).trim().slice(0, 80) : null;
    const baseCostInr = Math.max(100000, Math.min(50000000, Number(body.baseCostInr) || 380000));
    const cabinSize = body.cabinSize === "40FT" ? "40FT" : "20FT";
    const tenureMonths = Math.max(6, Math.min(84, Number(body.tenureMonths) || 36));
    const requestedAmount = Math.max(0, Number(body.requestedAmount) || baseCostInr);
    const currency = String(body.currency || "USD").trim().toUpperCase().slice(0, 3);

    if (!city || !buyerName || buyerPhone.replace(/\D/g, "").length < 6) {
      return NextResponse.json(
        { error: "Please enter city, name, and a reachable phone/WhatsApp number." },
        { status: 400 }
      );
    }

    const playbook = getCountryPlaybook(countryCode);
    const access = calculateCraneAndDeliveryAccess({
      cabinSize,
      moduleCount: 1,
      stories: placementLevel === "TERRACE" ? 1 : 1,
      placementLevel,
      roadWidthFt: roadWidth === "NARROW" ? 10 : 18,
      gateClearWidthFt: roadWidth === "NARROW" ? 9 : 15,
      overheadWireHeightFt: roadWidth === "NARROW" ? 14 : 24,
      distanceKm: 60,
      deliveryMode: roadWidth === "NARROW" ? "KNOCK_DOWN" : "READY_BUILT",
    });

    const estMinCost = Math.round(baseCostInr * 0.96);
    const estMaxCost = Math.round(
      baseCostInr + access.transportCost + access.craneOrAssemblyCost + (powerReady ? 0 : 18000)
    );

    const verdictSummary =
      roadWidth === "NARROW" || placementLevel === "TERRACE"
        ? "Flat-Pack Recommended (Fits tight lane / terrace without heavy crane)"
        : `Ready-Built Truck OK (${access.recommendedCraneTonnage})`;

    const lead = await prisma.siteFeasibilityLead.create({
      data: {
        countryCode,
        city,
        postalCode: postalCode || null,
        roadWidth,
        placementLevel,
        powerReady,
        waterReady,
        paymentIntent,
        buyerName,
        buyerPhone,
        presetCode,
        sceneJson: body.sceneJson ? String(body.sceneJson).slice(0, 20000) : null,
        estMinCost,
        estMaxCost,
        verdictSummary,
        status: "NEW",
      },
    });

    let matchedLenders: Array<{
      id: string;
      name: string;
      regulatorName: string;
      indicativeAprMin: number;
      indicativeAprMax: number;
      applyUrl: string | null;
    }> = [];

    let loanLeadId: string | null = null;
    if (paymentIntent === "FINANCING") {
      const candidates = await prisma.lenderPartner
        .findMany({
          where: {
            isActive: true,
            countryCode: { in: [countryCode, "GLOBAL"] },
          },
          orderBy: { countryCode: "desc" },
          take: 5,
        })
        .catch(() => []);

      matchedLenders = candidates
        .filter((c) => c.buyerSegmentsCsv.includes(buyerSegment))
        .slice(0, 3)
        .map((c) => ({
          id: c.id,
          name: c.name,
          regulatorName: c.regulatorName,
          indicativeAprMin: c.indicativeAprMin,
          indicativeAprMax: c.indicativeAprMax,
          applyUrl: c.applyUrl,
        }));

      const loan = await prisma.loanLead
        .create({
          data: {
            buyerName,
            buyerPhone,
            buyerEmail,
            countryCode,
            buyerSegment,
            requestedAmount,
            currency,
            tenureMonths,
            feasibilityLeadId: lead.id,
            lenderPartnerId: matchedLenders[0]?.id || null,
            bomSnapshotJson: JSON.stringify({
              presetCode,
              city,
              postalCode,
              estMinCost,
              estMaxCost,
              goodsClassification: playbook.goodsClassification,
            }),
          },
        })
        .catch(() => null);

      loanLeadId = loan?.id || null;

      await notifyOrderEvent({
        kind: "LOAN_LEAD_SUBMITTED",
        entityId: loan?.id || lead.id,
        countryCode,
        summary: `Loan inquiry (${buyerSegment}) in ${city}, ${countryCode}`,
        recipientPhone: buyerPhone,
        webhookUrl: candidates[0]?.webhookUrl || null,
      });
    } else {
      await notifyOrderEvent({
        kind: "FEASIBILITY_SUBMITTED",
        entityId: lead.id,
        countryCode,
        summary: `Site check in ${city}, ${countryCode}: ${verdictSummary}`,
        recipientPhone: buyerPhone,
      });
    }

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      loanLeadId,
      verdict: {
        headline: verdictSummary,
        recommendedMode: access.shouldSwitchToKnockDown ? "KNOCK_DOWN" : "READY_BUILT",
        recommendedCraneTonnage: access.recommendedCraneTonnage,
        estMinCost,
        estMaxCost,
        permitTicks: playbook.buyerPermitTicks,
        permitDetail: playbook.buyerPermitDetail,
        loanFit: playbook.loanBySegment[buyerSegment],
        regulator: playbook.financialRegulator,
        disclaimer: playbook.disclaimerShort,
      },
      matchedLenders,
    });
  } catch (error: any) {
    console.error("POST /api/feasibility error:", error);
    return NextResponse.json({ error: error?.message || "Site check failed" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const auth = await requireRole(["ADMIN", "VENDOR"]);
    if (auth.error) return auth.error;

    const where: Record<string, any> = {};
    if (auth.actor.role === "VENDOR") {
      if (!auth.actor.vendorId) return NextResponse.json({ leads: [] });
      where.routedVendorId = auth.actor.vendorId;
    }

    const leads = await prisma.siteFeasibilityLead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 80,
    });

    return NextResponse.json({ leads });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || "Unable to load leads" }, { status: 500 });
  }
}
