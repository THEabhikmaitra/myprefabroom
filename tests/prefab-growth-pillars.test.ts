import { describe, expect, it } from "vitest";
import { ROOM_PRESETS, getRoomPresetByCode } from "@/lib/roomPresets";
import {
  calculateCraneAndDeliveryAccess,
  calculateSolarAndThermalSizing,
  computePrefabBom,
} from "@/lib/prefabBomCalculator";
import { isLocalUploadAvailable, resolveValidPreviewImage } from "@/lib/previewImageResolver";
import { buildSchemaJsonLd } from "@/lib/seoEngine/guideReader";
import { PARTNER_SERVICE_MODULES, PARTNER_TRACKS } from "@/lib/partners/partnerCatalog";
import { PREFAB_NICHE_TOPICS } from "@/lib/seoEngine/prefabNicheTopics";
import nextConfig from "../next.config.mjs";

describe("Prefab Growth Pillars (Blueprints, Calculators, Image Hygiene, VideoObject, Partners)", () => {
  it("exposes 18+ unique prefab blueprints that price cleanly via shared BOM engine", () => {
    expect(ROOM_PRESETS.length).toBeGreaterThanOrEqual(18);
    const ids = new Set(ROOM_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(ROOM_PRESETS.length);

    for (const preset of ROOM_PRESETS) {
      expect(getRoomPresetByCode(preset.id)?.title).toBe(preset.title);
      const bom = computePrefabBom({ cabins: preset.cabins, equipment: preset.equipment });
      expect(bom.items.length).toBeGreaterThan(0);
      expect(bom.subtotal).toBeGreaterThan(0);
      expect(bom.totalCost).toBeGreaterThan(bom.subtotal);
    }
  });

  it("flags narrow roads / low wires / terrace cranes for knock-down flat-pack switch and zeros self-pickup freight", () => {
    const narrow = calculateCraneAndDeliveryAccess({
      cabinSize: "20FT",
      moduleCount: 1,
      stories: 1,
      placementLevel: "GROUND",
      roadWidthFt: 10,
      gateClearWidthFt: 12,
      overheadWireHeightFt: 24,
      distanceKm: 100,
      deliveryMode: "READY_BUILT",
    });
    expect(narrow.isNarrowRoad).toBe(true);
    expect(narrow.shouldSwitchToKnockDown).toBe(true);

    const pickup = calculateCraneAndDeliveryAccess({
      cabinSize: "40FT",
      moduleCount: 2,
      stories: 2,
      placementLevel: "GROUND",
      roadWidthFt: 20,
      gateClearWidthFt: 16,
      overheadWireHeightFt: 30,
      distanceKm: 200,
      deliveryMode: "SELF_PICKUP",
    });
    expect(pickup.transportCost).toBe(0);
    expect(pickup.craneOrAssemblyCost).toBe(0);
  });

  it("sizes solar PV, battery bank and insulation R-values consistently", () => {
    const eps = calculateSolarAndThermalSizing({
      floorAreaSqFt: 320,
      climateZone: "HOT_DRY",
      insulationCore: "EPS_50MM",
      occupancyCount: 4,
      offGridHoursBackup: 8,
    });
    const canopy = calculateSolarAndThermalSizing({
      floorAreaSqFt: 320,
      climateZone: "HOT_DRY",
      insulationCore: "PUF_75MM_CANOPY",
      occupancyCount: 4,
      offGridHoursBackup: 8,
    });
    expect(canopy.envelopeRValueImperial).toBeGreaterThan(eps.envelopeRValueImperial);
    expect(canopy.envelopeUValueWPerM2K).toBeLessThan(eps.envelopeUValueWPerM2K);
    expect(canopy.recommendedSolarKw).toBeGreaterThanOrEqual(2);
    expect(canopy.batteryBankKwh).toBeGreaterThan(0);
  });

  it("resolves missing upload previews to OG fallback and guards path traversal", () => {
    expect(isLocalUploadAvailable("/uploads/previews/my-custom-room-52z3e.jpg")).toBe(false);
    expect(isLocalUploadAvailable("/uploads/../../package.json")).toBe(false);
    expect(
      resolveValidPreviewImage(
        "/uploads/previews/my-custom-room-52z3e.jpg",
        "/design/my-custom-room-52z3e/opengraph-image"
      )
    ).toBe("/design/my-custom-room-52z3e/opengraph-image");
    expect(isLocalUploadAvailable("/uploads/previews/my-custom-room-o9j7h.png")).toBe(true);
  });

  it("emits VideoObject schema node for guides with linked 3D presets or custom video metadata", () => {
    const graphObj = buildSchemaJsonLd({
      slug: "site-office-20ft-guide",
      title: "20ft Site Office Cabin Price & Specs",
      metaDesc: "Complete 20ft site office breakdown.",
      keyword: "portable site office cabin",
      targetGeo: "IN",
      authorName: "Arjun Mehta",
      authorRole: "Modular Specialist",
      reviewerName: "Dr. Priya Nair",
      reviewerCreds: "PE Structural",
      reviewedAt: "2026-10-01T00:00:00Z",
      faqs: [],
      linkedPresetCode: "site-office-20x8",
      wordCount: 5200,
    });
    const graph: any[] = graphObj["@graph"];
    const videoNode = graph.find((n) => n["@type"] === "VideoObject");
    expect(videoNode).toBeTruthy();
    expect(videoNode.embedUrl).toContain("site-office-20x8");
  });

  it("defines 4 pure-service Prefab Partner tracks and unique niche SEO topic slugs", () => {
    expect(PARTNER_TRACKS).toHaveLength(4);
    expect(PARTNER_SERVICE_MODULES.length).toBeGreaterThanOrEqual(6);
    for (const t of PARTNER_TRACKS) {
      expect(t.indicativeMonthlyInr).toBeGreaterThan(0);
      expect(t.deliverables.length).toBeGreaterThanOrEqual(3);
    }

    const slugs = new Set(PREFAB_NICHE_TOPICS.map((t) => t.slug));
    expect(slugs.size).toBe(PREFAB_NICHE_TOPICS.length);
  });

  it("allows WebGL 3D iframe embedding on /embed/(.*) while keeping SAMEORIGIN on app pages", async () => {
    expect(typeof nextConfig.headers).toBe("function");
    const headerRules = await nextConfig.headers!();
    const embedRule = headerRules.find((r) => r.source === "/embed/(.*)");
    const appRule = headerRules.find((r) => r.source === "/((?!embed/).*)");

    expect(embedRule).toBeDefined();
    expect(appRule).toBeDefined();

    const embedHeaders = Object.fromEntries(embedRule!.headers.map((h) => [h.key, h.value]));
    const appHeaders = Object.fromEntries(appRule!.headers.map((h) => [h.key, h.value]));

    expect(embedHeaders["X-Frame-Options"]).toBeUndefined();
    expect(embedHeaders["Content-Security-Policy"]).toContain("frame-ancestors *");
    expect(embedHeaders["Content-Security-Policy"]).toContain("'unsafe-eval'");
    expect(embedHeaders["Content-Security-Policy"]).toContain("worker-src 'self' blob:");
    expect(embedHeaders["Content-Security-Policy"]).toContain("connect-src 'self' data: blob:");

    expect(appHeaders["X-Frame-Options"]).toBe("SAMEORIGIN");
    expect(appHeaders["Content-Security-Policy"]).toContain("frame-ancestors 'self'");
  });
});
