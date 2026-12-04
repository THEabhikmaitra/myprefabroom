import {
  getDefaultTaxPctForCountry,
  getDistanceUnitForCountry,
  getTaxLabelForCountry,
  resolveCurrencyForCountry,
  usesMetricDimensions,
} from "@/lib/currency/fxEngine";
import { findCountry } from "@/lib/geo/worldGeo";

export type RegionBlocId =
  | "SOUTH_ASIA"
  | "NORTH_AMERICA"
  | "EU_EEA"
  | "UK_COMMONWEALTH"
  | "GCC_MENA"
  | "APAC"
  | "LATAM"
  | "AFRICA";

export type BuyerSegmentKey = "RESIDENTIAL" | "COMMERCIAL" | "HOSPITALITY_CLINIC";

export interface SegmentLoanFit {
  shortTitle: string;
  fitLine: string;
  caveatLine: string;
}

export interface CountryPlaybook {
  countryCode: string;
  countryName: string;
  bloc: RegionBlocId;
  currency: string;
  taxLabel: string;
  defaultTaxPct: number;
  postalLabel: string;
  postalPlaceholder: string;
  distanceUnit: "mi" | "km";
  useMetricDimensions: boolean;
  craneUnitLabel: "tons" | "tonnes";
  taxIdLabel: string;
  sellerRegLabel: string;
  goodsClassification: string;
  transitDocLabel: string;
  domesticPaymentRails: string[];
  crossBorderRails: string[];
  defaultIncoterm: string;
  buyerPermitTicks: [string, string, string];
  buyerPermitDetail: string;
  craneAccessShort: string;
  loanBySegment: Record<BuyerSegmentKey, SegmentLoanFit>;
  financialRegulator: string;
  disclaimerShort: string;
  disclaimerFull: string;
}

interface CountryOverride {
  bloc?: RegionBlocId;
  postalLabel?: string;
  postalPlaceholder?: string;
  taxIdLabel?: string;
  sellerRegLabel?: string;
  goodsClassification?: string;
  transitDocLabel?: string;
  domesticPaymentRails?: string[];
  buyerPermitTicks?: [string, string, string];
  buyerPermitDetail?: string;
  financialRegulator?: string;
  loanOverrides?: Partial<Record<BuyerSegmentKey, SegmentLoanFit>>;
}

const EU_EEA_COUNTRIES = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IS", "IE",
  "IT", "LV", "LI", "LT", "LU", "MT", "NL", "NO", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "CH",
]);

const GCC_MENA_COUNTRIES = new Set([
  "AE", "SA", "QA", "KW", "OM", "BH", "EG", "JO", "LB", "MA", "TN", "DZ", "IQ", "YE", "SY", "LY", "PS",
]);

const SOUTH_ASIA_COUNTRIES = new Set(["IN", "BD", "LK", "NP", "BT", "MV", "PK", "AF"]);
const NORTH_AMERICA_COUNTRIES = new Set(["US", "CA", "PM", "BM", "GL"]);

const LATAM_COUNTRIES = new Set([
  "MX", "BR", "AR", "CL", "CO", "PE", "EC", "VE", "BO", "PY", "UY", "CR", "PA", "GT", "SV",
  "HN", "NI", "CU", "DO", "HT", "JM", "TT", "BB", "BS", "BZ", "GY", "SR", "GF",
]);

const UK_COMMONWEALTH_COUNTRIES = new Set(["GB", "AU", "NZ", "IM", "JE", "GG", "GI", "FK"]);

const AFRICA_COUNTRIES = new Set([
  "ZA", "NG", "KE", "GH", "TZ", "UG", "RW", "ET", "ZM", "ZW", "MW", "BW", "NA", "MU", "AO",
  "CM", "CI", "SN", "MG", "MZ", "CD", "CG", "GA", "GN", "ML", "NE", "BF", "BJ", "TG", "SL",
  "LR", "GM", "GW", "CV", "ST", "TD", "CF", "SS", "SD", "SO", "DJ", "ER", "LS", "SZ", "SC", "KM", "BI",
]);

