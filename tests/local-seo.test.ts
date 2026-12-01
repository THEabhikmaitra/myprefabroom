import { describe, expect, it } from "vitest";
import { buildHumanizedLocalContent, classifyClimateBand } from "@/lib/geo/localContentEngine";
import { buildLocationSeoGraph } from "@/lib/geo/localSeoSchema";

describe("Local Humanized Content & Local SEO Schema", () => {
  it("classifies local weather bands accurately and emits zero technical jargon", () => {
    expect(classifyClimateBand("IN", "Mumbai", 19.076, 72.8777)).toBe("tropical-humid");
    expect(classifyClimateBand("AE", "Dubai", 25.2048, 55.2708)).toBe("arid-hot");
    expect(classifyClimateBand("CA", "Toronto", 43.6532, -79.3832)).toBe("cold-snow");
    expect(classifyClimateBand("GB", "London", 51.5074, -0.1278)).toBe("temperate-rainy");

    const content = buildHumanizedLocalContent({
      countryCode: "US",
      countryName: "United States",
      stateName: "Texas",
      cityName: "Austin",
      citySlug: "austin",
      currency: "USD",
      lowPrice: 18500,
      highPrice: 115000,
      lat: 30.2672,
      lng: -97.7431,
      zones: [{ slug: "east-austin", name: "East Austin", localities: ["Holly", "Mueller"] }],
      activeNeighborhood: "East Austin",
      activeLocality: "Mueller",
    });

    const corpus = JSON.stringify(content);
    expect(corpus).toContain("Mueller");
    expect(corpus).toContain("Austin");
    expect(corpus).not.toMatch(/E-E-A-T|YMYL|R-value|kN\/m²|vapor barrier|PUF conductivity|—/i);
    expect(content.faqs.length).toBeGreaterThanOrEqual(5);
    expect(content.careTips.length).toBe(4);
    expect(content.hiddenCosts.length).toBe(4);
    expect(content.depositChecklist.length).toBe(4);
  });

  it("emits FAQPage, Service, LocalBusiness GeoCoordinates+GeoCircle & vendor nodes", () => {
    const content = buildHumanizedLocalContent({
      countryCode: "IN",
      countryName: "India",
      stateName: "Maharashtra",
      cityName: "Pune",
      citySlug: "pune",
      currency: "INR",
      lowPrice: 245000,
      highPrice: 1450000,
      lat: 18.5204,
      lng: 73.8567,
      zones: [{ slug: "west-it-corridor", name: "Hinjewadi & Baner", localities: ["Baner", "Wakad"] }],
    });

    const { jsonLd } = buildLocationSeoGraph({
      siteUrl: "https://myprefabroom.com",
      pageUrl: "https://myprefabroom.com/prefab-rooms/in/maharashtra/pune",
      countryCode: "IN",
      countryName: "India",
      stateName: "Maharashtra",
      stateSlug: "maharashtra",
      cityName: "Pune",
      citySlug: "pune",
      streetAddress: "Sector 7, Pimpri-Chinchwad MIDC",
      postalCode: "411019",
      telephone: "+91-20-4890-1004",
      currency: "INR",
      lowPrice: 245000,
      highPrice: 1450000,
      lat: 18.5204,
      lng: 73.8567,
      zones: [{ slug: "west-it-corridor", name: "Hinjewadi & Baner", localities: ["Baner", "Wakad"] }],
      vendors: [
        {
          id: "v-1",
          companyName: "Sahyadri Prefab Works",
          city: "Pune",
          streetAddress: "Plot 12, Chakan MIDC",
          postalCode: "410501",
          countryCode: "IN",
          stateCode: "MH",
          phone: "+91-98000-00001",
          rating: 4.8,
          leadDays: 12,
          warrantyYears: 5,
        },
      ],
      content,
    });

    const graph = jsonLd["@graph"] as Array<Record<string, any>>;
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    const service = graph.find((n) => n["@type"] === "Service");
    const hubs = graph.filter((n) => n["@type"] === "LocalBusiness");

    expect(faq?.mainEntity?.length).toBeGreaterThanOrEqual(5);
    expect(service?.serviceType).toBeTruthy();
    expect(hubs.length).toBe(2);
    expect(hubs[0].geo?.["@type"]).toBe("GeoCoordinates");
    expect(hubs[0].serviceArea?.["@type"]).toBe("GeoCircle");
    expect(hubs[1].name).toBe("Sahyadri Prefab Works");
    expect(hubs[1].address?.postalCode).toBe("410501");
  });
});
