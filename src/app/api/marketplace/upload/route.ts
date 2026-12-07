import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/authGuard";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { validateUploadedImageFile, writeUploadedImageToPublic } from "@/lib/uploadImage";

export const dynamic = "force-dynamic";

/** Uploads a verified Porta cabin / container listing photo under /uploads/marketplace. */
export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const ip = getClientIp(req);
    const rl = checkRateLimit(`marketplace-upload:${auth.actor.id}:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many photo uploads. Wait a moment and retry." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing listing photo file" }, { status: 400 });
    }

    const validated = await validateUploadedImageFile(file);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: validated.status });
    }

    const saved = writeUploadedImageToPublic(validated.buffer, validated.ext, ["marketplace"]);
    return NextResponse.json({ success: true, ...saved });
  } catch (error: any) {
    console.error("POST /api/marketplace/upload error:", error);
    return NextResponse.json({ error: error?.message || "Photo upload failed" }, { status: 500 });
  }
}