export function resolveRegionBloc(countryCode: string): RegionBlocId {
  const cc = countryCode.toUpperCase();
  if (SOUTH_ASIA_COUNTRIES.has(cc)) return "SOUTH_ASIA";
  if (NORTH_AMERICA_COUNTRIES.has(cc)) return "NORTH_AMERICA";
  if (EU_EEA_COUNTRIES.has(cc)) return "EU_EEA";
  if (UK_COMMONWEALTH_COUNTRIES.has(cc)) return "UK_COMMONWEALTH";
  if (GCC_MENA_COUNTRIES.has(cc)) return "GCC_MENA";
  if (LATAM_COUNTRIES.has(cc)) return "LATAM";
  if (AFRICA_COUNTRIES.has(cc)) return "AFRICA";
  return "APAC";
}

const DEFAULT_LOAN_SEGMENTS: Record<BuyerSegmentKey, SegmentLoanFit> = {
  RESIDENTIAL: {
    shortTitle: "Home / Personal Loan",
    fitLine: "Personal loan, home-improvement credit, or card EMI",
    caveatLine: "Primary mortgage usually requires a permanent fixed building permit",
  },
  COMMERCIAL: {
    shortTitle: "Business / Asset Loan",
    fitLine: "Business term loan, working capital, or equipment financing",
    caveatLine: "Underwritten on business revenue, tax returns & bank statements",
  },
  HOSPITALITY_CLINIC: {
    shortTitle: "Commercial Project Loan",
    fitLine: "SME facility loan backed by project revenue or land/lease rights",
    caveatLine: "Portable cabins rarely qualify as auto-style easy collateral",
  },
};

