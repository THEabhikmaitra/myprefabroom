import fs from "fs";
import path from "path";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_DOC_TYPES = new Set([
  "VENDOR_KYC",
  "SCOPE_BOM_PO",
  "TAX_INVOICE",
  "WAYBILL_EWAY",
  "BUYER_PERMIT_NOC",
  "FAB_QC_REPORT",
  "HANDOVER_WARRANTY",
]);

function detectPrivateFileExt(buf: Buffer): ".pdf" | ".png" | ".jpg" | null {
  if (buf.length < 8) return null;
  if (buf.subarray(0, 5).toString("ascii") === "%PDF-") return ".pdf";
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return ".png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const ip = getClientIp(req);
    const rl = checkRateLimit(`private-doc:${auth.actor.id}:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many document uploads. Wait a moment." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const docType = String(formData.get("docType") || "SCOPE_BOM_PO").trim().toUpperCase();
    const orderId = String(formData.get("orderId") || "").trim();
    const title = String(formData.get("title") || docType.replace(/_/g, " ")).trim().slice(0, 120);

    if (!ALLOWED_DOC_TYPES.has(docType)) {
      return NextResponse.json({ error: "Invalid document category" }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing PDF, PNG, or JPG file" }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_DOC_BYTES) {
      return NextResponse.json({ error: "File must be under 10 MB" }, { status: 400 });
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const ext = detectPrivateFileExt(buf);
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported file format. Upload PDF, PNG, or JPG only." },
        { status: 400 }
      );
    }

    if (docType === "VENDOR_KYC") {
      if (!auth.actor.vendorId && auth.actor.role !== "ADMIN") {
        return NextResponse.json({ error: "Vendor profile required for KYC upload" }, { status: 403 });
      }
      const rawVendorId =
        auth.actor.role === "ADMIN" && formData.get("vendorId")
          ? String(formData.get("vendorId")).trim()
          : String(auth.actor.vendorId || "").trim();
      const targetVendorId = rawVendorId.replace(/[^a-zA-Z0-9_-]/g, "");
      if (!SAFE_ID_RE.test(rawVendorId) || targetVendorId !== rawVendorId) {
        return NextResponse.json({ error: "Invalid vendorId" }, { status: 400 });
      }

      const privateRoot = path.resolve(process.cwd(), "storage", "private-docs", "kyc");
      fs.mkdirSync(privateRoot, { recursive: true });
      const fileName = `kyc-${targetVendorId}-${crypto.randomUUID()}${ext}`;
      const absTarget = path.resolve(privateRoot, fileName);
      const rel = path.relative(privateRoot, absTarget);
      if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
        return NextResponse.json({ error: "Invalid path" }, { status: 400 });
      }
      fs.writeFileSync(absTarget, buf);

      const docRef = `kyc/${fileName}`;
      await prisma.vendorProfile.update({
        where: { id: targetVendorId },
        data: { kycDocUrl: docRef },
      });

      return NextResponse.json({
        success: true,
        kycDocUrl: `/api/docs/${encodeURIComponent(`kyc:${targetVendorId}`)}`,
      });
    }

    if (!orderId) {
      return NextResponse.json({ error: "orderId required for order documents" }, { status: 400 });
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
      return NextResponse.json({ error: "Not authorized for this order" }, { status: 403 });
    }

    const safeOrderId = order.id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!SAFE_ID_RE.test(order.id) || safeOrderId !== order.id) {
      return NextResponse.json({ error: "Invalid order identifier" }, { status: 400 });
    }
    const privateRoot = path.resolve(process.cwd(), "storage", "private-docs", "orders", safeOrderId);
    fs.mkdirSync(privateRoot, { recursive: true });
    const fileName = `${docType.toLowerCase()}-${crypto.randomUUID()}${ext}`;
    const absTarget = path.resolve(privateRoot, fileName);
    const rel = path.relative(privateRoot, absTarget);
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }
    fs.writeFileSync(absTarget, buf);

    const doc = await prisma.orderDocument.create({
      data: {
        orderId: order.id,
        docType,
        title,
        fileUrl: `orders/${order.id}/${fileName}`,
        uploadedByRole: auth.actor.role,
        uploadedById: auth.actor.id,
      },
    });

    return NextResponse.json({
      success: true,
      document: {
        ...doc,
        downloadUrl: `/api/docs/${encodeURIComponent(doc.id)}`,
      },
    });
  } catch (error: any) {
    console.error("POST /api/docs error:", error);
    return NextResponse.json({ error: error?.message || "Document upload failed" }, { status: 500 });
  }
}
