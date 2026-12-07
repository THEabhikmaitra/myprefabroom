import { NextRequest, NextResponse } from "next/server";
import { getProfileBySlugAsync } from "@/lib/seoEngine/authorProfileStore";

function escapeXml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function initialsFromName(name: string): string {
  const parts = String(name || "MP")
    .replace(/\b(Dr|Er|Prof)\.?\s+/gi, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "MP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const cleanSlug = decodeURIComponent(String(params.slug || "")).replace(/\.svg$/i, "");
  const profile = await getProfileBySlugAsync(cleanSlug);

  const name = profile?.name || "MyPrefabRoom Desk";
  const cc = (profile?.countryCode || "GLB").toUpperCase();
  const isReviewer = profile?.profileType === "REVIEWER";
  const initials = escapeXml(initialsFromName(name));
  const badgeText = escapeXml(cc.slice(0, 4));

  const gradA = isReviewer ? "#0284c7" : "#059669";
  const gradB = isReviewer ? "#0f766e" : "#047857";
  const ring = isReviewer ? "#38bdf8" : "#34d399";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" role="img" aria-label="${escapeXml(name)}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${gradA}"/>
      <stop offset="100%" stop-color="${gradB}"/>
    </linearGradient>
  </defs>
  <rect width="160" height="160" rx="80" fill="url(#bg)"/>
  <circle cx="80" cy="80" r="74" fill="none" stroke="${ring}" stroke-width="3" stroke-opacity="0.75"/>
  <text x="80" y="91" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, sans-serif" font-size="52" font-weight="800" fill="#ffffff" letter-spacing="1">${initials}</text>
  <rect x="48" y="122" width="64" height="24" rx="12" fill="#0f172a" fill-opacity="0.88" stroke="${ring}" stroke-width="1.5"/>
  <text x="80" y="138" text-anchor="middle" font-family="ui-monospace, SFMono-Regular, monospace" font-size="11" font-weight="700" fill="#f8fafc">${badgeText}</text>
</svg>`;

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
