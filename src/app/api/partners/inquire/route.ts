import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { requireRole, logAdminAction } from "@/lib/authGuard";

export const dynamic = "force-dynamic";

const VALID_TRACKS = new Set([
  "LAUNCH_TECH",
  "GROWTH_MARKETING",
  "NEW_MARKET_GTM",
  "HIRING_OPS",
]);

const VALID_STATUSES = new Set([
  "NEW",
  "QUALIFIED",
  "PROPOSAL_SENT",
  "ACTIVE_PARTNER",
  "ARCHIVED",
]);

function isValidEmail(raw: string): boolean {
  // Linear regex — bounded length, immune to catastrophic backtracking
  if (raw.length > 200) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw);
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`partner-inquire:${ip}`, 8, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many submissions. Please wait a minute and retry." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const body = await req.json().catch(() => ({}));

    // Honeypot check against automated spam bots
    if (String(body.websiteConfirm || "").trim()) {
      return NextResponse.json({ success: true, id: "accepted" });
    }

    const companyName = String(body.companyName || "").trim().slice(0, 120);
    const contactName = String(body.contactName || "").trim().slice(0, 100);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 180);
    const phone = String(body.phone || "").trim().slice(0, 40) || null;
    const countryCode = String(body.countryCode || "IN").trim().toUpperCase().slice(0, 4) || "IN";
    const city = String(body.city || "").trim().slice(0, 80);
    const websiteUrl = String(body.websiteUrl || "").trim().slice(0, 240) || null;
    const rawTrack = String(body.track || "GROWTH_MARKETING").trim().toUpperCase();
    const track = VALID_TRACKS.has(rawTrack) ? rawTrack : "GROWTH_MARKETING";
    const monthlyCapacityUnits = String(body.monthlyCapacityUnits || "").trim().slice(0, 60) || null;
    const planInterest = String(body.planInterest || "GROWTH").trim().slice(0, 60);
    const notes = String(body.notes || "").trim().slice(0, 2000) || null;

    const selectedServices = Array.isArray(body.selectedServices)
      ? body.selectedServices.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 16)
      : [];

    if (!companyName || !contactName || !city) {
      return NextResponse.json(
        { error: "Factory/company name, your name, and city are required." },
        { status: 400 }
      );
    }
    if (!isValidEmail(email)) {
      return NextResponse.json(
        { error: "Please enter a valid work email address." },
        { status: 400 }
      );
    }

    // Link existing VendorProfile automatically if contactEmail matches
    const matchedVendor = await prisma.vendorProfile
      .findFirst({
        where: { contactEmail: email },
        select: { id: true },
      })
      .catch(() => null);

    const inquiry = await prisma.partnerInquiry.create({
      data: {
        companyName,
        contactName,
        email,
        phone,
        countryCode,
        city,
        websiteUrl,
        track,
        selectedServicesJson: JSON.stringify(selectedServices),
        monthlyCapacityUnits,
        planInterest,
        notes,
        vendorProfileId: matchedVendor?.id || null,
        status: "NEW",
      },
    });

    return NextResponse.json(
      {
        success: true,
        inquiryId: inquiry.id,
        track: inquiry.track,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("POST /api/partners/inquire error:", err);
    return NextResponse.json(
      { error: "Unable to submit partner application right now." },
      { status: 500 }
    );
  }
}

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const inquiries = await prisma.partnerInquiry.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      vendor: { select: { id: true, companyName: true, slug: true, isPartnerFeatured: true, partnerTier: true } },
    },
  });

  return NextResponse.json({ inquiries });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const body = await req.json().catch(() => ({}));
  const id = String(body.id || "").trim();
  const nextStatus = String(body.status || "").trim().toUpperCase();
  const adminNotes = body.adminNotes !== undefined ? String(body.adminNotes).slice(0, 1500) : undefined;

  if (!id || !VALID_STATUSES.has(nextStatus)) {
    return NextResponse.json({ error: "Valid id and partner status required." }, { status: 400 });
  }

  const updated = await prisma.partnerInquiry.update({
    where: { id },
    data: {
      status: nextStatus,
      ...(adminNotes !== undefined ? { adminNotes } : {}),
    },
  });

  await logAdminAction(auth.actor.id, "PARTNER_INQUIRY_UPDATE", "PartnerInquiry", id, {
    status: nextStatus,
  });

  return NextResponse.json({ success: true, inquiry: updated });
}
