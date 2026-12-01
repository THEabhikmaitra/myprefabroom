import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { normalizeServiceAreaInput } from "@/lib/geo/vendorLocations";

export const dynamic = "force-dynamic";

async function resolveTargetVendorId(auth: { actor: { role: string; vendorId?: string | null } }, bodyVendorId?: string | null) {
  if (auth.actor.role === "ADMIN" && bodyVendorId) return bodyVendorId;
  return auth.actor.vendorId || null;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json();
    const vendorId = await resolveTargetVendorId(auth, body.vendorId);
    if (!vendorId) {
      return NextResponse.json({ error: "Create your vendor profile first." }, { status: 404 });
    }

    const area = normalizeServiceAreaInput(body);
    if (!area) {
      return NextResponse.json(
        { error: "Country, State/Region, and City are required to list a service location." },
        { status: 400 }
      );
    }

    const count = await prisma.vendorServiceArea.count({ where: { vendorId } });
    if (count >= 40) {
      return NextResponse.json(
        { error: "Maximum 40 listed service locations per vendor account." },
        { status: 400 }
      );
    }

    const saved = await prisma.vendorServiceArea.upsert({
      where: {
        vendorId_countryCode_stateCode_citySlug: {
          vendorId,
          countryCode: area.countryCode,
          stateCode: area.stateCode,
          citySlug: area.citySlug,
        },
      },
      update: {
        cityName: area.cityName,
        neighborhood: area.neighborhood,
        locality: area.locality,
      },
      create: {
        vendorId,
        ...area,
      },
    });

    revalidateTag("vendors");
    return NextResponse.json({ success: true, serviceArea: saved });
  } catch (error: any) {
    console.error("POST /api/vendor/service-areas error:", error);
    return NextResponse.json({ error: error.message || "Unable to add service area" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireRole(["VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const vendorId = await resolveTargetVendorId(auth, searchParams.get("vendorId"));

    if (!id || !vendorId) {
      return NextResponse.json({ error: "Service area id and vendor session required." }, { status: 400 });
    }

    const existing = await prisma.vendorServiceArea.findUnique({ where: { id } });
    if (!existing || existing.vendorId !== vendorId) {
      return NextResponse.json({ error: "Service location not found." }, { status: 404 });
    }

    await prisma.vendorServiceArea.delete({ where: { id } });
    revalidateTag("vendors");
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/vendor/service-areas error:", error);
    return NextResponse.json({ error: error.message || "Unable to delete service area" }, { status: 500 });
  }
}
