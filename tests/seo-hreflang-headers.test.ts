import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import {
  cleanCountryIso,
  resolveHreflangCodeForLocation,
  buildHreflangLanguages,
  extractGeoFromHeaders,
} from "@/lib/seoEngine/hreflang";
import { middleware } from "@/middleware";
import { metadata as vendorMetadata } from "@/app/vendor/layout";

describe("Dynamic Geo Hreflang Engine", () => {
  it("normalizes country ISO codes and rejects placeholders", () => {
    expect(cleanCountryIso(" in ")).toBe("IN");
    expect(cleanCountryIso("us")).toBe("US");
    expect(cleanCountryIso("XX")).toBe("");
    expect(cleanCountryIso("T1")).toBe("");
    expect(cleanCountryIso("123")).toBe("");
    expect(cleanCountryIso("")).toBe("");
  });

  it("resolves hreflang from IP country first, then Accept-Language, then fallback", () => {
    expect(resolveHreflangCodeForLocation("IN")).toBe("en-IN");
    expect(resolveHreflangCodeForLocation("US")).toBe("en-US");
    expect(resolveHreflangCodeForLocation("GB")).toBe("en-GB");
    expect(resolveHreflangCodeForLocation("DE")).toBe("de-DE");
    expect(resolveHreflangCodeForLocation("BR")).toBe("pt-BR");
    expect(resolveHreflangCodeForLocation("", "fr-FR,fr;q=0.9,en;q=0.8")).toBe("fr-FR");
    expect(resolveHreflangCodeForLocation("", "de;q=0.9")).toBe("de");
    expect(resolveHreflangCodeForLocation("", "")).toBe("en-US");
  });

  it("prioritizes visitor location hreflang first in alternates map alongside x-default", () => {
    const inMap = buildHreflangLanguages("/prefab-rooms/mumbai", {
      detectedCountry: "IN",
      siteUrl: "https://myprefabroom.com",
    });
    const keys = Object.keys(inMap);
    expect(keys[0]).toBe("en-IN");
    expect(inMap["en-IN"]).toBe("https://myprefabroom.com/prefab-rooms/mumbai");
    expect(inMap["x-default"]).toBe("https://myprefabroom.com/prefab-rooms/mumbai");
    expect(inMap["en-GB"]).toBe("https://myprefabroom.com/prefab-rooms/mumbai");

    const frMap = buildHreflangLanguages("/", {
      detectedCountry: "FR",
      siteUrl: "https://myprefabroom.com",
    });
    expect(Object.keys(frMap)[0]).toBe("fr-FR");
    expect(frMap["fr-FR"]).toBe("https://myprefabroom.com");
  });

  it("extracts geo country headers in priority order", () => {
    const h = new Headers({
      "cf-ipcountry": "IN",
      "x-vercel-ip-country": "US",
      "accept-language": "en-IN,en;q=0.9",
    });
    expect(extractGeoFromHeaders(h)).toEqual({
      detectedCountry: "IN",
      acceptLanguage: "en-IN,en;q=0.9",
    });
  });

  it("redirects http:// Cloudflare requests 301 to https:// without looping HTTPS or localhost", () => {
    const httpReq = new NextRequest("http://myprefabroom.com/guides?geo=US", {
      headers: {
        host: "myprefabroom.com",
        "cf-visitor": '{"scheme":"http"}',
      },
    });
    const httpRes = middleware(httpReq);
    expect(httpRes.status).toBe(301);
    expect(httpRes.headers.get("location")).toBe("https://myprefabroom.com/guides?geo=US");

    const httpsReq = new NextRequest("https://myprefabroom.com/guides", {
      headers: {
        host: "myprefabroom.com",
        "cf-visitor": '{"scheme":"https"}',
      },
    });
    const httpsRes = middleware(httpsReq);
    expect(httpsRes.status).toBe(200);
    expect(httpsRes.headers.get("x-robots-tag")).toContain("index, follow");
  });

  it("enforces /vendor canonical, followable guides pagination, and clean sitemap hygiene", () => {
    expect(vendorMetadata.alternates?.canonical).toBe("/vendor");
    const guidesPage = fs.readFileSync(path.join(process.cwd(), "src/app/guides/page.tsx"), "utf8");
    expect(guidesPage).toContain('aria-label="Guides archive pagination"');
    const paginationSection = guidesPage.slice(guidesPage.indexOf('aria-label="Guides archive pagination"'));
    expect(paginationSection).not.toContain('rel="nofollow"');

    const sitemapSrc = fs.readFileSync(path.join(process.cwd(), "src/app/sitemap.ts"), "utf8");
    expect(sitemapSrc).not.toContain("/feed.xml");
    expect(sitemapSrc).not.toContain("...cityRoutes");
  });
});
