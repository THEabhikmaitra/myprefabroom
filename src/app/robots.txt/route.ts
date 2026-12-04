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
  "Google-Extended",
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
  "/design/",
  "/designs",
  "/prefab-rooms/",
  "/about",
  "/contact",
  "/privacy",
  "/llms.txt",
  "/ai.txt",
  "/feed.xml",
] as const;

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl;

  const lines: string[] = [
    "User-agent: *",
    ...ALLOWED_PUBLIC_PATHS.map((p) => `Allow: ${p}`),
    "Disallow: /admin",
    "Disallow: /orders",
    "Disallow: /api/",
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