const COUNTRY_OVERRIDES: Record<string, CountryOverride> = {
  IN: {
    bloc: "SOUTH_ASIA",
    postalLabel: "PIN Code",
    postalPlaceholder: "e.g. 411001",
    taxIdLabel: "GSTIN & PAN",
    sellerRegLabel: "Proprietorship / LLP / Pvt Ltd + GSTIN + PAN",
    goodsClassification: "HSN 9406 (Prefabricated) · SAC 9973 (Lease) · SAC 9954 (Works Contract)",
    transitDocLabel: "GST Tax Invoice + E-Way Bill + Dispatch Challan",
    domesticPaymentRails: ["UPI / IMPS", "NEFT / RTGS", "Milestone Bank Transfer"],
    buyerPermitTicks: ["Owner / RWA NOC", "Local Zoning Check", "Truck & Power Ready"],
    buyerPermitDetail: "Check Municipal / Development Authority / Gram Panchayat / CLU & rooftop RWA NOC before lifting.",
    financialRegulator: "RBI-Regulated Banks & NBFCs",
    loanOverrides: {
      RESIDENTIAL: {
        shortTitle: "Personal / Home-Improve",
        fitLine: "NBFC personal loan, home-improvement loan, or card EMI",
        caveatLine: "Home loan / LAP applies only for fixed permanent build with approved title",
      },
      COMMERCIAL: {
        shortTitle: "MSME / Equipment Loan",
        fitLine: "Business loan or asset finance via GST returns & bank statements",
        caveatLine: "Movable units rely on borrower cash-flow, not easy repossession",
      },
    },
  },
  US: {
    bloc: "NORTH_AMERICA",
    postalLabel: "ZIP Code",
    postalPlaceholder: "e.g. 90210",
    taxIdLabel: "EIN & State License",
    sellerRegLabel: "LLC / Corp (EIN) + State Modular / Contractor License",
    goodsClassification: "WCO HS 9406 · State Modular Insignia / IRC Appendix AQ",
    transitDocLabel: "Commercial Invoice + Bill of Lading + DOT Oversize Permit",
    domesticPaymentRails: ["ACH / FedNow", "Domestic Wire", "Card / Commercial Finance"],
    buyerPermitTicks: ["Owner / HOA Consent", "City Setback & ADU", "Crane & Utility Ready"],
    buyerPermitDetail: "Verify HOA covenants, setback lines, IRC Appendix AQ / local ADU code, and utility trenching.",
    financialRegulator: "Licensed Banks, Credit Unions & CFPB/TILA Lenders",
    loanOverrides: {
      RESIDENTIAL: {
        shortTitle: "HELOC / Personal Loan",
        fitLine: "Home improvement loan, HELOC, or unsecured installment credit",
        caveatLine: "30-yr mortgage applies only when anchored permanently as permitted ADU",
      },
      COMMERCIAL: {
        shortTitle: "SBA / Equipment Lease",
        fitLine: "Section 179 commercial equipment finance or SBA business line",
        caveatLine: "Underwritten on business financials & tax ID",
      },
    },
  },
  GB: {
    bloc: "UK_COMMONWEALTH",
    postalLabel: "Postcode",
    postalPlaceholder: "e.g. SW1A 1AA",
    taxIdLabel: "VAT Reg & Company No.",
    sellerRegLabel: "Ltd / Sole Trader + UTR / Companies House + VAT Reg",
    goodsClassification: "HS / Commodity Code 9406 · UK Part P & Part L",
    transitDocLabel: "VAT Invoice + Consignment Note + Abnormal Load Notice",
    domesticPaymentRails: ["Faster Payments", "BACS / CHAPS", "UK Business Finance"],
    buyerPermitTicks: ["Land / Landlord OK", "Class E / 2.5m Rule", "Crane & Power Ready"],
    buyerPermitDetail: "Confirm Planning Portal Class E height/boundary rules (2.5m) or Building Regs if sleeping overnight.",
    financialRegulator: "FCA-Authorised Lenders & Brokers",
  },
  AU: {
    bloc: "UK_COMMONWEALTH",
    postalLabel: "Postcode",
    postalPlaceholder: "e.g. 2000",
    taxIdLabel: "ABN & Builder License",
    sellerRegLabel: "ABN / ACN + State Builder Reg (QBCC / VBA / Fair Trading)",
    goodsClassification: "HS 9406 · ABCB National Construction Code (NCC)",
    transitDocLabel: "GST Tax Invoice + Consignment Note + NHVR Over-Dimension Permit",
    domesticPaymentRails: ["PayID / NPP", "EFT / BPAY", "Asset Finance"],
    buyerPermitTicks: ["Owner / Strata OK", "Council DA / CDC & BAL", "Crane & Slab Ready"],
    buyerPermitDetail: "Verify council CDC/DA rules, wind rating & BAL bushfire overlay before dispatch.",
    financialRegulator: "ASIC / APRA Regulated Australian Lenders",
  },
  CA: {
    bloc: "NORTH_AMERICA",
    postalLabel: "Postal Code",
    postalPlaceholder: "e.g. M5V 2T6",
    taxIdLabel: "BN & GST/HST ID",
    sellerRegLabel: "Federal / Provincial Corp + BN / GST-HST + CSA A277",
    goodsClassification: "HS 9406 · CSA A277 Modular Certification",
    transitDocLabel: "Tax Invoice + Bill of Lading + Provincial Heavy-Haul Permit",
    domesticPaymentRails: ["Interac e-Transfer", "EFT / Wire", "Commercial Leasing"],
    buyerPermitTicks: ["Owner / Strata OK", "ADU / Frost Pier Check", "Crane & Hookup Ready"],
    buyerPermitDetail: "Confirm CSA A277 factory compliance, frost-depth piers, and municipal laneway/ADU zoning.",
    financialRegulator: "OSFI & Provincial Regulated Lenders",
  },
  AE: {
    bloc: "GCC_MENA",
    postalLabel: "Postal / Makani",
    postalPlaceholder: "e.g. Dubai Area",
    taxIdLabel: "Trade License & TRN",
    sellerRegLabel: "DED / Freezone Trade License + Federal Tax Authority TRN",
    goodsClassification: "GCC HS 9406 · Estidama / Al Sa'fat Envelope",
    transitDocLabel: "VAT Tax Invoice + Delivery Note + Municipality Gate Pass",
    domesticPaymentRails: ["Aani / FTS", "UAE IBAN Transfer", "Corporate Cheques"],
    buyerPermitTicks: ["Landlord / Master NOC", "Municipality / Civil Def.", "Crane & Utility Pass"],
    buyerPermitDetail: "Obtain plot NOC, municipality temporary structure approval, and Civil Defense clearance.",
    financialRegulator: "CBUAE-Licensed Banks & Finance Companies",
  },
  SA: {
    bloc: "GCC_MENA",
    postalLabel: "National Address / Postal",
    postalPlaceholder: "e.g. 12211",
    taxIdLabel: "CR Number & ZATCA VAT",
    sellerRegLabel: "Commercial Reg (CR) + ZATCA 15-Digit VAT ID",
    goodsClassification: "HS 9406 · SASO & Saudi Building Code (SBC)",
    transitDocLabel: "ZATCA E-Invoice + Delivery Note + Transport Waybill",
    domesticPaymentRails: ["SARIE Instant", "SADAD / IBAN Wire", "SME Term Finance"],
    buyerPermitTicks: ["Title / Lease Consent", "Balady / SBC Check", "Site & Power Ready"],
    buyerPermitDetail: "Verify Balady municipality approval & SBC thermal/wind compliance before delivery.",
    financialRegulator: "SAMA-Regulated Banks & Finance Companies",
  },
  SG: {
    bloc: "APAC",
    postalLabel: "Postal Code",
    postalPlaceholder: "e.g. 018956",
    taxIdLabel: "UEN & GST Reg",
    sellerRegLabel: "ACRA UEN + IRAS GST Registration",
    goodsClassification: "HS 9406 · BCA Structural & SCDF Fire Norms",
    transitDocLabel: "GST Invoice + Delivery Order + LTA Oversize Escort (if wide)",
    domesticPaymentRails: ["PayNow Corporate", "FAST / GIRO", "SME Equipment Loan"],
    buyerPermitTicks: ["JTC / Landlord NOC", "BCA / URA Approval", "Crane & Power Ready"],
    buyerPermitDetail: "Confirm URA / BCA temporary permit, SCDF fire separation, and site lifting permit.",
    financialRegulator: "MAS-Regulated Banks & Major Finance Companies",
  },
  DE: {
    bloc: "EU_EEA",
    postalLabel: "PLZ",
    postalPlaceholder: "e.g. 10115",
    taxIdLabel: "USt-IdNr. (VAT) & EORI",
    sellerRegLabel: "GmbH / Gewerbe + USt-IdNr. + EN 1993 Conformity",
    goodsClassification: "KN / HS 9406 · EN 1993 Eurocode & GEG",
    transitDocLabel: "Rechnung (VAT) + CMR Waybill + Schwertransport Permit",
    domesticPaymentRails: ["SEPA Instant", "SEPA Credit Transfer", "SME Asset Lease"],
    buyerPermitTicks: ["Owner Permission", "Bauantrag / Local Zone", "Crane & Utility Ready"],
    buyerPermitDetail: "Verify local Baugenehmigung / Bauantrag threshold and GEG insulation rules before build.",
    financialRegulator: "BaFin-Regulated Banks & Credit Institutions",
  },
};

