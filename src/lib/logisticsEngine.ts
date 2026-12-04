import {
  CabinConfig,
  LogisticsConfig,
  VendorLogisticsSettings,
  LogisticsDefaultsConfig,
} from "@/types";

export const DEFAULT_VENDOR_LOGISTICS: VendorLogisticsSettings = {
  transportPerKm20ft: 85,
  transportPerKm40ft: 115,
  craneGroundFee: 6500,
  craneTerraceFee: 18500,
  knockDownSupported: true,
  knockDownPerKm: 45,
  knockDownAssemblyFee: 18000,
  sellsRefurbished: true,
  refurbDiscountPct: 38,
  usedWwtDiscountPct: 55,
  refurbStockCount: 4,
  refurbWarrantyYears: 1,
  flyRoofCanopyPrice: 24000,
};

export const DEFAULT_LOGISTICS_CONFIG: LogisticsDefaultsConfig = {
  gstRatePct: 18,
  transportPerKm20ft: 85,
  transportPerKm40ft: 115,
  craneGroundFee: 6500,
  craneTerraceFee: 18500,
  knockDownPerKm: 45,
  knockDownAssemblyFee: 18000,
  foundationGroundFee: 6500,
  foundationUpperFee: 12000,
  puf50mmCost: 14000,
  flyRoofCanopyPrice: 24000,
  defaultRefurbDiscount: 38,
  defaultUsedWwtDiscount: 55,
  minBidAmount: 10,
  maxBidAmount: 500,
};

export function defaultsToVendorLogistics(d?: Partial<LogisticsDefaultsConfig> | null): VendorLogisticsSettings {
  if (!d) return { ...DEFAULT_VENDOR_LOGISTICS };
  return {
    ...DEFAULT_VENDOR_LOGISTICS,
    transportPerKm20ft: d.transportPerKm20ft ?? DEFAULT_VENDOR_LOGISTICS.transportPerKm20ft,
    transportPerKm40ft: d.transportPerKm40ft ?? DEFAULT_VENDOR_LOGISTICS.transportPerKm40ft,
    craneGroundFee: d.craneGroundFee ?? DEFAULT_VENDOR_LOGISTICS.craneGroundFee,
    craneTerraceFee: d.craneTerraceFee ?? DEFAULT_VENDOR_LOGISTICS.craneTerraceFee,
    knockDownPerKm: d.knockDownPerKm ?? DEFAULT_VENDOR_LOGISTICS.knockDownPerKm,
    knockDownAssemblyFee: d.knockDownAssemblyFee ?? DEFAULT_VENDOR_LOGISTICS.knockDownAssemblyFee,
    refurbDiscountPct: d.defaultRefurbDiscount ?? DEFAULT_VENDOR_LOGISTICS.refurbDiscountPct,
    usedWwtDiscountPct: d.defaultUsedWwtDiscount ?? DEFAULT_VENDOR_LOGISTICS.usedWwtDiscountPct,
    flyRoofCanopyPrice: d.flyRoofCanopyPrice ?? DEFAULT_VENDOR_LOGISTICS.flyRoofCanopyPrice,
  };
}

export interface SiteAlert {
  severity: "warning" | "info" | "success";
  title: string;
  detail: string;
  actionLabel?: string;
  actionType?: "SWITCH_KNOCKDOWN" | "ADD_CANOPY";
}

