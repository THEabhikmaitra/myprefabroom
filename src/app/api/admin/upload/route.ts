import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/authGuard";
import { validateUploadedImageFile, writeUploadedImageToPublic } from "@/lib/uploadImage";

const ALLOWED_BUCKETS = new Set(["icons", "photos", "textures", "presets", "badges", "kyc"]);

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN", "VENDOR"]);
    if (auth.error) return auth.error;

    const formData = await req.formData();
    const file = formData.get("file");
    const rawBucket = String(formData.get("bucket") || "photos").toLowerCase();
    const bucket = ALLOWED_BUCKETS.has(rawBucket) ? rawBucket : "photos";

    // Vendors may only upload into kyc via this admin/catalog uploader; brand logos use /api/vendor/upload
    if (auth.actor.role !== "ADMIN" && bucket !== "kyc") {
      return NextResponse.json({ error: "Only Admins can upload catalog assets" }, { status: 403 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing file field" }, { status: 400 });
    }

    const markAiGenerated =
      String(formData.get("aiGenerated") || "").toLowerCase() === "true" ||
      String(formData.get("aiGenerated") || "") === "1";

    const validated = await validateUploadedImageFile(file, { markAiGenerated });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: validated.status });
    }

    const saved = writeUploadedImageToPublic(validated.buffer, validated.ext, ["catalog", bucket]);
    return NextResponse.json({
      success: true,
      ...saved,
      aiGenerated: validated.aiGenerated,
      iptcDigitalSourceType: validated.iptcDigitalSourceType,
    });
  } catch (error: any) {
    console.error("POST /api/admin/upload error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
