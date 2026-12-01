import { NextRequest } from "next/server";
import { fetchOgMeta, renderOgCard } from "@/lib/ogCardRenderer";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const kind = (req.nextUrl.searchParams.get("kind") || "location") as "guide" | "design" | "location";
  const slug = req.nextUrl.searchParams.get("slug") || "prefab-rooms";
  const meta = await fetchOgMeta(kind, slug);

  return renderOgCard({
    title: meta.title || "Prefab Rooms, Backyard Offices & Local Makers",
    badge: meta.badge || "Local Cost & Builders",
    footerLeft: meta.footerLeft || "MyPrefabRoom Local Estimator",
    footerRight: "Compare Makers & 3D Prices",
    brandLabel: "MyPrefabRoom Local",
    theme: kind === "design" ? "cyan" : "emerald",
  });
}
