import { NextResponse } from "next/server";
import { requireRole } from "@/lib/authGuard";
import { CONSOLIDATED_GUIDE_REDIRECTS } from "@/lib/seoEngine/guideConsolidation";
import { AUTHOR_PROFILES } from "@/lib/seoEngine/authorsCatalog";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import {
  fetchGscSearchAnalyticsRows,
  resolveGscCredentials,
} from "@/lib/seoEngine/gscQueryIntelligence";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireRole(["ADMIN"]);
  if (auth.error) return auth.error;

  const [cfg, guides, creds] = await Promise.all([
    getPublicSiteSeoConfig(),
    listPublishedGuideSummaries().catch(() => []),
    resolveGscCredentials(),
  ]);

  const gsc = creds
    ? await fetchGscSearchAnalyticsRows({
        siteUrl: cfg.siteUrl,
        creds,
        days: 28,
        dimensions: ["query"],
        rowLimit: 25,
      }).catch((err) => ({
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
