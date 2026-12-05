import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authGuard";
import { CONSOLIDATED_GUIDE_REDIRECTS } from "@/lib/seoEngine/guideConsolidation";
import { AUTHOR_PROFILES } from "@/lib/seoEngine/authorsCatalog";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";

export const dynamic = "force-dynamic";

async function fetchGscAnalyticsSummary(siteUrl: string, creds: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const b64url = (obj: object) => Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
  const header = b64url({ alg: "RS256", typ: "JWT" });
  const payload = b64url({
    iss: creds.client_email,
    scope: "https://www.googleapis.com/auth/webmasters.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  });
  const signingInput = `${header}.${payload}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signingInput);
  const jwt = `${signingInput}.${signer.sign(creds.private_key, "base64url")}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
    signal: AbortSignal.timeout(5000),
  });
  const tokenJson = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenJson.access_token) {
    return {
      connected: false,
      note: tokenJson.error_description || tokenJson.error || `OAuth ${tokenRes.status}`,
      rows: [] as Array<{ query: string; clicks: number; impressions: number; ctr: number; position: number }>,
    };
  }

  const endDate = new Date().toISOString().slice(0, 10);
  const startDate = new Date(Date.now() - 28 * 86_400_000).toISOString().slice(0, 10);
  const propId = `sc-domain:${new URL(siteUrl).hostname.replace(/^www\./, "")}`;
  const queryUrl = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(propId)}/searchAnalytics/query`;

  const res = await fetch(queryUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      startDate,
      endDate,
      dimensions: ["query"],
      rowLimit: 12,
    }),
    signal: AbortSignal.timeout(6000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      connected: false,
      note: data?.error?.message || `GSC Search Analytics HTTP ${res.status}`,
      rows: [] as Array<{ query: string; clicks: number; impressions: number; ctr: number; position: number }>,
    };
  }

  const rows = Array.isArray(data.rows)
    ? data.rows.map((r: any) => ({
        query: String(r.keys?.[0] || ""),
        clicks: Number(r.clicks || 0),
        impressions: Number(r.impressions || 0),
        ctr: Math.round(Number(r.ctr || 0) * 1000) / 10,
        position: Math.round(Number(r.position || 0) * 10) / 10,
      }))
    : [];

  return {
    connected: true,
    note: `28d window (${startDate} -> ${endDate}) on ${propId}`,
    rows,
  };
}

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const [cfg, guides] = await Promise.all([
    getPublicSiteSeoConfig(),
    listPublishedGuideSummaries().catch(() => []),
  ]);

  let creds: { client_email: string; private_key: string } | null = null;
  try {
    const raw =
      process.env.GOOGLE_INDEXING_KEY_JSON ||
      (await prisma.siteSeoConfig.findUnique({ where: { id: "singleton" } }))?.googleServiceAcctJson ||
      "";
    if (raw.trim()) {
      const parsed = JSON.parse(raw.trim());
      if (parsed?.client_email && parsed?.private_key) creds = parsed;
    }
  } catch {
    creds = null;
  }

  const gsc = creds
    ? await fetchGscAnalyticsSummary(cfg.siteUrl, creds).catch((err) => ({
        connected: false,
        note: String(err?.message || err),
        rows: [],
      }))
    : {
        connected: false,
        note: "Service account not configured for webmasters.readonly Search Console query",
        rows: [],
      };

  const domainHost = new URL(cfg.siteUrl).hostname.replace(/^www\./, "");
  const gscResource = encodeURIComponent(`sc-domain:${domainHost}`);

  return NextResponse.json({
    siteUrl: cfg.siteUrl,
    controls: {
      googleExtendedPolicy: cfg.googleExtendedPolicy,
      googleOtherPolicy: cfg.googleOtherPolicy,
      snippetProtections: ["data-nosnippet on synthetic UI/disclaimers/benchmarks", "max-image-preview:large"],
      iptcUploadTagging: true,
      consolidatedRedirectCount: Object.keys(CONSOLIDATED_GUIDE_REDIRECTS).length,
      authorProfilesCount: AUTHOR_PROFILES.length,
      canonicalGuidesCount: guides.length,
    },
    gsc,
    searchConsoleLinks: {
      performanceReport: `https://search.google.com/search-console/performance/search-analytics?resource_id=${gscResource}`,
      crawlStats: `https://search.google.com/search-console/settings/crawl-stats?resource_id=${gscResource}`,
      removals: `https://search.google.com/search-console/removals?resource_id=${gscResource}`,
      merchantListings: `https://search.google.com/search-console/r/merchant-listings?resource_id=${gscResource}`,
    },
  });
}
