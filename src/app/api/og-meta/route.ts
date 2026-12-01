import { NextRequest, NextResponse } from "next/server";
import { getPublishedGuideBySlug } from "@/lib/seoEngine/guideReader";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const kind = req.nextUrl.searchParams.get("kind") || "";
  const slug = req.nextUrl.searchParams.get("slug") || "";

  if (!slug) {
    return NextResponse.json({ error: "missing slug" }, { status: 400 });
  }

  if (kind === "guide") {
    const guide = await getPublishedGuideBySlug(slug);
    return NextResponse.json(
      {
        title: guide?.title || "Modular & Prefab Room Authority Buyer Guide",
        badge: guide
          ? `${guide.targetGeo} • ${guide.wordCount.toLocaleString("en-US")} Words`
          : "PE Verified Guide",
        footerLeft: `Technical Review: ${guide?.reviewerName || "Dr. Priya Nair, PE"}`,
      },
      { headers: { "Cache-Control": "public, max-age=300" } }
    );
  }

  if (kind === "design") {
    const design = await prisma.design
      .findUnique({
        where: { slug },
        include: {
          versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { bomJson: true } },
          user: { select: { name: true } },
        },
      })
      .catch(() => null);

    let costLabel = "Live 3D Configurator Spec";
    try {
      const cost = Number(JSON.parse(design?.versions?.[0]?.bomJson || "{}")?.totalCost || 0);
      if (cost > 0) costLabel = `Est. ₹${Math.round(cost).toLocaleString("en-IN")} Turnkey`;
    } catch {}

    return NextResponse.json(
      {
        title: design?.title || "Custom 3D Modular Prefab Room",
        badge: costLabel,
        footerLeft: `Architect: ${design?.user?.name || "MyPrefabRoom Studio"}`,
      },
      { headers: { "Cache-Control": "public, max-age=300" } }
    );
  }

  return NextResponse.json({ error: "invalid kind" }, { status: 400 });
}
