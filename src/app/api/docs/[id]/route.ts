import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";

export const dynamic = "force-dynamic";

const MIME_MAP: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const rawId = decodeURIComponent(context.params?.id || "").trim();
    if (!rawId) {
      return NextResponse.json({ error: "Document id missing" }, { status: 400 });
    }

    const storageRoot = path.resolve(process.cwd(), "storage", "private-docs");
    let relativePath: string | null = null;

    if (rawId.startsWith("kyc:")) {
      const vendorId = rawId.slice(4).trim();
      const vendor = await prisma.vendorProfile.findUnique({ where: { id: vendorId } });
      if (!vendor || !vendor.kycDocUrl) {
        return NextResponse.json({ error: "KYC document not found" }, { status: 404 });
      }
      const allowed =
        auth.actor.role === "ADMIN" ||
        vendor.userId === auth.actor.id ||
        auth.actor.vendorId === vendor.id;
      if (!allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      relativePath = vendor.kycDocUrl;
    } else {
      const doc = await prisma.orderDocument.findUnique({
        where: { id: rawId },
        include: { order: { select: { buyerId: true, vendorId: true } } },
      });
      if (!doc) {
        return NextResponse.json({ error: "Document not found" }, { status: 404 });
      }
      const allowed =
        auth.actor.role === "ADMIN" ||
        doc.order.buyerId === auth.actor.id ||
        (auth.actor.vendorId && doc.order.vendorId === auth.actor.vendorId);
      if (!allowed) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      relativePath = doc.fileUrl;
    }

    const targetPath = path.resolve(storageRoot, relativePath);
    const rel = path.relative(storageRoot, targetPath);
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel) || !fs.existsSync(targetPath)) {
      return NextResponse.json({ error: "File unavailable" }, { status: 404 });
    }

    const ext = path.extname(targetPath).toLowerCase();
    const contentType = MIME_MAP[ext] || "application/octet-stream";
    const fileBuf = fs.readFileSync(targetPath);

    return new NextResponse(fileBuf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="prefab-doc${ext}"`,
      },
    });
  } catch (error: any) {
    console.error("GET /api/docs/[id] error:", error);
    return NextResponse.json({ error: "Unable to read document" }, { status: 500 });
  }
}
