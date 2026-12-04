import { getDefaultTaxPctForCountry } from "@/lib/currency/fxEngine";
import { EQUIPMENT_CATALOG } from "@/lib/equipmentCatalog";
import {
  calculateSiteLogistics,
  DEFAULT_LOGISTICS_CONFIG,
  defaultsToVendorLogistics,
  type SiteAlert,
} from "@/lib/logisticsEngine";
import type {
  BomSummary,
  CabinConfig,
  CatalogAttributeItem,
  CatalogElementItem,
  EquipmentConfig,
  LogisticsConfig,
  LogisticsDefaultsConfig,
} from "@/types";

export const DEFAULT_LOGISTICS_INPUT: LogisticsConfig = {
  condition: "NEW",
  deliveryMode: "READY_BUILT",
  distanceKm: 35,
  roadWidth: "WIDE",
  placementLevel: "GROUND",
  overheadClearance: "CLEAR",
  insulationTier: "PUF_50MM",
};

interface FallbackElementEntry {
  name: string;
  category: string;
  subCategory?: string;
  baseCost: number;
}

const DEFAULT_ELEMENTS_MAP: Record<string, FallbackElementEntry> = {
  CABIN_20FT: { name: "160 sq.ft Room (20x8 ft)", category: "Structure", baseCost: 185000 },
  CABIN_40FT: { name: "320 sq.ft Hall (40x8 ft)", category: "Structure", baseCost: 325000 },
  DOOR_SLIDING_GLASS: { name: "Sliding Glass Door", category: "Doors", baseCost: 28000 },
  DOOR_STEEL_PANEL: { name: "Main Steel Door", category: "Doors", baseCost: 16500 },
  WINDOW_PANORAMIC: { name: "Large View Window", category: "Glazing", baseCost: 21000 },
  WINDOW_STANDARD: { name: "Standard Window", category: "Glazing", baseCost: 11500 },
  ...Object.fromEntries(
    Object.values(EQUIPMENT_CATALOG).map((eq) => [
      eq.type,
      {
        name: eq.name,
        category: eq.category,
        subCategory: eq.category,
        baseCost: eq.basePrice,
      },
    ])
  ),
};

const DEFAULT_ATTRIBUTES_MAP: Record<string, { name: string; brand?: string; costModifier: number }> = {
  GLASS_CLEAR_SG: { name: "Clear", brand: "Saint-Gobain", costModifier: 0 },
  GLASS_TINTED_BLACK: { name: "Dark Tint", brand: "Saint-Gobain", costModifier: 3800 },
  GLASS_BRONZE_AIS: { name: "Bronze", brand: "AIS Glass", costModifier: 4500 },
  GLASS_FROSTED_AIS: { name: "Frosted", brand: "AIS Glass", costModifier: 2400 },
  FRAME_ALUM_CHARCOAL: { name: "Black Frame", brand: "Jindal Aluminium", costModifier: 1800 },
  FRAME_UPVC_WHITE: { name: "White Frame", brand: "Fenesta", costModifier: 0 },
  FRAME_STEEL_TATA: { name: "Steel Frame", brand: "Tata Steel", costModifier: 2900 },
  FINISH_DESERT_BEIGE: { name: "Sand Cream", brand: "Berger Paints", costModifier: 2800 },
  FINISH_FOREST_OLIVE: { name: "Sage Green", brand: "Berger Paints", costModifier: 3200 },
  FINISH_OCEAN_CYBER: { name: "Ocean Blue", brand: "Asian Paints PPG", costModifier: 4200 },
  FINISH_BATTLESHIP_GREY: { name: "Stone Grey", brand: "Asian Paints PPG", costModifier: 0 },
};

export interface ComputePrefabBomInput {
  cabins: CabinConfig[];
  equipment: EquipmentConfig[];
  logistics?: LogisticsConfig;
  catalogElements?: CatalogElementItem[];
  catalogAttributes?: CatalogAttributeItem[];
  catalogLogisticsDefaults?: Partial<LogisticsDefaultsConfig> | null;
  countryCode?: string | null;
  taxRateOverridePct?: number | null;
  quantity?: number;
}

