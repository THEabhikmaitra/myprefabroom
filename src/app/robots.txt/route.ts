import { NextResponse } from "next/server";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";

export const dynamic = "force-dynamic";

const AI_AND_ARCHIVE_BOTS = [
  "CCBot",
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "Applebot",
  "Applebot-Extended",
  "Meta-ExternalAgent",
  "FacebookBot",
  "Bytespider",
  "DuckAssistBot",
  "cohere-ai",
  "Diffbot",
  "YouBot",
] as const;

const ALLOWED_PUBLIC_PATHS = [
  "/",
  "/.well-known/ard.json",
  "/guides/",
  "/authors/",
  "/reviewers/",
  "/floorplans/",
  "/calculators/",
  "/marketplace",
  "/marketplace/",
  "/design/",
  "/designs",
  "/makers/",
  "/partners",
  "/prefab-rooms/",
  "/vendor",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/llms.txt",
  "/ai.txt",
  "/feed.xml",
] as const;

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl;
  const googleExtendedAllowed = (cfg.googleExtendedPolicy ?? "allow") !== "disallow";
  const googleOtherAllowed = (cfg.googleOtherPolicy ?? "disallow") === "allow";

  const lines: string[] = [
    "User-agent: *",
    ...ALLOWED_PUBLIC_PATHS.map((p) => `Allow: ${p}`),
    "Disallow: /admin",
    "Disallow: /orders",
    "Disallow: /api/",
    "",
    "# Google Search Generative AI features are controlled independently via Search Console & snippet tags;",
    "# Google-Extended controls Gemini/Vertex foundation training & non-Search grounding.",
    "User-agent: Google-Extended",
    ...(googleExtendedAllowed
      ? ["Allow: /", "Disallow: /admin", "Disallow: /orders", "Disallow: /api/"]
      : ["Disallow: /"]),
    "",
    "# GoogleOther controls non-Search R&D ad-hoc crawling without affecting Google Search.",
    "User-agent: GoogleOther",
    ...(googleOtherAllowed
      ? ["Allow: /", "Disallow: /admin", "Disallow: /orders", "Disallow: /api/"]
      : ["Disallow: /"]),
    "",
    ...AI_AND_ARCHIVE_BOTS.map((bot) => `User-agent: ${bot}`),
    ...ALLOWED_PUBLIC_PATHS.map((p) => `Allow: ${p}`),
    "Disallow: /admin",
    "Disallow: /orders",
    "Disallow: /api/",
    "",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    `Sitemap: ${baseUrl}/sitemap-locations.xml`,
    "",
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