const BLOC_DEFAULTS: Record<RegionBlocId, Omit<CountryOverride, "loanOverrides"> & { financialRegulator: string }> = {
  SOUTH_ASIA: {
    postalLabel: "Postal / PIN Code",
    postalPlaceholder: "Postal code",
    taxIdLabel: "Tax / VAT / GST ID",
    sellerRegLabel: "Registered Company + Tax ID",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Tax Invoice + Dispatch Waybill + Packing List",
    domesticPaymentRails: ["Local Bank Transfer", "Instant Rail", "Milestone Schedule"],
    buyerPermitTicks: ["Owner / Society OK", "Local Zoning Check", "Truck & Power Ready"],
    buyerPermitDetail: "Verify municipal / rural zoning permission, owner consent, and crane lane width.",
    financialRegulator: "Central Bank Regulated Banks & Lenders",
  },
  NORTH_AMERICA: {
    postalLabel: "ZIP / Postal Code",
    postalPlaceholder: "ZIP or Postal",
    taxIdLabel: "Tax ID / Business Reg",
    sellerRegLabel: "Registered Entity + Contractor / Tax ID",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Invoice + Bill of Lading + Oversize Permit",
    domesticPaymentRails: ["ACH / EFT Wire", "Commercial Card", "Equipment Finance"],
    buyerPermitTicks: ["Owner / HOA OK", "Local Permit / ADU", "Crane & Power Ready"],
    buyerPermitDetail: "Check municipal setbacks, local ADU rules, snow/wind rating & crane reach.",
    financialRegulator: "Regulated National & State Credit Lenders",
  },
  EU_EEA: {
    postalLabel: "Postcode / PLZ",
    postalPlaceholder: "Postal code",
    taxIdLabel: "EU VAT ID & EORI",
    sellerRegLabel: "Company Reg + VAT ID + Eurocode EN 1993",
    goodsClassification: "CN / HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "VAT Invoice + CMR Consignment Note + Packing List",
    domesticPaymentRails: ["SEPA / IBAN", "SEPA Instant", "Asset Finance"],
    buyerPermitTicks: ["Landowner Consent", "Planning Permission", "Crane & Hookup Ready"],
    buyerPermitDetail: "Check municipal planning rules & Eurocode snow/wind/energy specs prior to fabrication.",
    financialRegulator: "EU / National NCA Regulated Financial Institutions",
  },
  UK_COMMONWEALTH: {
    postalLabel: "Postcode",
    postalPlaceholder: "Postcode",
    taxIdLabel: "Business & VAT/GST ID",
    sellerRegLabel: "Company Registration + Tax ID",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Tax Invoice + Freight Consignment Note",
    domesticPaymentRails: ["Local Instant Bank Transfer", "Electronic Wire", "Asset Finance"],
    buyerPermitTicks: ["Owner Consent", "Council / Code Check", "Crane & Power Ready"],
    buyerPermitDetail: "Confirm local planning/building exemption limits, boundary clearance, and crane pad.",
    financialRegulator: "National Prudential & Conduct Regulated Lenders",
  },
  GCC_MENA: {
    postalLabel: "Postal / Box Code",
    postalPlaceholder: "Area / Postal",
    taxIdLabel: "Commercial Reg & VAT/TRN",
    sellerRegLabel: "Trade License / CR + Tax TRN",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "VAT Invoice + Delivery Note + Site Gate Pass",
    domesticPaymentRails: ["Local IBAN Wire", "Instant Transfer", "LC / Milestone"],
    buyerPermitTicks: ["Plot / Landlord NOC", "Municipality Permit", "Crane & Utility Pass"],
    buyerPermitDetail: "Secure municipality / civil-defense approval, heat-shield envelope & site gate clearance.",
    financialRegulator: "Central Bank Regulated Islamic & Commercial Banks",
  },
  APAC: {
    postalLabel: "Postal Code",
    postalPlaceholder: "Postal code",
    taxIdLabel: "Business Reg & Tax ID",
    sellerRegLabel: "Corporate Reg + Local Tax ID",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Tax / Commercial Invoice + Waybill + Packing List",
    domesticPaymentRails: ["Local Fast Transfer", "Bank Wire", "SME Asset Credit"],
    buyerPermitTicks: ["Owner / Estate OK", "Building / Fire Check", "Crane & Power Ready"],
    buyerPermitDetail: "Check municipal/district structural, typhoon/seismic & fire codes before dispatch.",
    financialRegulator: "National Central Bank / Monetary Authority Lenders",
  },
  LATAM: {
    postalLabel: "Postal / CEP",
    postalPlaceholder: "Postal code",
    taxIdLabel: "Tax ID (CNPJ/RFC/RUT)",
    sellerRegLabel: "Registered Entity + National Tax ID",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Electronic Fiscal Invoice + Freight Waybill",
    domesticPaymentRails: ["Local Instant Pay", "Bank Wire", "Commercial Credit"],
    buyerPermitTicks: ["Title / Lease Consent", "Municipal Permit", "Crane & Power Ready"],
    buyerPermitDetail: "Confirm municipal zoning rules, hurricane/seismic anchoring & site access.",
    financialRegulator: "Central Bank Supervised Banks & Credit Entities",
  },
  AFRICA: {
    postalLabel: "Postal / Area Code",
    postalPlaceholder: "Postal / Area",
    taxIdLabel: "Company Reg & VAT/TIN",
    sellerRegLabel: "Certificate of Incorporation + Tax PIN/TIN",
    goodsClassification: "WCO HS 9406 (Prefabricated Buildings)",
    transitDocLabel: "Tax Invoice + Waybill / Bill of Lading + Packing List",
    domesticPaymentRails: ["EFT / Bank Wire", "Mobile / Instant Bank", "SME Equipment Loan"],
    buyerPermitTicks: ["Title / Lease OK", "Local Council Approval", "Crane & Power Ready"],
    buyerPermitDetail: "Confirm council approval, concrete plinth prep & power/septic readiness.",
    financialRegulator: "Central Bank Licensed Commercial Banks & MFIs",
  },
};

