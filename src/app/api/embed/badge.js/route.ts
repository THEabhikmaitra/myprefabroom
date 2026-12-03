import { NextRequest, NextResponse } from "next/server";
import { getPublicMakerBySlug } from "@/lib/vendors/publicMakerReader";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const makerParam = searchParams.get("maker") || "";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");

  const maker = makerParam ? await getPublicMakerBySlug(makerParam) : null;
  const company = (maker?.companyName || "Verified Prefab Maker").replace(/['"<>\\]/g, "");
  const rating = maker ? maker.rating.toFixed(1) : "4.8";
  const targetUrl = maker
    ? `${siteUrl}/makers/${encodeURIComponent(maker.slug)}`
    : `${siteUrl}/makers`;
  const studioUrl = maker
    ? `${siteUrl}/?vendor=${encodeURIComponent(maker.id)}`
    : siteUrl;

  // Self-contained Shadow DOM widget script — zero CSS bleed onto partner factory sites
  const script = `(function(){
  try {
    var s = document.currentScript;
    if (!s || !s.parentNode) return;
    var host = document.createElement('div');
    host.setAttribute('data-mpr-badge', '1');
    s.parentNode.insertBefore(host, s);
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' +
      '.mpr-card{font-family:system-ui,-apple-system,sans-serif;background:#0f172a;color:#f8fafc;border:1px solid rgba(16,185,129,.45);border-radius:14px;padding:12px 14px;max-width:340px;display:flex;align-items:center;justify-content:space-between;gap:12px;box-shadow:0 8px 24px rgba(2,6,23,.18)}' +
      '.mpr-title{font-size:13px;font-weight:800;margin:0 0 2px 0;color:#fff}' +
      '.mpr-sub{font-size:11px;color:#cbd5e1;margin:0}' +
      '.mpr-btn{background:#10b981;color:#022c22;text-decoration:none;font-size:11px;font-weight:800;padding:8px 12px;border-radius:10px;white-space:nowrap}' +
      '.mpr-link{color:#6ee7b7;text-decoration:none}' +
      '</style>' +
      '<div class="mpr-card">' +
      '<div>' +
      '<p class="mpr-title">${company} · ★ ${rating}</p>' +
      '<p class="mpr-sub"><a class="mpr-link" href="${targetUrl}" target="_blank" rel="noopener">Verified on MyPrefabRoom</a></p>' +
      '</div>' +
      '<a class="mpr-btn" href="${studioUrl}" target="_blank" rel="noopener">Customize in 3D</a>' +
      '</div>';
  } catch (e) {}
})();`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