export function calculateSiteLogistics(
  cabins: CabinConfig[],
  logistics: LogisticsConfig,
  vendorCfg: VendorLogisticsSettings = DEFAULT_VENDOR_LOGISTICS,
  platformDefaults?: Partial<LogisticsDefaultsConfig> | null,
  countryCode = "US"
) {
  const cabinCount = cabins.length;
  if (cabinCount === 0) {
    return {
      transportCost: 0,
      craneOrAssemblyCost: 0,
      foundationOrCanopyCost: 0,
      conditionDiscountPct: 0,
      alerts: [] as SiteAlert[],
      estimatedWeightKg: 0,
    };
  }

  const has40Ft = cabins.some((c) => c.type === "CABIN_40FT");
  const isMultiStory = cabins.some((c) => (c.tier ?? 0) > 0 || (c.position?.[1] ?? 0) > 2.0);
  const isSelfPickup = logistics.deliveryMode === "SELF_PICKUP";
  const effectiveKm = Math.max(15, logistics.distanceKm);

  const foundationGroundFee = platformDefaults?.foundationGroundFee ?? DEFAULT_LOGISTICS_CONFIG.foundationGroundFee;
  const foundationUpperFee = platformDefaults?.foundationUpperFee ?? DEFAULT_LOGISTICS_CONFIG.foundationUpperFee;
  const puf50mmCost = platformDefaults?.puf50mmCost ?? DEFAULT_LOGISTICS_CONFIG.puf50mmCost;

  // 1. Weight Estimation
  const unitWeightKg =
    logistics.deliveryMode === "KNOCK_DOWN"
      ? has40Ft
        ? 1750
        : 950
      : has40Ft
      ? 3800
      : 2200;
  const estimatedWeightKg = unitWeightKg * cabinCount;

  // 2. Transport Cost (₹0 for Self-Pickup)
  let transportCost = 0;
  if (!isSelfPickup) {
    let perKm = has40Ft ? vendorCfg.transportPerKm40ft : vendorCfg.transportPerKm20ft;
    if (logistics.deliveryMode === "KNOCK_DOWN") {
      perKm = vendorCfg.knockDownPerKm;
    }
    const odcMultiplier = isMultiStory && logistics.deliveryMode === "READY_BUILT" ? 1.2 : 1.0;
    transportCost = Math.round(effectiveKm * perKm * cabinCount * odcMultiplier);
  }

  // 3. Crane vs On-Site Bolt Assembly Cost (₹0 for Self-Pickup)
  let craneOrAssemblyCost = 0;
  if (!isSelfPickup) {
    if (logistics.deliveryMode === "KNOCK_DOWN") {
      craneOrAssemblyCost = vendorCfg.knockDownAssemblyFee * cabinCount;
    } else if (logistics.placementLevel === "TERRACE" || isMultiStory) {
      craneOrAssemblyCost = vendorCfg.craneTerraceFee;
    } else if (logistics.placementLevel === "MID_FLOOR") {
      craneOrAssemblyCost = Math.round((vendorCfg.craneGroundFee + vendorCfg.craneTerraceFee) / 2);
    } else {
      craneOrAssemblyCost = vendorCfg.craneGroundFee * cabinCount;
    }
  }

  // 4. Foundation + Insulation / Canopy Cost
  let foundationOrCanopyCost = 0;
  if (!isSelfPickup) {
    if (logistics.placementLevel === "TERRACE" || logistics.placementLevel === "MID_FLOOR") {
      foundationOrCanopyCost += foundationUpperFee * cabinCount;
    } else {
      foundationOrCanopyCost += foundationGroundFee * cabinCount;
    }
  }

  if (logistics.insulationTier === "PUF_50MM") {
    foundationOrCanopyCost += puf50mmCost * cabinCount;
  } else if (logistics.insulationTier === "PUF_75MM_CANOPY") {
    foundationOrCanopyCost += (puf50mmCost + vendorCfg.flyRoofCanopyPrice) * cabinCount;
  }

  // 5. Condition Discount (New vs 2nd Hand Refurbished vs Used WWT)
  let conditionDiscountPct = 0;
  if (logistics.condition === "REFURB_READY") {
    conditionDiscountPct = vendorCfg.refurbDiscountPct;
  } else if (logistics.condition === "USED_WWT") {
    conditionDiscountPct = vendorCfg.usedWwtDiscountPct;
  }

  // 6. Real-World Site Alerts (Global + Plain Language)
  const alerts: SiteAlert[] = [];
  const isIndia = String(countryCode || "").toUpperCase() === "IN";
  const lightTruckLabel = isIndia ? "Light Pickup (Tata Ace / Mini-Truck)" : "Light Flatbed Pickup / Van";
  const permitShortLabel = isIndia
    ? "Check Owner / RWA NOC & municipal permit before lifting."
    : "Check owner consent & local zoning rules before lifting.";

  if (isSelfPickup) {
    alerts.push({
      severity: "success",
      title: "Self-Pickup at Maker Yard (Zero Delivery & Crane Fee)",
      detail:
        "Ex-works price only. Bring your own trailer — factory crew loads onto your truck at the gate.",
    });
  } else {
    if (logistics.roadWidth === "NARROW" && logistics.deliveryMode === "READY_BUILT") {
      alerts.push({
        severity: "warning",
        title: "Narrow Street Alert (<3.6m / 12ft Lane)",
        detail: `Heavy crane trucks need wider access. Switch to Flat-Pack (${lightTruckLabel}).`,
        actionLabel: "Switch to Flat-Pack",
        actionType: "SWITCH_KNOCKDOWN",
      });
    }

    if (logistics.overheadClearance === "WIRES_OR_GATE" && logistics.deliveryMode === "READY_BUILT") {
      alerts.push({
        severity: "warning",
        title: "Overhead Wires / Low Gate Risk",
        detail:
          "Mobile crane booms need clear overhead space. Switch to Flat-Pack bolt-together panels.",
        actionLabel: "Switch to Flat-Pack",
        actionType: "SWITCH_KNOCKDOWN",
      });
    }

    if (
      (logistics.placementLevel === "TERRACE" || logistics.placementLevel === "MID_FLOOR") &&
      logistics.deliveryMode === "READY_BUILT"
    ) {
      alerts.push({
        severity: "warning",
        title: `Heavy Rooftop Lift (~${estimatedWeightKg} kg)`,
        detail: `Roof slabs carry 150–200 kg/m². Flat-Pack weighs ~55% less with zero crane. ${permitShortLabel}`,
        actionLabel: "Use Lightweight Flat-Pack",
        actionType: "SWITCH_KNOCKDOWN",
      });
    } else if (logistics.placementLevel === "TERRACE" || logistics.placementLevel === "MID_FLOOR") {
      alerts.push({
        severity: "info",
        title: "Rooftop Load Grid Included",
        detail: `Includes I-beam load spreader to protect roof waterproofing. ${permitShortLabel}`,
      });
    }
  }

  if (logistics.insulationTier === "STANDARD") {
    alerts.push({
      severity: "info",
      title: "45°C Summer & Monsoon Tip",
      detail:
        "Adding 75mm PUF + Sloped Canopy cuts indoor heat by ~6–8°C & stops roof leaks.",
      actionLabel: "Add Sloped Heat Roof",
      actionType: "ADD_CANOPY",
    });
  }

  if (logistics.condition !== "NEW") {
    alerts.push({
      severity: "success",
      title:
        logistics.condition === "REFURB_READY"
          ? `2nd Hand Refurbished (${conditionDiscountPct}% Off Cabin)`
          : `Used WWT Shell (${conditionDiscountPct}% Off Cabin)`,
      detail:
        logistics.condition === "REFURB_READY"
          ? "Rust-treated, repainted, leak-tested & re-wired. 1–2 yr yard warranty."
          : "Raw Wind & Watertight shipping shell. Inspect floor ply & seals before dispatch.",
    });
  }

  return {
    transportCost,
    craneOrAssemblyCost,
    foundationOrCanopyCost,
    conditionDiscountPct,
    alerts,
    estimatedWeightKg,
  };
}
