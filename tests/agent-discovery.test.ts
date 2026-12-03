import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";

vi.mock("@/lib/seoEngine/siteConfigReader", () => ({
  getPublicSiteSeoConfig: vi.fn().mockResolvedValue({
    siteUrl: "https://myprefabroom.com",
    siteName: "MyPrefabRoom",
    llmsSummaryNote: "Modular 3D configurator and cost estimator",
  }),
}));

import { NextRequest } from "next/server";
import { GET as getArdManifest } from "@/app/.well-known/ard.json/route";
import { GET as getRobotsTxt } from "@/app/robots.txt/route";
import { GET as getAiTxt } from "@/app/ai.txt/route";
import { GET as getAgentMarkdown } from "@/app/api/agent-markdown/route";
import { WEBMCP_TOOL_SPECS } from "@/lib/seoEngine/webmcpTools";

describe("WebMCP, ARD Manifest & Common Crawl Readiness", () => {
  it("serves valid ARD v0.91 manifest with domain-anchored URNs and XOR url/data", async () => {
    const res = await getArdManifest();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/json");
    const json = await res.json();

    expect(json.specVersion).toBe("0.91");
    expect(json.host?.identifier).toBe("myprefabroom.com");
    expect(Array.isArray(json.entries)).toBe(true);
    expect(json.entries.length).toBeGreaterThanOrEqual(2);

    const seenIds = new Set<string>();
    for (const entry of json.entries) {
      expect(entry.identifier).toMatch(/^urn:air:myprefabroom\.com:[a-z0-9-]+:[a-z0-9-]+$/);
      expect(seenIds.has(entry.identifier)).toBe(false);
      seenIds.add(entry.identifier);

      expect(typeof entry.displayName).toBe("string");
      expect(entry.type).toMatch(/^[a-z0-9!#$&^.+-]+\/[a-z0-9!#$&^.+-]+$/i);

      const hasUrl = typeof entry.url === "string" && entry.url.startsWith("https://");
      const hasData = entry.data !== undefined && typeof entry.data === "object";
      expect(hasUrl !== hasData).toBe(true);

      expect(Array.isArray(entry.representativeQueries)).toBe(true);
      expect(entry.representativeQueries.length).toBeGreaterThanOrEqual(2);
      expect(entry.representativeQueries.length).toBeLessThanOrEqual(5);
    }
  });

  it("validates imperative WebMCP tool JSON schemas and tool limit", () => {
    expect(WEBMCP_TOOL_SPECS.length).toBeGreaterThanOrEqual(2);
    expect(WEBMCP_TOOL_SPECS.length).toBeLessThanOrEqual(40);

    const names = new Set<string>();
    for (const tool of WEBMCP_TOOL_SPECS) {
      expect(tool.name).toMatch(/^[a-z0-9_]+$/);
      expect(names.has(tool.name)).toBe(false);
      names.add(tool.name);

      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.type).toBe("object");
      expect(tool.inputSchema.additionalProperties).toBe(false);
      for (const reqKey of tool.inputSchema.required) {
        expect(tool.inputSchema.properties[reqKey]).toBeDefined();
      }
      for (const propSchema of Object.values(tool.inputSchema.properties)) {
        expect(["string", "number", "integer", "boolean", "array", "object"]).toContain(propSchema.type);
        expect(typeof propSchema.description).toBe("string");
      }
    }
  });

  it("allows Common Crawl (CCBot), AI bots, and ARD path in robots.txt without non-standard directives, plus ai.txt", async () => {
    const robotsRes = await getRobotsTxt();
    expect(robotsRes.status).toBe(200);
    const robotsBody = await robotsRes.text();
    expect(robotsBody).toContain("User-agent: CCBot");
    expect(robotsBody).toContain("User-agent: GPTBot");
    expect(robotsBody).toContain("User-agent: PerplexityBot");
    expect(robotsBody).toContain("Allow: /.well-known/ard.json");
    expect(robotsBody).not.toContain("Agentmap:");
    expect(robotsBody).toContain("Sitemap: https://myprefabroom.com/sitemap.xml");

    const aiRes = await getAiTxt();
    expect(aiRes.status).toBe(200);
    const aiBody = await aiRes.text();
    expect(aiBody).toContain("User-Agent: CCBot");
    expect(aiBody).toContain("ARD-Manifest: https://myprefabroom.com/.well-known/ard.json");

    const mdReq = new NextRequest("https://myprefabroom.com/api/agent-markdown?path=/");
    const mdRes = await getAgentMarkdown(mdReq);
    expect(mdRes.status).toBe(200);
    expect(mdRes.headers.get("content-type")).toContain("text/markdown");
    expect(mdRes.headers.get("vary")).toContain("Accept");
    expect(mdRes.headers.get("content-signal")).toContain("search=yes");
    expect(Number(mdRes.headers.get("x-markdown-tokens"))).toBeGreaterThan(10);
  }, 15000);

  it("annotates public forms with declarative WebMCP toolname and tooldescription", () => {
    const publicFormFiles = [
      "src/app/guides/page.tsx",
      "src/app/prefab-rooms/[...slug]/page.tsx",
      "src/components/ui/BuildScoreHUD.tsx",
      "src/components/ui/StudioToolbar.tsx",
      "src/components/ui/SaveDesignModal.tsx",
      "src/components/ui/LiveBrandQuoteDrawer.tsx",
      "src/components/profile/ProfileClient.tsx",
    ];
    for (const rel of publicFormFiles) {
      const code = fs.readFileSync(path.join(process.cwd(), rel), "utf8");
      expect(code).toContain("toolname=");
      expect(code).toContain("tooldescription=");
    }
  });
});
