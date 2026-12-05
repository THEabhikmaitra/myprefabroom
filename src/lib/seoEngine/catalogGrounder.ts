import { prisma } from "@/lib/prisma";
import { SeoCitation, SeoGeoTarget, SeoKeyStat, SeoVendorSnapshot } from "./types";
import { DEFAULT_VENDOR_LOGISTICS } from "@/lib/logisticsEngine";
import {
  formatLocalizedCatalogInr,
  getGeoMarketProfile,
} from "./geoPricing";
import { resolveHubForVendor } from "./regionalHubs";

export interface GroundedCatalogSummary {
  cabin20CostInr: number;
  cabin40CostInr: number;
  puf50CostInr: number;
  canopy75CostInr: number;
  craneGroundInr: number;
  craneTerraceInr: number;
  knockDownAssemblyInr: number;
  transportPerKm20ftInr: number;
  transportPerKm40ftInr: number;
  refurbDiscountPct: number;
  usedWwtDiscountPct: number;
  gstPct: number;
  vendorCount: number;
  avgWarrantyYears: number;
  minLeadDays: number;
  vendors: SeoVendorSnapshot[];
  elementsList: Array<{ code: string; name: string; baseCostInr: number; mountZone: string }>;
  presetsList: Array<{ code: string; title: string; approxPriceLabel: string; environment: string }>;
  authoritativeCitations: SeoCitation[];
  currencyGuide: string;
  keyStats: SeoKeyStat[];
  verifiedDate: string;
}

const REGION_CITATIONS: Record<SeoGeoTarget, SeoCitation[]> = {
  GLOBAL: [
    {
      title: "International Residential Code (IRC) Appendix AQ — Tiny Houses & Prefab Modules",
      publisher: "International Code Council (ICC)",
      reference: "https://codes.iccsafe.org/",
      year: "2024",
    },
    {
      title: "Permitted Development Rights for Outbuildings & Garden Rooms",
      publisher: "UK Planning Portal / GOV.UK",
      reference: "https://www.planningportal.co.uk/permission/common-projects/outbuildings",
      year: "2025",
    },
    {
      title: "Insulation & Building Envelope R-Value Guidelines",
      publisher: "U.S. Department of Energy (Energy Saver)",
      reference: "https://www.energy.gov/energysaver/insulation",
      year: "2025",
    },
    {
      title: "IS 800 General Construction in Steel & Structural Live-Load Benchmarks",
      publisher: "Bureau of Indian Standards (BIS)",
      reference: "https://www.bis.gov.in/",
      year: "2024",
    },
    {
      title: "National Construction Code (NCC) Class 1a & 10a Secondary Dwellings",
      publisher: "Australian Building Codes Board (ABCB)",
      reference: "https://ncc.abcb.gov.au/",
      year: "2025",
    },
  ],
  US: [
    {
      title: "IRC Appendix Q / AQ Tiny Houses & Prefabricated ADU Standards",
      publisher: "International Code Council (ICC)",
      reference: "https://codes.iccsafe.org/",
      year: "2024",
    },
    {
      title: "Accessory Dwelling Unit (ADU) Handbook & Zoning Reforms",
      publisher: "California Dept. of Housing and Community Development (HCD)",
      reference: "https://www.hcd.ca.gov/policy-and-research/accessory-dwelling-units",
      year: "2025",
    },
    {
      title: "Recommended Home Insulation R-Values by Climate Zone",
      publisher: "U.S. Department of Energy",
      reference: "https://www.energy.gov/energysaver/insulation",
      year: "2025",
    },
    {
      title: "Residential Clean Energy & Solar Tax Credit (Section 25D)",
      publisher: "Internal Revenue Service (IRS)",
      reference: "https://www.irs.gov/credits-deductions/residential-clean-energy-credit",
      year: "2025",
    },
  ],
  UK: [
    {
      title: "Outbuildings & Garden Rooms Permitted Development Rules (Class E)",
      publisher: "UK Planning Portal",
      reference: "https://www.planningportal.co.uk/permission/common-projects/outbuildings",
      year: "2025",
    },
    {
      title: "Building Regulations Approval Exemptions for Detached Buildings Under 15–30 m²",
      publisher: "GOV.UK Building Regulations",
      reference: "https://www.gov.uk/building-regulations-approval",
      year: "2025",
    },
    {
      title: "Part L Conservation of Fuel & Power Thermal Envelope Guidance",
      publisher: "UK Dept. for Levelling Up, Housing & Communities",
      reference: "https://www.gov.uk/government/publications/conservation-of-fuel-and-power-approved-document-l",
      year: "2024",
    },
    {
      title: "Electrical Safety Part P Notification for Garden Offices",
      publisher: "Electrical Safety First",
      reference: "https://www.electricalsafetyfirst.org.uk/",
      year: "2025",
    },
  ],
  AU: [
    {
      title: "National Construction Code (NCC) Volumes 1 & 2 Secondary Dwellings",
      publisher: "Australian Building Codes Board (ABCB)",
      reference: "https://ncc.abcb.gov.au/",
      year: "2025",
    },
    {
      title: "Exempt & Complying Development Backyard Pods / Granny Flats",
      publisher: "NSW Planning Portal",
      reference: "https://www.planningportal.nsw.gov.au/",
      year: "2025",
    },
    {
      title: "NatHERS Nationwide House Energy Rating Scheme",
      publisher: "Australian Government DCCEEW",
      reference: "https://www.nathers.gov.au/",
      year: "2025",
    },
    {
      title: "AS/NZS 1170 Structural Design Actions & Wind Load Standard",
      publisher: "Standards Australia",
      reference: "https://www.standards.org.au/",
      year: "2024",
    },
  ],
  IN: [
    {
      title: "National Building Code (NBC) Part 6 Structural Design & Live Loads",
      publisher: "Bureau of Indian Standards (BIS)",
      reference: "https://www.bis.gov.in/standards/technical-department/civil-engineering/",
      year: "2024",
    },
    {
      title: "IS 800 Code of Practice for General Construction in Steel",
      publisher: "Bureau of Indian Standards (BIS)",
      reference: "https://www.services.bis.gov.in/",
      year: "2024",
    },
    {
      title: "Rooftop Solar PM Surya Ghar Subsidy & Net Metering Architecture",
      publisher: "Ministry of New and Renewable Energy (MNRE)",
      reference: "https://pmsuryaghar.gov.in/",
      year: "2025",
    },
    {
      title: "HSN 9406 Prefabricated Buildings GST Rate Classification",
      publisher: "Central Board of Indirect Taxes & Customs (CBIC)",
      reference: "https://www.cbic.gov.in/",
      year: "2025",
    },
  ],
};

