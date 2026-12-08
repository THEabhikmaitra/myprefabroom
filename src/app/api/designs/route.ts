import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import fs from "fs";
import path from "path";
import { encodeCbor } from "@/lib/binary/cborCodec";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const idParam = searchParams.get("id");
    const isPublicOnly = searchParams.get("public") === "true";
    const queryText = (searchParams.get("q") || "").trim().toLowerCase();
    const session = await getServerSession(authOptions);

    if (idParam) {
      const single = await prisma.design.findFirst({
        where: { OR: [{ id: idParam }, { slug: idParam }] },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          user: { select: { id: true, name: true, role: true } },
        },
      });
      return NextResponse.json({ designs: single ? [single] : [], design: single });
    }

    const where: any = {};
    if (isPublicOnly) {
      where.isPublic = true;
    } else if ((session?.user as any)?.id) {
      where.userId = (session?.user as any).id;
    } else {
      where.isPublic = true;
    }

    let designs = await prisma.design.findMany({
      where,
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
          take: 1,
        },
        user: {
          select: { id: true, name: true, role: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: isPublicOnly ? 60 : undefined,
    });

    if (queryText) {
      designs = designs.filter(
        (d) =>
          d.title.toLowerCase().includes(queryText) ||
          (d.description || "").toLowerCase().includes(queryText) ||
          (d.user?.name || "").toLowerCase().includes(queryText)
      );
    }

    if (
      searchParams.get("format") === "cbor" ||
      (req.headers.get("accept") || "").includes("application/cbor")
    ) {
      const bin = encodeCbor({ designs });
      return new NextResponse(Buffer.from(bin), {
        headers: {
          "Content-Type": "application/cbor",
          "Cache-Control": "no-store",
        },
      });
    }

    return NextResponse.json({ designs });
  } catch (error: any) {
    console.error("GET /api/designs error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["BUYER", "VENDOR", "ADMIN"]);
    if (auth.error) return auth.error;

    const userId = auth.actor.id;
    const body = await req.json();
    const {
      title,
      description,
      isPublic = true,
      commitNote = "Initial layout",
      sceneJson,
      bomJson,
      snapshotBase64,
      parentSlug,
    } = body;

    const cleanTitle = String(title || "").trim().slice(0, 120);
    const cleanDesc = description ? String(description).trim().slice(0, 500) : null;
    const cleanParentSlug = typeof parentSlug === "string" ? parentSlug.trim().slice(0, 140) : "";
    const serializedScene = typeof sceneJson === "string" ? sceneJson : JSON.stringify(sceneJson);
    const serializedBom =
      bomJson === undefined || bomJson === null
        ? "{}"
        : typeof bomJson === "string"
        ? bomJson
        : JSON.stringify(bomJson);

    if (!cleanTitle || !serializedScene) {
      return NextResponse.json({ error: "Title and scene configuration required" }, { status: 400 });
    }

    const slugBase = cleanTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
    const slug = `${slugBase || "room"}-${Math.random().toString(36).substring(2, 7)}`;

    let previewImagePath: string | null = null;
    if (typeof snapshotBase64 === "string" && snapshotBase64.startsWith("data:image/")) {
      try {
        const mimeMatch = snapshotBase64.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
        if (mimeMatch) {
          const extRaw = mimeMatch[1].toLowerCase();
          const ext = extRaw === "jpeg" ? "jpg" : extRaw;
          const uploadsDir = path.join(process.cwd(), "public", "uploads", "previews");
          if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
          }
          const fileName = `${slug}.${ext}`;
          const filePath = path.join(uploadsDir, fileName);
          fs.writeFileSync(filePath, Buffer.from(mimeMatch[2], "base64"));
          previewImagePath = `/uploads/previews/${fileName}`;
        }
      } catch (err) {
        console.error("Snapshot save warning:", err);
      }
    }

    const parentDesign = cleanParentSlug
      ? await prisma.design.findUnique({
          where: { slug: cleanParentSlug },
          select: { id: true },
        })
      : null;

    const design = await prisma.$transaction(async (tx) => {
      if (parentDesign) {
        await tx.design.update({
          where: { id: parentDesign.id },
          data: { remixCount: { increment: 1 } },
        });
      }

      const created = await tx.design.create({
        data: {
          userId,
          title: cleanTitle,
          slug,
          description: cleanDesc,
          isPublic: Boolean(isPublic),
          parentDesignId: parentDesign?.id ?? null,
          previewImage: previewImagePath,
          versions: {
            create: [
              {
                versionNumber: 1,
                commitNote: String(commitNote || "Initial layout").slice(0, 180),
                sceneJson: serializedScene,
                bomJson: serializedBom,
                snapshotUrl: previewImagePath,
              },
            ],
          },
        },
        include: {
          versions: true,
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { xp: { increment: 150 } },
      });

      return created;
    });

    return NextResponse.json({ design, success: true });
  } catch (error: any) {
    console.error("POST /api/designs error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