export interface ComputedPrefabBomResult extends BomSummary {
  gstRatePct: number;
  siteLogistics: {
    transportCost: number;
    craneOrAssemblyCost: number;
    foundationOrCanopyCost: number;
    conditionDiscountPct: number;
    alerts: SiteAlert[];
    estimatedWeightKg: number;
  };
}

/**
 * Pure shared BOM & site-logistics engine used identically by the interactive
 * 3D configurator store, SSR floorplan pages, and standalone prefab calculators.
 */
export function computePrefabBom({
  cabins,
  equipment,
  logistics = DEFAULT_LOGISTICS_INPUT,
  catalogElements = [],
  catalogAttributes = [],
  catalogLogisticsDefaults = null,
  countryCode = null,
  taxRateOverridePct = null,
  quantity = 1,
}: ComputePrefabBomInput): ComputedPrefabBomResult {
  const safeQty = Math.max(1, Math.min(20, Math.round(Number(quantity) || 1)));
  const isIndia = !countryCode || countryCode.toUpperCase() === "IN";
  const items: BomSummary["items"] = [];
  const elMap = new Map(catalogElements.map((e) => [e.code, e]));
  const attrMap = new Map(catalogAttributes.map((a) => [a.code, a]));

  const defaults = catalogLogisticsDefaults ?? DEFAULT_LOGISTICS_CONFIG;
  const vendorDefaults = defaultsToVendorLogistics(defaults);
  const siteLogistics = calculateSiteLogistics(
    cabins,
    logistics,
    vendorDefaults,
    defaults,
    countryCode || "US"
  );
  const cabinMultiplier = 1 - siteLogistics.conditionDiscountPct / 100;

  const lookupElement = (code: string) => {
    const dbEl = elMap.get(code);
    if (dbEl) {
      return {
        name: dbEl.friendlyName || dbEl.name || code,
        category: dbEl.category,
        subCategory: dbEl.subCategory || dbEl.category,
        baseCost: dbEl.baseCost,
        options: dbEl.options,
      };
    }
    const fb = DEFAULT_ELEMENTS_MAP[code];
    const eqFallback = EQUIPMENT_CATALOG[code];
    return {
      name: fb?.name || code,
      category: fb?.category || "Equipment",
      subCategory: fb?.subCategory || fb?.category || "Equipment",
      baseCost: fb?.baseCost ?? 0,
      options: eqFallback
        ? {
            brands: eqFallback.brands,
            capacities: eqFallback.capacities,
            finishes: eqFallback.finishes,
          }
        : undefined,
    };
  };

  const lookupAttribute = (code?: string) => {
    if (!code) return undefined;
    const dbAttr = attrMap.get(code);
    if (dbAttr) {
      return {
        code: dbAttr.code,
        name: dbAttr.friendlyName || dbAttr.name,
        brand: dbAttr.brand || undefined,
        costModifier: dbAttr.costModifier,
      };
    }
    const fb = DEFAULT_ATTRIBUTES_MAP[code];
    return fb ? { code, ...fb } : undefined;
  };

  for (const c of cabins) {
    const cabinEl = lookupElement(c.type);
    const baseCost = Math.round((cabinEl.baseCost ?? 0) * cabinMultiplier);
    const condTag =
      logistics.condition === "REFURB_READY"
        ? " (2nd Hand Refurbished)"
        : logistics.condition === "USED_WWT"
        ? " (Used WWT Shell)"
        : "";

    items.push({
      code: c.type,
      name: cabinEl.name + condTag,
      category: "Structure",
      count: 1,
      unitPrice: baseCost,
      total: baseCost,
    });

    const finishAttr = lookupAttribute(c.wallFinish);
    if (finishAttr && finishAttr.costModifier > 0) {
      items.push({
        code: finishAttr.code,
        name: `Finish: ${finishAttr.name}`,
        category: "Finish",
        brand: finishAttr.brand,
        count: 1,
        unitPrice: finishAttr.costModifier,
        total: finishAttr.costModifier,
      });
    }

    for (const d of c.doors) {
      const doorEl = lookupElement(d.type);
      const glassAttr = lookupAttribute(d.glassType);
      const frameAttr = lookupAttribute(d.frameMaterial);
      const unitPrice =
        (doorEl.baseCost ?? 0) +
        (glassAttr?.costModifier ?? 0) +
        (frameAttr?.costModifier ?? 0);

      items.push({
        code: d.type,
        name: `${doorEl.name}${glassAttr ? ` (${glassAttr.name})` : ""}`,
        category: "Doors",
        brand: d.brand || glassAttr?.brand || frameAttr?.brand || undefined,
        count: 1,
        unitPrice,
        total: unitPrice,
      });
    }

    for (const w of c.windows) {
      const winEl = lookupElement(w.type);
      const glassAttr = lookupAttribute(w.glassType);
      const frameAttr = lookupAttribute(w.frameMaterial);
      const unitPrice =
        (winEl.baseCost ?? 0) +
        (glassAttr?.costModifier ?? 0) +
        (frameAttr?.costModifier ?? 0);

      items.push({
        code: w.type,
        name: `${winEl.name}${glassAttr ? ` (${glassAttr.name})` : ""}`,
        category: "Glazing",
        brand: w.brand || glassAttr?.brand || undefined,
        count: 1,
        unitPrice,
        total: unitPrice,
      });
    }
  }

  for (const eq of equipment) {
    const def = lookupElement(eq.type);
    let price = def.baseCost ?? 0;

    const brandMatch = def.options?.brands?.find((b) => b.name === eq.brand);
    if (brandMatch) price += brandMatch.modifier || 0;

    const capMatch = def.options?.capacities?.find((c) => c.label === eq.capacity);
    if (capMatch) price += capMatch.modifier || 0;

    const finMatch = def.options?.finishes?.find((f) => f.label === eq.finish);
    if (finMatch) price += finMatch.modifier || 0;

    items.push({
      code: eq.type,
      name: `${def.name} [${eq.brand}]`,
      category: def.subCategory || def.category || "Equipment",
      brand: eq.brand,
      count: 1,
      unitPrice: price,
      total: price,
    });
  }

  const productSubtotal = items.reduce((sum, item) => sum + item.total, 0) * safeQty;
  const scaledFoundation = siteLogistics.foundationOrCanopyCost * safeQty;
  const scaledTransport = siteLogistics.transportCost * safeQty;
  const scaledCrane = siteLogistics.craneOrAssemblyCost * safeQty;
  const subtotal = productSubtotal + scaledFoundation;
  const resolvedTaxPct =
    typeof taxRateOverridePct === "number" && Number.isFinite(taxRateOverridePct)
      ? taxRateOverridePct
      : countryCode
      ? getDefaultTaxPctForCountry(countryCode)
      : defaults.gstRatePct ?? 18;
  const tax = Math.round(subtotal * (resolvedTaxPct / 100));
  const totalCost = subtotal + tax + scaledTransport + scaledCrane;

  if (!isIndia) {
    const neutralBrand = (b?: string) => {
      if (!b) return undefined;
      if (/tata|jindal|fenesta|ais|asian paints|berger|godrej|voltas|havells/i.test(b)) {
        return "Certified Industrial Grade";
      }
      return b;
    };
    for (const item of items) {
      if (item.brand) item.brand = neutralBrand(item.brand);
      if (safeQty > 1) {
        item.count = item.count * safeQty;
        item.total = item.total * safeQty;
      }
    }
  } else if (safeQty > 1) {
    for (const item of items) {
      item.count = item.count * safeQty;
      item.total = item.total * safeQty;
    }
  }

  return {
    items,
    subtotal,
    tax,
    transportCost: scaledTransport,
    craneOrAssemblyCost: scaledCrane,
    foundationOrCanopyCost: scaledFoundation,
    totalCost,
    gstRatePct: resolvedTaxPct,
    siteLogistics: {
      ...siteLogistics,
      transportCost: scaledTransport,
      craneOrAssemblyCost: scaledCrane,
      foundationOrCanopyCost: scaledFoundation,
      estimatedWeightKg: siteLogistics.estimatedWeightKg * safeQty,
    },
  };
}

