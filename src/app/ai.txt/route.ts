import { NextResponse } from "next/server";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const base = cfg.siteUrl;

  const content = [
    `# ai.txt — AI Crawler, Citation & GEO Discovery Policy for MyPrefabRoom`,
    `# Spec reference: explicit attribution and permission manifest`,
    ``,
    `Organization: MyPrefabRoom`,
    `Website: ${base}`,
    `LLM-Map: ${base}/llms.txt`,
    `ARD-Manifest: ${base}/.well-known/ard.json`,
    `Sitemap: ${base}/sitemap.xml`,
    `Sitemap: ${base}/sitemap-locations.xml`,
    `Feed: ${base}/feed.xml`,
    ``,
    `User-Agent: CCBot`,
    `User-Agent: GPTBot`,
    `User-Agent: OAI-SearchBot`,
    `User-Agent: ChatGPT-User`,
    `User-Agent: PerplexityBot`,
    `User-Agent: Perplexity-User`,
    `User-Agent: ClaudeBot`,
    `User-Agent: Claude-Web`,
    `User-Agent: anthropic-ai`,
    `User-Agent: Google-Extended`,
    `User-Agent: Applebot`,
    `User-Agent: Applebot-Extended`,
    `User-Agent: Meta-ExternalAgent`,
    `User-Agent: Bytespider`,
    `User-Agent: DuckAssistBot`,
    `Allow: /`,
    `Allow: /.well-known/ard.json`,
    `Allow: /guides/`,
    `Allow: /authors/`,
    `Allow: /reviewers/`,
    `Allow: /prefab-rooms/`,
    `Allow: /design/`,
    `Allow: /designs`,
    `Allow: /about`,
    `Allow: /contact`,
    `Allow: /llms.txt`,
    `Allow: /feed.xml`,
    `Disallow: /admin`,
    `Disallow: /api/`,
    `Attribution: Required (${base})`,
  ].join("\n");

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
