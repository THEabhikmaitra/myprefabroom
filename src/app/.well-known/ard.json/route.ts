import { NextResponse } from "next/server";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { WEBMCP_TOOL_SPECS } from "@/lib/seoEngine/webmcpTools";

export const dynamic = "force-dynamic";

export async function GET() {
  const cfg = await getPublicSiteSeoConfig();
  const base = cfg.siteUrl;
  let hostId = "myprefabroom.com";
  try {
    hostId = new URL(base).hostname;
  } catch {
    hostId = "myprefabroom.com";
  }

  const manifest = {
    specVersion: "0.91",
    host: {
      displayName: "MyPrefabRoom",
      identifier: hostId,
    },
    entries: [
      {
        identifier: `urn:air:${hostId}:catalog:llms-index`,
        displayName: "MyPrefabRoom Catalog & Prefab Cost Benchmarks",
        type: "text/markdown",
        url: `${base}/llms.txt`,
        representativeQueries: [
          "Compare 20ft and 40ft prefab room costs, PUF insulation, and crane charges",
          "Find verified prefab ADU, garden room, and rooftop cabin engineering guides",
          "Browse public 3D modular room configurations on MyPrefabRoom",
        ],
      },
      {
        identifier: `urn:air:${hostId}:feed:guides-rss`,
        displayName: "MyPrefabRoom Prefab Guides RSS Feed",
        type: "application/rss+xml",
        url: `${base}/feed.xml`,
        representativeQueries: [
          "List the latest published prefab construction, cost, and zoning permit guides",
          "Get recent E-E-A-T reviewed modular building articles from MyPrefabRoom",
        ],
      },
      {
        identifier: `urn:air:${hostId}:agent:configurator-card`,
        displayName: "MyPrefabRoom 3D Configurator & WebMCP Capabilities",
        type: "application/agent-card+json",
        data: {
          name: "MyPrefabRoom 3D Configurator & Quote Studio",
          url: base,
          description:
            "Browser-native 3D prefab room configurator with WebMCP tools for buyer guide search, location hub lookup, modular catalog specs, and live FX conversion.",
          capabilities: {
            webmcp: true,
            webmcpTools: WEBMCP_TOOL_SPECS.map((t) => ({
              name: t.name,
              title: t.title,
              description: t.description,
              inputSchema: t.inputSchema,
            })),
          },
          endpoints: {
            configurator: base,
            guides: `${base}/guides`,
            locations: `${base}/prefab-rooms`,
            llmsTxt: `${base}/llms.txt`,
            sitemap: `${base}/sitemap.xml`,
          },
        },
        representativeQueries: [
          "Design a 20ft backyard office pod or rooftop cabin in 3D",
          "Look up local prefab room delivery hubs and city pricing estimates",
          "Convert prefab room budgets across INR, USD, GBP, EUR, and AUD",
        ],
      },
    ],
  };

  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=600",
      "Access-Control-Allow-Origin": "*",
      "X-Robots-Tag": "index, follow",
    },
  });
}
