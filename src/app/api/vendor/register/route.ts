import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { normalizeServiceAreaInput, sanitizeVendorLocationFields } from "@/lib/geo/vendorLocations";
import { normalizeCurrencyCode, resolveCurrencyForCountry } from "@/lib/currency/fxEngine";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const user = await prisma.user.findUnique({
      where: { id: auth.actor.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        vendorProfile: {
          include: { serviceAreas: true },
        },
      },
    });

    return NextResponse.json({
      user,
      hasVendorProfile: Boolean(user?.vendorProfile),
      vendorProfile: user?.vendorProfile || null,
    });
  } catch (error: any) {
    console.error("GET /api/vendor/register error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * Self-serve manufacturer onboarding for authenticated BUYER / VENDOR accounts.
 * Upgrades account role from BUYER -> VENDOR and creates a PENDING VendorProfile
 * so the user can configure factory rates immediately while awaiting Admin approval.
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    if (auth.actor.role === "ADMIN") {
      return NextResponse.json(
        { error: "Admin accounts manage vendors directly inside the Admin Console." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const companyName = String(body.companyName || "").trim().slice(0, 120);
    const city = String(body.city || "").trim().slice(0, 120);
    const phone = body.phone ? String(body.phone).trim().slice(0, 30) : null;
    const contactEmail = String(body.contactEmail || auth.actor.email).trim().slice(0, 160);
    const taxRegistrationId = body.taxRegistrationId
      ? String(body.taxRegistrationId).trim().slice(0, 60)
      : body.gstin
      ? String(body.gstin).trim().slice(0, 60)
      : null;
    const gstin = taxRegistrationId;
    const entityType = body.entityType ? String(body.entityType).trim().slice(0, 40) : null;
    const businessRegNumber = body.businessRegNumber
      ? String(body.businessRegNumber).trim().slice(0, 60)
      : null;
    const monthlyCapacityUnits = body.monthlyCapacityUnits
      ? Math.min(500, Math.max(1, Number(body.monthlyCapacityUnits) || 5))
      : null;
    const supportsMilestones = body.supportsMilestones !== false;
    const shipsInternationally = Boolean(body.shipsInternationally);
    const slaAcceptedAt = body.slaAccepted ? new Date() : null;
    const rawLeadDays = body.leadDays ?? body.leadTimeDays;
    const leadDays = Math.min(90, Math.max(1, Number(rawLeadDays) || 14));
    const warrantyYears = Math.min(25, Math.max(1, Number(body.warrantyYears) || 5));
    const adHeadline = body.adHeadline ? String(body.adHeadline).trim().slice(0, 140) : null;
    const locFields = sanitizeVendorLocationFields(body);
    const primaryArea = normalizeServiceAreaInput({
      countryCode: locFields.countryCode,
      stateCode: locFields.stateCode,
      cityName: body.cityName || city.split(",")[0],
      citySlug: body.citySlug,
      neighborhood: body.neighborhood,
      locality: body.locality,
    });

    if (companyName.length < 2 || city.length < 2) {
      return NextResponse.json(
        { error: "Company Name and Factory City are required (at least 2 characters)." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const existingProfile = await tx.vendorProfile.findUnique({
        where: { userId: auth.actor.id },
      });

      await tx.user.update({
        where: { id: auth.actor.id },
        data: {
          role: "VENDOR",
          ...(phone ? { phone } : {}),
        },
      });

      const resolvedCurrency = normalizeCurrencyCode(
        body.currency,
        resolveCurrencyForCountry(locFields.countryCode, "USD")
      );
      const locPatch = {
        ...(locFields.countryCode ? { countryCode: locFields.countryCode } : {}),
        currency: resolvedCurrency,
        ...(locFields.stateCode ? { stateCode: locFields.stateCode } : {}),
        ...(locFields.streetAddress ? { streetAddress: locFields.streetAddress } : {}),
        ...(locFields.postalCode ? { postalCode: locFields.postalCode } : {}),
        ...(locFields.latitude !== null ? { latitude: locFields.latitude } : {}),
        ...(locFields.longitude !== null ? { longitude: locFields.longitude } : {}),
        ...(locFields.serviceRadiusKm ? { serviceRadiusKm: locFields.serviceRadiusKm } : {}),
        ...(locFields.tagline ? { tagline: locFields.tagline } : {}),
        ...(locFields.websiteUrl ? { websiteUrl: locFields.websiteUrl } : {}),
        ...(locFields.logoUrlProvided ? { logoUrl: locFields.logoUrl } : {}),
      };

      const savedProfile = existingProfile
        ? await tx.vendorProfile.update({
            where: { id: existingProfile.id },
            data: {
              companyName,
              city,
              contactEmail,
              ...(phone !== null ? { phone } : {}),
              ...(gstin !== null ? { gstin } : {}),
              ...(taxRegistrationId !== null ? { taxRegistrationId } : {}),
              ...(entityType !== null ? { entityType } : {}),
              ...(businessRegNumber !== null ? { businessRegNumber } : {}),
              ...(monthlyCapacityUnits !== null ? { monthlyCapacityUnits } : {}),
              supportsMilestones,
              shipsInternationally,
              ...(slaAcceptedAt ? { slaAcceptedAt } : {}),
              leadDays,
              warrantyYears,
              ...(adHeadline !== null ? { adHeadline } : {}),
              ...locPatch,
            },
          })
        : await tx.vendorProfile.create({
            data: {
              userId: auth.actor.id,
              companyName,
              city,
              contactEmail,
              phone,
              gstin,
              taxRegistrationId,
              entityType,
              businessRegNumber,
              monthlyCapacityUnits,
              supportsMilestones,
              shipsInternationally,
              slaAcceptedAt,
              leadDays,
              warrantyYears,
              adHeadline,
              ...locPatch,
              approvalStatus: "PENDING",
              isSponsored: false,
              adStatus: "PAUSED",
            },
          });

      if (primaryArea) {
        await tx.vendorServiceArea.upsert({
          where: {
            vendorId_countryCode_stateCode_citySlug: {
              vendorId: savedProfile.id,
              countryCode: primaryArea.countryCode,
              stateCode: primaryArea.stateCode,
              citySlug: primaryArea.citySlug,
            },
          },
          update: {
            cityName: primaryArea.cityName,
            neighborhood: primaryArea.neighborhood,
            locality: primaryArea.locality,
          },
          create: {
            vendorId: savedProfile.id,
            ...primaryArea,
          },
        });
      }

      return savedProfile;
    });

    revalidateTag("vendors");
    return NextResponse.json({
      success: true,
      role: "VENDOR",
      vendorProfile: result,
    });
  } catch (error: any) {
    console.error("POST /api/vendor/register error:", error);
    return NextResponse.json({ error: error.message || "Unable to create vendor account" }, { status: 500 });
  }
}
