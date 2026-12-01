import { NextResponse } from "next/server";
import { State } from "country-state-city";
import { prisma } from "@/lib/prisma";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { toGeoSlug } from "@/lib/geo/worldGeo";

export const dynamic = "force-dynamic";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl;
  const today = new Date().toISOString().split("T")[0];

  const urls: string[] = [];
  const allStates = State.getAllStates();
  for (const st of allStates) {
    urls.push(`${baseUrl}/prefab-rooms/${st.countryCode.toLowerCase()}/${toGeoSlug(st.name)}`);
    if (urls.length >= 25000) break;
  }

  const cachedCities = await prisma.geoZoneCache
    .findMany({
      select: { countryCode: true, stateCode: true, citySlug: true },
      take: 15000,
    })
    .catch(() => []);

  for (const ct of cachedCities) {
    urls.push(
      `${baseUrl}/prefab-rooms/${ct.countryCode.toLowerCase()}/${toGeoSlug(ct.stateCode)}/${ct.citySlug}`
    );
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url><loc>${escXml(u)}</loc><lastmod>${today}</lastmod><changefreq>weekly</changefreq><priority>0.65</priority></url>`
  )
  .join("\n")}
</urlset>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
