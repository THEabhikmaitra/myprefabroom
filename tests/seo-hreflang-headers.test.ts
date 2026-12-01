import { describe, expect, it } from "vitest";
import {
  cleanCountryIso,
  resolveHreflangCodeForLocation,
  buildHreflangLanguages,
  extractGeoFromHeaders,
} from "@/lib/seoEngine/hreflang";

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
});
