import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  decodeSceneFromQr,
  decodeSceneFromQrAsync,
  encodeSceneForQr,
  encodeSceneForQrCompressed,
  encodeSceneSbeBinary,
  type CompactArScene,
} from "@/lib/arSceneCodec";
import { decodeCbor, encodeCbor } from "@/lib/binary/cborCodec";
import {
  decodeGuideSyncProto,
  decodeQuoteCompareProto,
  encodeGuideSyncProto,
  encodeQuoteCompareProto,
} from "@/lib/binary/protoWireCodec";
import { decodeQuotesSbe, encodeQuotesSbe } from "@/lib/binary/quoteSbeCodec";
import {
  computeCabinWallsTransferable,
  computeCabinWallsWithOpenings,
  unpackCabinWallsTransferable,
} from "@/lib/cabinWallGeometry";
import {
  decodeBomSnapshot,
  decodeSceneSnapshot,
  encodeBomSnapshotCompact,
  encodeSceneSnapshotCompact,
} from "@/lib/sceneSnapshotCodec";
import type { CabinConfig } from "@/types";

describe("Binary Serialization Suite (SBE, Protobuf, CBOR, Deflate, Transferable, v8)", () => {
  const sampleScene: CompactArScene = {
    environment: "urban",
    dayNight: "night",
    cabins: [
      {
        id: "cab-1",
        type: "CABIN_20FT",
        position: [1.25, 0, -2.5],
        rotation: [0, 1.57, 0],
        wallFinish: "FINISH_DESERT_BEIGE",
        tier: 1,
        doors: [
          {
            id: "door-1",
            type: "DOOR_SLIDING_GLASS",
            position: [-0.8, 1.05, 1.23],
            rotation: [0, 0, 0],
            glassType: "GLASS_CLEAR_SG",
            frameMaterial: "FRAME_ALUM_CHARCOAL",
          },
        ],
        windows: [
          {
            id: "win-1",
            type: "WINDOW_PANORAMIC",
            position: [1.2, 1.35, 1.23],
            rotation: [0, 0, 0],
            glassType: "GLASS_TINTED_BLUE",
            frameMaterial: "FRAME_ALUM_WHITE",
          },
        ],
      },
      {
        id: "cab-far",
        type: "CUSTOM_DOCK_MODULE",
        position: [450.25, 2.5, -390.75],
        rotation: [0, 0, 0],
        wallFinish: "CUSTOM_CORAL_COAT",
        tier: 2,
        doors: [],
        windows: [],
      },
    ],
    equipment: [
      {
        id: "eq-1",
        type: "AC_SPLIT_INVERTER",
        brand: "Daikin",
        capacity: "1.5T",
        position: [0.5, 2.1, -1.0],
        rotation: [0, 0, 0],
        parentCabinId: "cab-1",
        mountZone: "WALL_INTERIOR",
      },
    ],
  };

  it("encodes QR scenes using compact SBE v2 (~60%+ smaller) + v3 deflate + preserves v1 JSON decode", async () => {
    const sbeToken = encodeSceneForQr(sampleScene);
    const jsonBaselineBytes = new TextEncoder().encode(JSON.stringify(sampleScene));
    const sbeBytes = encodeSceneSbeBinary(sampleScene);

    expect(sbeBytes.length).toBeLessThan(Math.round(jsonBaselineBytes.length * 0.45));

    const decodedSbe = decodeSceneFromQr(`#s=${sbeToken}`);
    expect(decodedSbe).not.toBeNull();
    expect(decodedSbe?.environment).toBe("urban");
    expect(decodedSbe?.dayNight).toBe("night");
    expect(decodedSbe?.cabins).toHaveLength(2);
    expect(decodedSbe?.cabins[0].wallFinish).toBe("FINISH_DESERT_BEIGE");
    expect(decodedSbe?.cabins[1].type).toBe("CUSTOM_DOCK_MODULE");
    expect(decodedSbe?.cabins[1].position[0]).toBeCloseTo(450.25, 2);
    expect(decodedSbe?.cabins[1].position[2]).toBeCloseTo(-390.75, 2);
    expect(decodedSbe?.equipment[0].brand).toBe("Daikin");

    // Legacy v1 JSON QR backwards compatibility check
    const legacyB64 = Buffer.from(JSON.stringify(sampleScene))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const decodedLegacy = decodeSceneFromQr(legacyB64);
    expect(decodedLegacy?.cabins).toHaveLength(2);
    expect(decodedLegacy?.environment).toBe("urban");

    // Deflate-raw SBE v3 async round-trip
    const zippedToken = await encodeSceneForQrCompressed(sampleScene);
    const decodedAsync = await decodeSceneFromQrAsync(zippedToken);
    expect(decodedAsync?.cabins[0].id).toBe("cab-1");
    expect(decodedAsync?.equipment[0].capacity).toBe("1.5T");
  });

  it("round-trips Design snapshot SBE2 and BOM CBOR strings alongside legacy JSON", () => {
    const packedScene = encodeSceneSnapshotCompact(sampleScene);
    expect(packedScene.startsWith("sbe2:")).toBe(true);
    expect(decodeSceneSnapshot(packedScene)?.cabins).toHaveLength(2);
    expect(decodeSceneSnapshot(JSON.stringify(sampleScene))?.environment).toBe("urban");

    const bom = {
      subtotal: 245000,
      gstAmount: 44100,
      grandTotal: 289100,
      items: [
        { code: "CABIN_20FT", qty: 1, rate: 185000 },
        { code: "AC_SPLIT_INVERTER", qty: 1, rate: 38500 },
      ],
    };
    const packedBom = encodeBomSnapshotCompact(bom);
    expect(packedBom.startsWith("cbor:")).toBe(true);
    expect(decodeBomSnapshot(packedBom)).toEqual(bom);
    expect(decodeBomSnapshot(JSON.stringify(bom))).toEqual(bom);
  });

  it("packs and unpacks Transferable ArrayBuffer wall cutout layouts cleanly", () => {
    const cabin: CabinConfig = {
      id: "cab-w",
      type: "CABIN_20FT",
      tier: 0,
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      wallFinish: "FINISH_DESERT_BEIGE",
      doors: [
        { id: "d1", type: "DOOR_SLIDING_GLASS", position: [-1.0, 1.05, 1.23], rotation: [0, 0, 0] },
      ],
      windows: [
        {
          id: "w1",
          type: "WINDOW_PANORAMIC",
          glassType: "GLASS_CLEAR_SG",
          frameMaterial: "FRAME_ALUM_CHARCOAL",
          position: [1.3, 1.35, 1.23],
          rotation: [0, 0, 0],
        },
      ],
    };

    const orig = computeCabinWallsWithOpenings(cabin, [cabin]);
    const transferableBuf = computeCabinWallsTransferable(cabin, [cabin]);
    expect(transferableBuf).toBeInstanceOf(ArrayBuffer);

    const unpacked = unpackCabinWallsTransferable(transferableBuf);
    expect(unpacked.front.apertures).toHaveLength(orig.front.apertures.length);
    expect(unpacked.front.pieces).toHaveLength(orig.front.pieces.length);
    expect(unpacked.front.jambs).toHaveLength(orig.front.jambs.length);
    for (let i = 0; i < orig.front.pieces.length; i++) {
      expect(unpacked.front.pieces[i].uNorm0).toBeCloseTo(orig.front.pieces[i].uNorm0, 4);
      expect(unpacked.front.pieces[i].vNormSpan).toBeCloseTo(orig.front.pieces[i].vNormSpan, 4);
    }
  });

  it("round-trips SBE, Protobuf, and CBOR payloads with smaller wire size than JSON", () => {
    const payload = {
      ratesPerInr: { INR: 1, USD: 0.0119, GBP: 0.0094, EUR: 0.011 },
      quotes: [
        {
          vendorId: "v-1",
          companyName: "Apex Modular Works",
          logoUrl: "/uploads/logo-1.webp",
          city: "Pune",
          countryCode: "IN",
          currency: "INR",
          phone: "+919800000001",
          rating: 4.85,
          leadDays: 14,
          transitDays: 3,
          totalEtaDays: 17,
          warrantyYears: 10,
          isSponsored: true,
          isPartnerFeatured: false,
          sponsoredBidAmt: 2500,
          adHeadline: "Fast Dispatch PUF Units",
          subtotal: 225000,
          tax: 40500,
          taxRatePct: 18,
          transportCost: 4800,
          craneOrAssemblyCost: 12000,
          totalCost: 282300,
          normalizedPriceInr: 282300,
          distanceKm: 66.5,
          distanceUnit: "km",
          inServiceArea: true,
          isLocalCountry: true,
          fulfillmentType: "LOCAL",
          incotermHint: "Ex-Works / Site Delivered",
          kycVerified: true,
          supportsMilestones: true,
          shipsInternationally: false,
          knockDownSupported: true,
          sellsRefurbished: true,
          refurbStockCount: 6,
          features: ["10-Yr Structural Warranty", "Ready in 14d", "Flat-Pack Narrow-Lane Delivery OK"],
        },
      ],
    };

    const jsonSize = Buffer.byteLength(JSON.stringify(payload), "utf8");
    const sbeBytes = encodeQuotesSbe(payload);
    const protoBytes = encodeQuoteCompareProto(payload);
    const cborBytes = encodeCbor(payload);

    expect(sbeBytes.length).toBeLessThan(jsonSize);
    expect(protoBytes.length).toBeLessThan(jsonSize);
    expect(cborBytes.length).toBeLessThan(jsonSize);

    const decSbe = decodeQuotesSbe(sbeBytes);
    const decProto = decodeQuoteCompareProto(protoBytes);
    const decCbor = decodeCbor<typeof payload>(cborBytes);

    expect(decSbe.quotes[0].companyName).toBe("Apex Modular Works");
    expect(decSbe.quotes[0].totalCost).toBe(282300);
    expect(decSbe.quotes[0].kycVerified).toBe(true);
    expect(decSbe.ratesPerInr.USD).toBeCloseTo(0.0119, 4);

    expect(decProto.quotes[0].companyName).toBe("Apex Modular Works");
    expect(decProto.quotes[0].totalCost).toBe(282300);
    expect(decProto.quotes[0].features).toHaveLength(3);

    expect(decCbor).toEqual(payload);
  });

  it("decodes signed Protobuf/CBOR payloads cleanly in /api/guides/sync", async () => {
    process.env.SEO_SYNC_SECRET = "test-binary-sync-secret";
    const syncBundle = {
      slug: "consolidated-old-slug",
      status: "CONSOLIDATED",
      targetGeo: "US",
      wordCount: 2500,
      reviewerName: "Elena Rostova, PE",
    };

    vi.resetModules();
    vi.doMock("@/lib/prisma", () => ({
      prisma: {
        seoPost: {
          updateMany: vi.fn(async () => ({ count: 1 })),
        },
      },
    }));

    const { POST } = await import("@/app/api/guides/sync/route");
    const protoBytes = encodeGuideSyncProto(syncBundle);
    expect(decodeGuideSyncProto(protoBytes).slug).toBe("consolidated-old-slug");

    const sig = crypto
      .createHmac("sha256", "test-binary-sync-secret")
      .update(Buffer.from(protoBytes))
      .digest("hex");

    const req = new NextRequest("http://localhost:3005/api/guides/sync", {
      method: "POST",
      headers: {
        "content-type": "application/x-protobuf",
        "x-seo-signature": sig,
      },
      body: Buffer.from(protoBytes),
    });

    const res = await POST(req);
    vi.doUnmock("@/lib/prisma");
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.slug).toBe("consolidated-old-slug");
  }, 15000);
});