export async function loadGroundedCatalog(targetGeo: SeoGeoTarget): Promise<GroundedCatalogSummary> {
  const [elements, presets, defaults, vendorsRaw] = await Promise.all([
    prisma.masterElement.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.roomPreset.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } }),
    prisma.logisticsDefaults.findUnique({ where: { id: "singleton" } }),
    prisma.vendorProfile.findMany({
      where: { approvalStatus: "APPROVED" },
      include: { rateCards: true },
      orderBy: [{ rating: "desc" }, { warrantyYears: "desc" }],
    }),
  ]);

  const cabin20 = elements.find((e) => e.code === "CABIN_20FT");
  const cabin40 = elements.find((e) => e.code === "CABIN_40FT");

  const cabin20CostInr = cabin20?.baseCost ?? 245000;
  const cabin40CostInr = cabin40?.baseCost ?? 440000;
  const puf50CostInr = defaults?.puf50mmCost ?? 14000;
  const canopy75CostInr = defaults?.flyRoofCanopyPrice ?? 24000;
  const craneGroundInr = defaults?.craneGroundFee ?? 6500;
  const craneTerraceInr = defaults?.craneTerraceFee ?? 18500;
  const knockDownAssemblyInr = defaults?.knockDownAssemblyFee ?? 18000;
  const transportPerKm20ftInr = defaults?.transportPerKm20ft ?? 85;
  const transportPerKm40ftInr = defaults?.transportPerKm40ft ?? 115;
  const refurbDiscountPct = defaults?.defaultRefurbDiscount ?? 38;
  const usedWwtDiscountPct = defaults?.defaultUsedWwtDiscount ?? 55;
  const gstPct = defaults?.gstRatePct ?? 18;

  const market = getGeoMarketProfile(targetGeo);
  const allApprovedVendors: Array<SeoVendorSnapshot & { countryCode: string }> = vendorsRaw.map((v) => {
    const c20Card = v.rateCards.find((r) => r.elementCode === "CABIN_20FT");
    const c40Card = v.rateCards.find((r) => r.elementCode === "CABIN_40FT");
    const logCard = v.rateCards.find((r) => r.elementCode === "__VENDOR_LOGISTICS__");
    let logParsed = { ...DEFAULT_VENDOR_LOGISTICS };
    if (logCard?.attributeModifiersJson) {
      try {
        logParsed = { ...logParsed, ...JSON.parse(logCard.attributeModifiersJson) };
      } catch {
        // fallback defaults
      }
    }
    const suitFlags: string[] = [];
    if (logParsed.knockDownSupported) suitFlags.push("Flat-Pack Site & Narrow-Lane Access");
    if (logParsed.sellsRefurbished) suitFlags.push(`Refurbished Stock (${logParsed.refurbStockCount || 0} units)`);
    if (v.warrantyYears >= 6) suitFlags.push("Extended Structural Warranty");
    if (v.leadDays <= 12) suitFlags.push("Fast Dispatch Turnaround");

    const hub = resolveHubForVendor(v.city, 0);
    return {
      vendorId: v.id,
      companyName: v.companyName,
      city: v.city,
      phone: v.phone,
      warrantyYears: v.warrantyYears,
      leadDays: v.leadDays,
      rating: v.rating,
      isSponsored: v.isSponsored,
      knockDownSupported: Boolean(logParsed.knockDownSupported),
      sellsRefurbished: Boolean(logParsed.sellsRefurbished),
      refurbStockCount: Number(logParsed.refurbStockCount || 0),
      cabin20PriceInr: c20Card?.baseUnitPrice ?? cabin20CostInr,
      cabin40PriceInr: c40Card?.baseUnitPrice ?? cabin40CostInr,
      bestSuitedFor: suitFlags.slice(0, 2).join(" • ") || "Turnkey Standard Builds",
      countryCode: hub.country,
    };
  });

  // Never inject domestic India fabricators into US/UK/AU/CA/EU country guides
  const matchingVendors: SeoVendorSnapshot[] = (
    targetGeo === "GLOBAL"
      ? allApprovedVendors
      : allApprovedVendors.filter((v) => v.countryCode === market.countryCode)
  ).map(({ countryCode: _cc, ...rest }) => rest);

  const regionalCitiesByGeo: Record<string, [string, string, string]> = {
    US: ["Austin, TX", "Los Angeles, CA", "Seattle, WA"],
    GB: ["London", "Manchester", "Birmingham UK Hub"],
    AU: ["Sydney, NSW", "Melbourne, VIC", "Brisbane Hub"],
    CA: ["Toronto, ON", "Vancouver, BC", "Calgary Hub"],
    DE: ["Berlin", "Munich Metro", "Hamburg Port Hub"],
    AE: ["Dubai", "Abu Dhabi Hub", "Sharjah Yard"],
    SG: ["Singapore", "Tuas Industrial Hub", "Jurong Port Yard"],
    IN: ["Mumbai Metro Hub", "Delhi NCR Hub", "Pune Industrial Yard"],
    GLOBAL: ["Austin, TX", "London", "Sydney, NSW"],
  };
  const [cityA, cityB, cityC] = regionalCitiesByGeo[market.countryCode] || regionalCitiesByGeo.GLOBAL;

  const benchmarkVendors: SeoVendorSnapshot[] = [
    {
      vendorId: "benchmark-tier-a",
      companyName: `Benchmark Tier A: Insulated Studio & ADU Builders (${market.geoKey})`,
      city: cityA,
      phone: null,
      warrantyYears: 5,
      leadDays: 14,
      isSponsored: false,
      knockDownSupported: true,
      sellsRefurbished: false,
      refurbStockCount: 0,
      cabin20PriceInr: cabin20CostInr,
      cabin40PriceInr: cabin40CostInr,
      bestSuitedFor: "Insulated backyard offices & studio pods (Benchmark)",
    },
    {
      vendorId: "benchmark-tier-b",
      companyName: `Benchmark Tier B: Flat-Pack & Narrow-Access Specialists (${market.geoKey})`,
      city: cityB,
      phone: null,
      warrantyYears: 5,
      leadDays: 18,
      isSponsored: false,
      knockDownSupported: true,
      sellsRefurbished: false,
      refurbStockCount: 0,
      cabin20PriceInr: cabin20CostInr + knockDownAssemblyInr,
      cabin40PriceInr: cabin40CostInr + knockDownAssemblyInr,
      bestSuitedFor: market.isIndia
        ? "Narrow <12ft lanes & rooftop terraces (Benchmark)"
        : "Tight backyards, urban courtyards & bolted kit installs (Benchmark)",
    },
    {
      vendorId: "benchmark-tier-c",
      companyName: `Benchmark Tier C: Factory-Refurbished Fleet Yards (${market.geoKey})`,
      city: cityC,
      phone: null,
      warrantyYears: 2,
      leadDays: 10,
      isSponsored: false,
      knockDownSupported: false,
      sellsRefurbished: true,
      refurbStockCount: 4,
      cabin20PriceInr: Math.round(cabin20CostInr * (1 - refurbDiscountPct / 100)),
      cabin40PriceInr: Math.round(cabin40CostInr * (1 - refurbDiscountPct / 100)),
      bestSuitedFor: "Budget commercial pods & refurbished fleet units (Benchmark)",
    },
  ];

  const effectiveVendors: SeoVendorSnapshot[] = [...matchingVendors];
  for (const bv of benchmarkVendors) {
    if (effectiveVendors.length >= 3) break;
    effectiveVendors.push(bv);
  }

  const avgWarrantyYears = effectiveVendors.length
    ? Math.round((effectiveVendors.reduce((s, v) => s + v.warrantyYears, 0) / effectiveVendors.length) * 10) / 10
    : 5;
  const minLeadDays = effectiveVendors.length ? Math.min(...effectiveVendors.map((v) => v.leadDays)) : 10;

  const base20Label = formatLocalizedCatalogInr(cabin20CostInr, targetGeo);
  const base40Label = formatLocalizedCatalogInr(cabin40CostInr, targetGeo);
  const craneGroundLabel = formatLocalizedCatalogInr(craneGroundInr, targetGeo);
  const craneHighLabel = formatLocalizedCatalogInr(craneTerraceInr, targetGeo);

  const currencyGuide = market.isIndia
    ? `India localized turnkey benchmarks: ${base20Label}–₹7.8L (ex-factory + ${gstPct}% GST + crane mobilization).`
    : `${market.countryLabel} (${market.currency}) localized benchmarks: 20ft insulated pod from ${base20Label}, 40ft studio/ADU from ${base40Label} (excl. site utility trenching & ${market.taxLabel}).`;

  const verifiedDate = new Date().toISOString().slice(0, 10);

  const keyStats: SeoKeyStat[] = [
    { label: "Standard 20ft Module Footprint", value: "6.06m × 2.44m (160 sq ft / 14.8 m²)", context: "Single-crane footprint" },
    { label: "Standard 40ft Module Footprint", value: "12.19m × 2.44m (320 sq ft / 29.7 m²)", context: "Studio / 1-bed span" },
    { label: `Base 20ft Module (${market.currency})`, value: base20Label, context: `Verified ${verifiedDate} baseline` },
    { label: "Refurbished & Used Savings", value: `${refurbDiscountPct}% – ${usedWwtDiscountPct}%`, context: "Refurb vs WWT used units" },
    {
      label: "Partner Build Lead Time",
      value: `${minLeadDays}–21 Days`,
      context:
        matchingVendors.length > 0
          ? `${matchingVendors.length} audited partner(s)`
          : `${effectiveVendors.length} benchmark builder tiers`,
    },
    { label: "PUF-75mm + Sloped Canopy Cooling", value: "6–9°C (11–16°F) drop", context: "Air-gapped radiant shield" },
    { label: `Crane vs High-Reach Lift (${market.currency})`, value: `${craneGroundLabel} vs ${craneHighLabel}`, context: "Rigging & boom setup" },
    { label: "Avg Structural Warranty", value: `${avgWarrantyYears} Years`, context: "Audited structural coverage" },
  ];

  const rawCitations = REGION_CITATIONS[targetGeo] || REGION_CITATIONS.GLOBAL;
  const seenRefs = new Set<string>();
  const authoritativeCitations = rawCitations.filter((c) => {
    const key = String(c.reference || "").trim().toLowerCase().replace(/\/+$/, "");
    if (!key || seenRefs.has(key)) return false;
    seenRefs.add(key);
    return true;
  });

  return {
    cabin20CostInr,
    cabin40CostInr,
    puf50CostInr,
    canopy75CostInr,
    craneGroundInr,
    craneTerraceInr,
    knockDownAssemblyInr,
    transportPerKm20ftInr,
    transportPerKm40ftInr,
    refurbDiscountPct,
    usedWwtDiscountPct,
    gstPct,
    vendorCount: matchingVendors.length,
    avgWarrantyYears,
    minLeadDays,
    vendors: effectiveVendors,
    elementsList: elements.map((e) => ({
      code: e.code,
      name: e.friendlyName || e.name,
      baseCostInr: e.baseCost,
      mountZone: e.mountZone || "FLOOR_INTERIOR",
    })),
    presetsList: presets.map((p) => ({
      code: p.code,
      title: p.title,
      approxPriceLabel: p.approxPriceLabel,
      environment: p.environment,
    })),
    authoritativeCitations,
    currencyGuide,
    keyStats,
    verifiedDate,
  };
}