export function getCountryPlaybook(countryCode?: string | null): CountryPlaybook {
  const cc = String(countryCode || "US").trim().toUpperCase() || "US";
  const country = findCountry(cc);
  const currency = resolveCurrencyForCountry(cc, "USD");
  const bloc = COUNTRY_OVERRIDES[cc]?.bloc || resolveRegionBloc(cc);
  const blocCfg = BLOC_DEFAULTS[bloc];
  const ov = COUNTRY_OVERRIDES[cc] || {};

  const distanceUnit = getDistanceUnitForCountry(cc, currency);
  const useMetricDimensions = usesMetricDimensions(cc);
  const taxLabel = getTaxLabelForCountry(cc, currency);
  const defaultTaxPct = getDefaultTaxPctForCountry(cc, currency);

  return {
    countryCode: country?.code || cc,
    countryName: country?.name || cc,
    bloc,
    currency,
    taxLabel,
    defaultTaxPct,
    postalLabel: ov.postalLabel || blocCfg.postalLabel || "Postal Code",
    postalPlaceholder: ov.postalPlaceholder || blocCfg.postalPlaceholder || "Postal code",
    distanceUnit,
    useMetricDimensions,
    craneUnitLabel: distanceUnit === "mi" && cc !== "GB" ? "tons" : "tonnes",
    taxIdLabel: ov.taxIdLabel || blocCfg.taxIdLabel || "Tax ID",
    sellerRegLabel: ov.sellerRegLabel || blocCfg.sellerRegLabel || "Registered Business",
    goodsClassification: ov.goodsClassification || blocCfg.goodsClassification || "WCO HS 9406",
    transitDocLabel: ov.transitDocLabel || blocCfg.transitDocLabel || "Commercial Invoice + Waybill",
    domesticPaymentRails: ov.domesticPaymentRails || blocCfg.domesticPaymentRails || ["Bank Wire", "Card"],
    crossBorderRails: [
      "SWIFT / Multi-Currency Wire",
      "Incoterms: EXW · FOB · CIF · DDP",
      "Bill of Lading + Certificate of Origin (HS 9406)",
    ],
    defaultIncoterm: "EXW / Delivered (Domestic) · FOB / CIF (Export)",
    buyerPermitTicks: ov.buyerPermitTicks || blocCfg.buyerPermitTicks || [
      "Owner Consent",
      "Local Zoning Check",
      "Crane & Power Ready",
    ],
    buyerPermitDetail:
      ov.buyerPermitDetail ||
      blocCfg.buyerPermitDetail ||
      "Confirm landowner consent, local zoning/building rules, and truck/crane clearance.",
    craneAccessShort: useMetricDimensions
      ? "Min 3.6m lane for crane · Narrower? Pick Flat-Pack"
      : "Min 12ft lane for crane · Narrower? Pick Flat-Pack",
    loanBySegment: {
      RESIDENTIAL: ov.loanOverrides?.RESIDENTIAL || DEFAULT_LOAN_SEGMENTS.RESIDENTIAL,
      COMMERCIAL: ov.loanOverrides?.COMMERCIAL || DEFAULT_LOAN_SEGMENTS.COMMERCIAL,
      HOSPITALITY_CLINIC: ov.loanOverrides?.HOSPITALITY_CLINIC || DEFAULT_LOAN_SEGMENTS.HOSPITALITY_CLINIC,
    },
    financialRegulator: ov.financialRegulator || blocCfg.financialRegulator,
    disclaimerShort: "Indicative plan only — confirm local permits, tax & loan terms with licensed pros.",
    disclaimerFull:
      "MyPrefabRoom is a 3D planning & guided marketplace coordinator — not a bank, lender, or legal/tax firm. Always confirm municipal/zoning approvals, structural foundation loads, GST/VAT/customs treatment, and financing terms with qualified local engineers, tax/legal advisors, and regulated lending partners.",
  };
}