export interface SolarThermalInput {
  floorAreaSqFt: number;
  climateZone: "HOT_DRY" | "HOT_HUMID" | "TEMPERATE" | "COLD_ALPINE";
  insulationCore: "EPS_50MM" | "PUF_50MM" | "PUF_75MM_CANOPY" | "ROCKWOOL_75MM";
  occupancyCount: number;
  offGridHoursBackup: number;
}

export interface SolarThermalRecommendation {
  recommendedAcTons: number;
  btuLoad: number;
  envelopeUValueWPerM2K: number;
  envelopeRValueImperial: number;
  dailyKwhDemand: number;
  recommendedSolarKw: number;
  solarPanelCount540W: number;
  batteryBankKwh: number;
  estimatedSolarPackInr: number;
  estimatedInsulationUpgradeInr: number;
  summary: string;
}

export function calculateSolarAndThermalSizing(
  input: SolarThermalInput
): SolarThermalRecommendation {
  const safeArea = Math.max(60, Math.min(2000, Number(input.floorAreaSqFt) || 160));
  const occupants = Math.max(1, Math.min(30, Number(input.occupancyCount) || 2));
  const backupHrs = Math.max(2, Math.min(24, Number(input.offGridHoursBackup) || 6));

  const coreSpecs: Record<
    SolarThermalInput["insulationCore"],
    { uValue: number; rValue: number; upgradeCostPerSqFt: number; loadFactor: number }
  > = {
    EPS_50MM: { uValue: 0.72, rValue: 7.9, upgradeCostPerSqFt: 0, loadFactor: 1.18 },
    PUF_50MM: { uValue: 0.42, rValue: 13.5, upgradeCostPerSqFt: 88, loadFactor: 1.0 },
    PUF_75MM_CANOPY: { uValue: 0.28, rValue: 20.3, upgradeCostPerSqFt: 235, loadFactor: 0.84 },
    ROCKWOOL_75MM: { uValue: 0.44, rValue: 12.9, upgradeCostPerSqFt: 165, loadFactor: 0.94 },
  };

  const climateMult: Record<SolarThermalInput["climateZone"], { hvac: number; sunHrs: number }> = {
    HOT_DRY: { hvac: 1.25, sunHrs: 5.5 },
    HOT_HUMID: { hvac: 1.18, sunHrs: 4.8 },
    TEMPERATE: { hvac: 0.92, sunHrs: 4.4 },
    COLD_ALPINE: { hvac: 1.12, sunHrs: 4.2 },
  };

  const core = coreSpecs[input.insulationCore];
  const clim = climateMult[input.climateZone];

  const baseBtu = safeArea * 62 * clim.hvac * core.loadFactor + occupants * 600;
  const btuLoad = Math.round(baseBtu / 500) * 500;
  const rawTons = btuLoad / 12000;
  const recommendedAcTons = Math.max(1.0, Math.ceil(rawTons * 2) / 2);

  // Daytime/evening duty cycle for HVAC + workstations + lighting
  const hvacKwh = recommendedAcTons * 1.15 * 6.5 * core.loadFactor;
  const plugAndLightKwh = occupants * 0.45 + safeArea * 0.012;
  const dailyKwhDemand = Number((hvacKwh + plugAndLightKwh).toFixed(1));

  // Derate solar at 0.78 system efficiency
  const rawSolarKw = dailyKwhDemand / (clim.sunHrs * 0.78);
  const recommendedSolarKw = Math.max(1.5, Number((Math.ceil(rawSolarKw * 2) / 2).toFixed(1)));
  const solarPanelCount540W = Math.max(3, Math.ceil((recommendedSolarKw * 1000) / 540));

  // 80% Depth of Discharge for LiFePO4 pack
  const hourlyAvgLoadKw = Math.max(0.65, dailyKwhDemand / 12);
  const batteryBankKwh = Number(((hourlyAvgLoadKw * backupHrs) / 0.8).toFixed(1));

  const estimatedSolarPackInr = Math.round(recommendedSolarKw * 39500 + batteryBankKwh * 16500);
  const estimatedInsulationUpgradeInr = Math.round(safeArea * core.upgradeCostPerSqFt);

  return {
    recommendedAcTons,
    btuLoad,
    envelopeUValueWPerM2K: core.uValue,
    envelopeRValueImperial: core.rValue,
    dailyKwhDemand,
    recommendedSolarKw,
    solarPanelCount540W,
    batteryBankKwh,
    estimatedSolarPackInr,
    estimatedInsulationUpgradeInr,
    summary: `${recommendedAcTons.toFixed(1)} Ton inverter cooling + ${recommendedSolarKw.toFixed(1)} kW (${solarPanelCount540W}×540W panels) + ${batteryBankKwh} kWh LiFePO4 pack at R-${core.rValue.toFixed(1)}.`,
  };
}

