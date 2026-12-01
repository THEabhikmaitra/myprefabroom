import { NextRequest, NextResponse } from "next/server";
import { getPublishedGuideBySlug } from "@/lib/seoEngine/guideReader";
import { prisma } from "@/lib/prisma";
import { resolveGeoPathSegments } from "@/lib/geo/resolveGeoPath";
import { currencySymbolFor } from "@/lib/geo/worldGeo";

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
          : "Verified Buyer Guide",
        footerLeft: `Reviewed by ${guide?.reviewerName || "Dr. Priya Nair"}`,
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

  if (kind === "location") {
    const resolved = resolveGeoPathSegments(slug.split("/"));
    if (!resolved) {
      return NextResponse.json(
        {
          title: "Prefab Rooms, Backyard Offices & Local Makers",
          badge: "Global 3D Studio",
          footerLeft: "Compare local prices & weather protection",
        },
        { headers: { "Cache-Control": "public, max-age=300" } }
      );
    }

    if (resolved.kind === "country") {
      return NextResponse.json(
        {
          title: `Prefab Rooms & Modular Studios in ${resolved.country.name}`,
          badge: `${resolved.country.code} • ${resolved.country.currency}`,
          footerLeft: `All states, cities & local prefab builders in ${resolved.country.name}`,
        },
        { headers: { "Cache-Control": "public, max-age=3600" } }
      );
    }

    if (resolved.kind === "state") {
      return NextResponse.json(
        {
          title: `Prefab Rooms & Cabins in ${resolved.state.name}, ${resolved.country.name}`,
          badge: `${resolved.state.code} • ${resolved.country.currency}`,
          footerLeft: `Every city, street delivery check & verified makers`,
        },
        { headers: { "Cache-Control": "public, max-age=3600" } }
      );
    }

    const sym = currencySymbolFor(resolved.currency);
    const locale = resolved.country.code === "IN" ? "en-IN" : "en-US";
    const locSeg = resolved.kind === "city" ? resolved.localitySeg : undefined;
    const nhSeg = resolved.kind === "city" ? resolved.neighborhoodSeg : undefined;
    const placeLabel = locSeg
      ? `${locSeg}, ${resolved.cityName}`
      : nhSeg
      ? `${nhSeg}, ${resolved.cityName}`
      : `${resolved.cityName}, ${resolved.state.name}`;

    return NextResponse.json(
      {
        title: `Prefab Rooms & Backyard Studios in ${placeLabel}`,
        badge: `From ${sym}${resolved.lowPrice.toLocaleString(locale)}`,
        footerLeft: `${resolved.country.name} • Local Makers, Weather Care & FAQs`,
      },
      { headers: { "Cache-Control": "public, max-age=3600" } }
    );
  }

  return NextResponse.json({ error: "invalid kind" }, { status: 400 });
}
