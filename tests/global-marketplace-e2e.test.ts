import { describe, expect, it } from "vitest";
import { getAllCountries } from "@/lib/geo/worldGeo";
import {
  STATIC_FX_PER_INR,
  convertCurrency,
  getDefaultTaxPctForCountry,
  getTaxLabelForCountry,
} from "@/lib/currency/fxEngine";
import { getCountryPlaybook } from "@/lib/global/countryPlaybook";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import { calculateSiteLogistics } from "@/lib/logisticsEngine";
import { filterAndRankVendors, type RankableVendorItem } from "@/lib/vendors/vendorRanking";
import { calculateMonthlyEmi } from "@/components/finance/IndicativeEmiCard";
import { decodeSceneFromShareParam, encodeSceneToShareParam } from "@/lib/browserShare";

describe("Global 250-Country Playbook, FX, Logistics & Vendor Ranking", () => {
  it("resolves FX rates for all 156 unique ISO currencies across all 250 countries", () => {
    const countries = getAllCountries();
    expect(countries.length).toBeGreaterThanOrEqual(250);

    const missing: string[] = [];
    for (const c of countries) {
      if (c.currency && !(c.currency in STATIC_FX_PER_INR)) {
        missing.push(`${c.code}:${c.currency}`);
      }
      const taxLabel = getTaxLabelForCountry(c.code, c.currency);
      const taxPct = getDefaultTaxPctForCountry(c.code, c.currency);
      expect(taxLabel.length).toBeGreaterThan(0);
      expect(taxPct).toBeGreaterThanOrEqual(0);
    }
    expect(missing).toEqual([]);
    expect(convertCurrency(100000, "INR", "NPR", STATIC_FX_PER_INR)).toBeCloseTo(160000, 0);
  });

  it("builds complete compliance, payment, permit & financing playbooks for every country", () => {
    const countries = getAllCountries();
    for (const c of countries) {
      const pb = getCountryPlaybook(c.code);
      expect(pb.countryCode).toBe(c.code);
      expect(pb.postalLabel.length).toBeGreaterThan(2);
      expect(pb.taxIdLabel.length).toBeGreaterThan(2);
      expect(pb.goodsClassification).toContain("9406");
      expect(pb.transitDocLabel.length).toBeGreaterThan(5);
      expect(pb.domesticPaymentRails.length).toBeGreaterThan(0);
      expect(pb.crossBorderRails.length).toBeGreaterThan(0);
      expect(pb.buyerPermitTicks.length).toBe(3);
      expect(pb.loanBySegment.RESIDENTIAL.shortTitle.length).toBeGreaterThan(2);
      expect(pb.financialRegulator.length).toBeGreaterThan(3);
      expect(pb.disclaimerShort.length).toBeGreaterThan(10);
    }
  });

  it("ensures all 18 blueprints include structural specs and multi-country BOM pricing", () => {
    for (const preset of ROOM_PRESETS) {
      expect(preset.specs).toBeDefined();
      expect(preset.specs?.sector).toBeTruthy();
      expect(preset.specs?.wallInsulation).toBeTruthy();
    }
    const deBom = computePrefabBom({
      cabins: ROOM_PRESETS[0].cabins,
      equipment: ROOM_PRESETS[0].equipment,
      countryCode: "DE",
      quantity: 3,
    });
    expect(deBom.gstRatePct).toBe(19);
    expect(deBom.items.every((i) => !/Tata|Jindal|Fenesta|Voltas|Havells/i.test(i.brand || ""))).toBe(true);
  });

  it("never leaks India-specific ₹0 or Tata Ace strings into non-IN logistics alerts", () => {
    const usAlerts = calculateSiteLogistics(
      ROOM_PRESETS[0].cabins,
      {
        condition: "NEW",
        deliveryMode: "READY_BUILT",
        distanceKm: 50,
        roadWidth: "NARROW",
        placementLevel: "TERRACE",
        overheadClearance: "WIRES_OR_GATE",
        insulationTier: "STANDARD",
      },
      undefined,
      null,
      "US"
    ).alerts;
    const text = usAlerts.map((a) => `${a.title} ${a.detail}`).join(" ");
    expect(text).not.toContain("₹");
    expect(text).not.toContain("Tata Ace");
    expect(text).not.toContain("Society NOC");
  });

  it("sorts strictly by Nearby, Low->High, High->Low, Quickest without sponsored hijack", () => {
    const vendors: RankableVendorItem[] = [
      {
        vendorId: "v-expensive-sponsored",
        companyName: "Sponsored Corp",
        city: "Remote",
        countryCode: "US",
        rating: 4.5,
        leadDays: 20,
        warrantyYears: 5,
        normalizedPriceInr: 800000,
        distanceKm: 900,
        inServiceArea: false,
        isLocalCountry: true,
        isSponsored: true,
        sponsoredBidAmt: 500,
        knockDownSupported: true,
        kycVerified: true,
        supportsMilestones: true,
      },
      {
        vendorId: "v-cheap-near",
        companyName: "Local Craft",
        city: "Austin",
        countryCode: "US",
        rating: 4.9,
        leadDays: 7,
        warrantyYears: 7,
        normalizedPriceInr: 420000,
        distanceKm: 30,
        inServiceArea: true,
        isLocalCountry: true,
        isSponsored: false,
        knockDownSupported: true,
        sellsRefurbished: true,
        refurbStockCount: 3,
        kycVerified: true,
        supportsMilestones: true,
        shipsInternationally: true,
      },
      {
        vendorId: "v-mid",
        companyName: "Mid Yard",
        city: "Dallas",
        countryCode: "US",
        rating: 4.2,
        leadDays: 12,
        warrantyYears: 3,
        normalizedPriceInr: 550000,
        distanceKm: 280,
        inServiceArea: true,
        isLocalCountry: true,
        isSponsored: false,
        knockDownSupported: false,
      },
    ];

    expect(filterAndRankVendors(vendors, { sortBy: "nearby" }).sorted[0].vendorId).toBe("v-cheap-near");
    expect(filterAndRankVendors(vendors, { sortBy: "price_asc" }).sorted.map((v) => v.vendorId)).toEqual([
      "v-cheap-near",
      "v-mid",
      "v-expensive-sponsored",
    ]);
    expect(filterAndRankVendors(vendors, { sortBy: "price_desc" }).sorted[0].vendorId).toBe("v-expensive-sponsored");
    expect(filterAndRankVendors(vendors, { sortBy: "quickest" }).sorted[0].vendorId).toBe("v-cheap-near");
    expect(
      filterAndRankVendors(vendors, {
        sortBy: "recommended",
        filters: ["flat_pack", "refurbished", "warranty_5y", "export_capable"],
      }).sorted.map((v) => v.vendorId)
    ).toEqual(["v-cheap-near"]);
  });

  it("round-trips stateless guest 3D ?layout= shares and calculates monthly EMI", () => {
    const sample = {
      environment: "forest" as const,
      dayNight: "night" as const,
      cabins: ROOM_PRESETS[0].cabins,
      equipment: ROOM_PRESETS[0].equipment,
    };
    const token = encodeSceneToShareParam(sample);
    expect(token).toBeTruthy();
    const decoded = decodeSceneFromShareParam(token);
    expect(decoded?.environment).toBe("forest");
    expect(decoded?.dayNight).toBe("night");
    expect(decoded?.cabins?.length).toBe(1);

    const emi = calculateMonthlyEmi(500000, 12, 36);
    expect(emi).toBeGreaterThan(15000);
    expect(emi).toBeLessThan(18000);
  });
});