export interface CraneAccessInput {
  cabinSize: "20FT" | "40FT";
  moduleCount: number;
  stories: 1 | 2;
  placementLevel: "GROUND" | "MID_FLOOR" | "TERRACE";
  roadWidthFt: number;
  gateClearWidthFt: number;
  overheadWireHeightFt: number;
  distanceKm: number;
  deliveryMode: "READY_BUILT" | "KNOCK_DOWN" | "SELF_PICKUP";
}

export function calculateCraneAndDeliveryAccess(input: CraneAccessInput) {
  const safeCount = Math.max(1, Math.min(20, Number(input.moduleCount) || 1));
  const isNarrowRoad = input.roadWidthFt < 14 || input.gateClearWidthFt < 11;
  const hasLowOverhead = input.overheadWireHeightFt < 16;

  const syntheticCabins: CabinConfig[] = Array.from({ length: safeCount }, (_, idx) => ({
    id: `calc-${idx}`,
    type: input.cabinSize === "40FT" ? "CABIN_40FT" : "CABIN_20FT",
    tier: input.stories === 2 && idx % 2 === 1 ? 1 : 0,
    position: [0, input.stories === 2 && idx % 2 === 1 ? 2.6 : 0, 0],
    rotation: [0, 0, 0],
    wallFinish: "FINISH_DESERT_BEIGE",
    doors: [],
    windows: [],
  }));

  const logisticsResult = calculateSiteLogistics(syntheticCabins, {
    condition: "NEW",
    deliveryMode: input.deliveryMode,
    distanceKm: Math.max(15, Number(input.distanceKm) || 35),
    roadWidth: isNarrowRoad ? "NARROW" : "WIDE",
    placementLevel: input.placementLevel,
    overheadClearance: hasLowOverhead ? "WIRES_OR_GATE" : "CLEAR",
    insulationTier: "PUF_50MM",
  });

  const recommendedTransportVehicle =
    input.deliveryMode === "KNOCK_DOWN"
      ? "Compact LCV / 14ft Flat-Pack Pickup (Narrow-Lane Friendly)"
      : input.cabinSize === "40FT"
      ? "40ft Low-Bed Semi-Trailer (Min 50ft Turning Swept Path)"
      : "20ft Rigid Flatbed Truck (Min 14ft Road Width)";

  const recommendedCraneTonnage =
    input.deliveryMode === "KNOCK_DOWN" || input.deliveryMode === "SELF_PICKUP"
      ? "0T (Manual Bolt-Together Assembly / Buyer Arranged)"
      : input.placementLevel === "TERRACE" || input.stories === 2
      ? input.cabinSize === "40FT"
        ? "45–50 Ton Hydraulic Telescopic Boom Crane"
        : "25–30 Ton Mobile Telescopic Boom Crane"
      : input.cabinSize === "40FT"
      ? "20 Ton Hydracrane / Dual Fork-Spreader"
      : "14–16 Ton Standard Hydracrane";

  return {
    ...logisticsResult,
    isNarrowRoad,
    hasLowOverhead,
    shouldSwitchToKnockDown:
      input.deliveryMode === "READY_BUILT" &&
      (isNarrowRoad || hasLowOverhead || input.placementLevel === "TERRACE"),
    recommendedTransportVehicle,
    recommendedCraneTonnage,
  };
}
