import { describe, expect, it } from "vitest";
import { buildBlueprintSvg } from "@/lib/blueprint2d";
import { checkRateLimit } from "@/lib/rateLimit";
import { calculateSiteLogistics, DEFAULT_LOGISTICS_CONFIG, defaultsToVendorLogistics } from "@/lib/logisticsEngine";

describe("Blueprint, Logistics & Rate Limiting", () => {
  it("generates scaled SVG floorplan containing cabin dimensions", () => {
    const svg = buildBlueprintSvg(
      [
        {
          id: "c1",
          type: "CABIN_20FT",
          tier: 0,
          position: [0, 0, 0],
          rotation: [0, 0, 0],
          wallFinish: "FINISH_WOOD",
          doors: [],
          windows: [],
        },
      ],
      [],
      { items: [], subtotal: 245000, foundationOrCanopyCost: 0, tax: 44100, transportCost: 0, craneOrAssemblyCost: 0, totalCost: 289100 }
    );
    expect(svg).toContain("<svg");
    expect(svg).toContain("6.06m (20ft) x 2.44m (8ft)");
  });

  it("enforces sliding window rate limits cleanly", () => {
    const key = `vitest-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("computes site logistics crane fees for ground vs terrace", () => {
    const vCfg = defaultsToVendorLogistics(DEFAULT_LOGISTICS_CONFIG);
    const ground = calculateSiteLogistics(
      [{ id: "c1", type: "CABIN_20FT", tier: 0, position: [0, 0, 0], rotation: [0, 0, 0], wallFinish: "FINISH_WOOD", doors: [], windows: [] }],
      { condition: "NEW", deliveryMode: "READY_BUILT", distanceKm: 50, roadWidth: "WIDE", placementLevel: "GROUND", insulationTier: "STANDARD" },
      vCfg,
      DEFAULT_LOGISTICS_CONFIG
    );
    const terrace = calculateSiteLogistics(
      [{ id: "c1", type: "CABIN_20FT", tier: 0, position: [0, 0, 0], rotation: [0, 0, 0], wallFinish: "FINISH_WOOD", doors: [], windows: [] }],
      { condition: "NEW", deliveryMode: "READY_BUILT", distanceKm: 50, roadWidth: "WIDE", placementLevel: "TERRACE", insulationTier: "STANDARD" },
      vCfg,
      DEFAULT_LOGISTICS_CONFIG
    );
    expect(terrace.craneOrAssemblyCost).toBeGreaterThan(ground.craneOrAssemblyCost);
  });
});
