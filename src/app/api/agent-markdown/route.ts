import { NextRequest, NextResponse } from "next/server";
import { getPublishedGuideBySlug, listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { getContentYear } from "@/lib/seoEngine/humanizerPass";

export const dynamic = "force-dynamic";

function buildMarkdownResponse(markdown: string, canonicalUrl: string, status = 200) {
  const approxTokens = Math.max(1, Math.ceil(markdown.length / 4));
  return new NextResponse(markdown, {
    status,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Vary": "Accept",
      "X-Markdown-Tokens": String(approxTokens),
      "Content-Signal": "search=yes, ai-input=yes, ai-train=yes",
      "X-Robots-Tag": "index, follow",
      "Link": `<${canonicalUrl}>; rel="canonical"`,
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600",
    },
  });
}

/**
 * Serves clean, low-token Markdown when AI agents negotiate `Accept: text/markdown`.
 */
export async function GET(req: NextRequest) {
  const cfg = await getPublicSiteSeoConfig();
  const baseUrl = cfg.siteUrl.replace(/\/$/, "");
  const rawPath =
    req.headers.get("x-agent-target-path") ||
    req.nextUrl.searchParams.get("path") ||
    "/";
  const cleanPath = rawPath.startsWith("/") ? rawPath.split("?")[0] : "/";

  if (cleanPath.startsWith("/guides/")) {
    const rawSlug = cleanPath.slice("/guides/".length);
    let end = rawSlug.length;
    while (end > 0 && rawSlug.charCodeAt(end - 1) === 47) end -= 1;
    const slug = rawSlug.slice(0, end);
    if (/^[a-z0-9-]+$/i.test(slug)) {
      const guide = await getPublishedGuideBySlug(slug);
      if (guide) {
        const canonical = `${baseUrl}/guides/${guide.slug}`;
        const lines: string[] = [
          `# ${guide.title}`,
          ``,
          `- **Canonical URL**: ${canonical}`,
          `- **Target Market**: ${guide.targetGeo}`,
          `- **Prices Verified**: ${guide.priceVerifiedDate || String(getContentYear())}`,
          `- **Author**: ${guide.authorName} (${guide.authorRole})`,
          ...(guide.reviewerName ? [`- **Reviewed By**: ${guide.reviewerName} (${guide.reviewerCreds || "PE"})`] : []),
          ``,
          `> ${guide.tldrAnswer}`,
          ``,
        ];

        if (guide.keyStats?.length) {
          lines.push(`## Verified Benchmarks`, ``);
          for (const st of guide.keyStats) {
            lines.push(`- **${st.label}**: ${st.value} (${st.context})`);
          }
          lines.push(``);
        }

        const secs = guide.sections || [];
        for (let idx = 0; idx < secs.length; idx++) {
          const sec = secs[idx];
          lines.push(`## ${String(idx + 1).padStart(2, "0")}. ${sec.heading}`, ``, sec.markdown.trim(), ``);
        }

        if (guide.faqs?.length) {
          lines.push(`## Frequently Asked Questions (${guide.faqs.length})`, ``);
          for (const f of guide.faqs.slice(0, 25)) {
            lines.push(`### ${f.question}`, ``, f.answer, ``);
          }
        }

        if (guide.ymylDisclaimer) {
          lines.push(`## Planning & Cost Notice`, ``, guide.ymylDisclaimer, ``);
        }

        return buildMarkdownResponse(lines.join("\n"), canonical, 200);
      }
      return buildMarkdownResponse(`# Guide Not Found\n\nRequested path: ${cleanPath}\n`, `${baseUrl}/guides`, 404);
    }
  }

  const summaries = await listPublishedGuideSummaries();
  const topGuides = summaries.slice(0, 25);
  const canonical = `${baseUrl}${cleanPath === "/" ? "" : cleanPath}`;
  const overview = [
    `# MyPrefabRoom — Agent Markdown View`,
    ``,
    `> ${cfg.llmsSummaryNote}`,
    ``,
    `- **Interactive 3D Configurator**: ${baseUrl}/`,
    `- **All Engineering & Cost Guides (${summaries.length})**: ${baseUrl}/guides`,
    `- **Global Delivery Hubs**: ${baseUrl}/prefab-rooms`,
    `- **LLMs Index**: ${baseUrl}/llms.txt`,
    `- **AI Crawler Policy**: ${baseUrl}/ai.txt`,
    `- **ARD Discovery Manifest**: ${baseUrl}/.well-known/ard.json`,
    `- **XML Sitemap**: ${baseUrl}/sitemap.xml`,
    ``,
    `## Featured Buyer & Engineering Guides (${topGuides.length} of ${summaries.length})`,
    ``,
    ...topGuides.map((g) => `- [${g.title}](${baseUrl}/guides/${g.slug}) (${g.targetGeo} • ${g.wordCount} words): ${g.tldrAnswer}`),
    ``,
  ].join("\n");

  return buildMarkdownResponse(overview, canonical, 200);
}
