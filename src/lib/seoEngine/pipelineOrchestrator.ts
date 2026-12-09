import { prisma } from "@/lib/prisma";
import { GroundedCatalogSummary, loadGroundedCatalog } from "./catalogGrounder";
import { generateWithBestLlm, hasCloudLlmConfigured, runWithConcurrency } from "./llmRouter";
import {
  humanizeSectionsWithAi,
  compileHumanizedPostFields,
  humanizeMarkdownDeterministic,
  humanizeTextPlain,
  getContentYear,
} from "./humanizerPass";
import { buildSchemaJsonLd } from "./guideReader";
import { resolveProfileForGeoAsync } from "./authorProfileStore";
import { resolveAuthorProfile } from "./authorsCatalog";
import { countWords, scoreSeoPost, slugifySeo } from "./complianceScorer";
import {
  buildProfileSpecificContextBlock,
  buildProfileSpecificFaqs,
  extractKeywordProfile,
  KeywordProfile,
} from "./keywordProfile";
import {
  formatGeoAmount,
  formatLocalizedCatalogInr,
  formatPerDistanceRate,
  getGeoMarketProfile,
  localizeCatalogAmount,
} from "./geoPricing";
import {
  LlmRuntimeConfig,
  SeoClusterRole,
  SeoFaqItem,
  SeoGeoTarget,
  SeoIntentType,
  SeoSectionBlock,
} from "./types";

interface BlueprintSectionSpec {
  id: string;
  heading: string;
  focus: string;
  category:
    | "INTRO"
    | "QUICK_TABLE"
    | "METHODOLOGY"
    | "VENDOR_PROFILES"
    | "NEED_ROUTER"
    | "COST"
    | "PRODUCTS"
    | "PLANNING"
    | "SPECIALISTS"
    | "COMPARISONS"
    | "ELIGIBILITY"
    | "PROBLEMS"
    | "SEGMENTS"
    | "FINANCING"
    | "MAINTENANCE"
    | "GEO_HUBS"
    | "CHECKLIST"
    | "SCENARIOS"
    | "DECISION"
    | "VERDICT";
}

const GEO_LABELS: Record<SeoGeoTarget, { name: string; currencyNote: string; permitBody: string }> = {
  GLOBAL: {
    name: "International Markets (US, UK, Europe, Australia & Canada)",
    currencyNote: "USD ($18,000–$65,000), GBP (£14,500–£42,000), AUD (A$24,000–A$72,000), and EUR (€17,500–€58,000)",
    permitBody: "IRC Appendix AQ (US), UK Class E Permitted Development, ABCB NCC (AU), and EN 1993 Eurocodes",
  },
  US: {
    name: "United States & Canada",
    currencyNote: "USD ($18,000–$65,000 turnkey backyard ADU / studio ranges)",
    permitBody: "IRC Appendix AQ, local municipal setbacks, HOA covenants, and Title 24 / IECC R-values",
  },
  UK: {
    name: "United Kingdom & Ireland",
    currencyNote: "GBP (£14,500–£42,000 insulated garden room / studio ranges incl. VAT)",
    permitBody: "UK Planning Portal Class E Permitted Development (2.5m boundary eaves rule, Part P electrical, Part L insulation)",
  },
  AU: {
    name: "Australia & New Zealand",
    currencyNote: "AUD (A$24,000–A$72,000 backyard studio / granny flat ranges)",
    permitBody: "ABCB National Construction Code (NCC), Complying Development Certificate (CDC), BAL bushfire & wind ratings",
  },
  IN: {
    name: "India",
    currencyNote: "INR (₹3.1L–₹7.8L turnkey portacabin, plus 18% GST HSN 9406 and Hydra crane charges)",
    permitBody: "Municipal rooftop load / NOC clearance, IS 800 steel framing, BIS seismic Zone II–V anchoring",
  },
};

export function buildAuthorityBlueprint20(keyword: string, geo: SeoGeoTarget): BlueprintSectionSpec[] {
  const geoInfo = GEO_LABELS[geo];
  const kwTitle = keyword.replace(/\b\w/g, (c) => c.toUpperCase());
  return [
    {
      id: "sec-01-intro",
      heading: `Introduction: Finding & Planning ${kwTitle} (${getContentYear()} Authority Guide)`,
      focus: "Informational overview, consumer shift to backyard/rooftop prefabricated rooms, why pre-planning prevents hidden crane/permit costs, core qualification basics.",
      category: "INTRO",
    },
    {
      id: "sec-02-quick-comparison",
      heading: `Quick Comparison: Verified Prefab Room Makers & Fleet Hubs (${geoInfo.name})`,
      focus: "Commercial comparison table of verified partner manufacturers from live database with city, best use-case, lead days, warranty, and items buyers must verify.",
      category: "QUICK_TABLE",
    },
    {
      id: "sec-03-methodology",
      heading: "How We Evaluate & Verify Prefab Manufacturers (Methodology & Disclosures)",
      focus: "Transparent 10-criteria grading rubric (chassis steel gauge, GST/business verification, PUF density, flat-pack engineering, aftercare), paid/sponsored placement disclosure.",
      category: "METHODOLOGY",
    },
    {
      id: "sec-04-vendor-profiles",
      heading: "Detailed Capabilities Profiles of Verified Modular Manufacturers",
      focus: "Identical structured review template per verified factory: overview, 20ft/40ft baseline rate, flat-pack capability, refurb stock, warranty, limitations, ideal buyer.",
      category: "VENDOR_PROFILES",
    },
    {
      id: "sec-05-best-for-need",
      heading: "Which Prefab Spec or Manufacturer Matches Your Specific Need?",
      focus: "Need-based router covering WFH office pods, rooftop terrace rooms, narrow-lane knock-down kits, used budget cabins, off-grid solar rooms, and commercial cafe pods.",
      category: "NEED_ROUTER",
    },
    {
      id: "sec-06-costs",
      heading: `Complete ${getContentYear()} Cost Breakdown Across ${geoInfo.currencyNote}`,
      focus: "Itemized factory vs insulated upgrade vs freight vs crane vs tax breakdown plus 9-row Hidden Costs Checklist before signing.",
      category: "COST",
    },
    {
      id: "sec-07-products-guide",
      heading: "Complete Guide to Prefab Structural Modules, Glass & Off-Grid Add-Ons",
      focus: "Deep standardized breakdown (what it is, ideal candidate, timeline, lifespan, price impact, limits) for 20ft/40ft hulls, PUF-75 canopy, split inverter AC, rooftop solar, bathroom pods, and decks.",
      category: "PRODUCTS",
    },
    {
      id: "sec-08-smile-room-planning",
      heading: "Complete Prefab Space Planning, Digital 3D Previews & Floorplan Proportions",
      focus: "Translating room acoustics, daylight cross-ventilation, ceiling height, and 3D digital twin previews into factory build drawings without unrealistic expectations.",
      category: "PLANNING",
    },
    {
      id: "sec-09-specialists",
      heading: "Who Should Build & Approve Your Project? Fabricator vs Civil Engineer vs Rigger Matrix",
      focus: "Comparison table clarifying factory manufacturer vs licensed structural engineer vs municipal planner vs Part-P/licensed electrician vs crane contractor roles.",
      category: "SPECIALISTS",
    },
    {
      id: "sec-10-comparisons",
      heading: "Head-to-Head System Comparisons: Veneer-Clad Steel vs PUF vs Used Containers vs Masonry",
      focus: "Structured vs-comparisons: Brand New vs Refurbished vs Used WWT, 75mm Canopy vs 50mm PUF, Ready-Built Crane vs Knock-Down Kit, Prefab Cabin vs Brick-and-Mortar.",
      category: "COMPARISONS",
    },
    {
      id: "sec-11-eligibility-risks",
      heading: "Site Eligibility, Structural Load Risks, Drainage & Engineering Limitations (YMYL)",
      focus: "Who should avoid heavy rooftop lifts without I-beams, RCC 2.0 kN/m² limits, waterproofing damage, condensation risk, damp coastal corrosion, crane street width caps.",
      category: "ELIGIBILITY",
    },
    {
      id: "sec-12-specific-problems",
      heading: "Solving Specific Property Constraints: Tight Lanes, Heatwaves, Monsoons & Rentals",
      focus: "Repeatable Problem->Solution matrix covering 12+ concrete homeowner issues (narrow <12ft lane, HT overhead wires, extreme summer heat, urgent 14-day setup, zero permanent foundation).",
      category: "PROBLEMS",
    },
    {
      id: "sec-13-segments",
      heading: "Custom Prefab Solutions by Buyer Lifestyle: Remote Workers, Seniors, Families & Businesses",
      focus: "WFH acoustic pods, multigenerational accessible granny-flat ADUs with grab rails, wedding/guest overflow suites, retail kiosks & boutique backyard clinics.",
      category: "SEGMENTS",
    },
    {
      id: "sec-14-financing-tax",
      heading: "Permits, Construction Loans, Home Equity, Tax Classification & Rental Payback ROI",
      focus: `Zoning rules (${geoInfo.permitBody}), HELOC/personal loan APR vs turnkey ROI, Airbnb/office rental payback math, India GST HSN 9406 & solar clean energy incentives.`,
      category: "FINANCING",
    },
    {
      id: "sec-15-maintenance",
      heading: "How Long Prefab Rooms Last: 10-Year Sealant, Rust & Component Maintenance Schedule",
      focus: "20-30 year structural lifespan, year-by-year waterproofing/sealant/gasket care, AC drain pitch, split-roof recoating, crane-relocation resale liquidity.",
      category: "MAINTENANCE",
    },
    {
      id: "sec-16-geo-hubs",
      heading: `Regional & Neighborhood Deployment Guide Across ${geoInfo.name}`,
      focus: "Location-specific freight distance economics, coastal humid waterproofing vs desert thermal shielding, municipal inspection expectations across major cities & suburbs.",
      category: "GEO_HUBS",
    },
    {
      id: "sec-17-checklist",
      heading: "How to Choose & Verify a Prefab Fabricator: 6-Category Consultation Checklist & Red Flags",
      focus: "Exact questions across Credentials, Design/Engineering, Materials, Itemized Quotes, Structural Safety, and Aftercare + 9 Contract Red Flags.",
      category: "CHECKLIST",
    },
    {
      id: "sec-18-scenarios",
      heading: "Real-World Hypothetical Budget & Deployment Scenarios (Transparent Benchmarks)",
      focus: "Three detailed non-fabricated deployment blueprints comparing Ground Backyard Office, Rooftop PUF-75 Terrace Room, and Factory-Refurbished Shop Pod.",
      category: "SCENARIOS",
    },
    {
      id: "sec-19-decision-matrix",
      heading: "Interactive Buying Matrix: Picking Your Module Spec Before Calling Makers",
      focus: "Structured step-by-step triage helping readers finalize 20ft vs 40ft, ready vs knock-down, and insulation specs before requesting quotes.",
      category: "DECISION",
    },
    {
      id: "sec-20-verdict",
      heading: `Final Verdict: Selecting the Safe, Cost-Transparent Setup for ${kwTitle}`,
      focus: "Actionable closing roadmap connecting interactive 3D modeling, GPS distance costing, and multi-maker quote comparison.",
      category: "VERDICT",
    },
  ];
}

export function buildClusteredAeoFaqs(
  keyword: string,
  catalog: GroundedCatalogSummary,
  profile?: KeywordProfile,
  targetGeo: SeoGeoTarget = "GLOBAL"
): SeoFaqItem[] {
  const geo: SeoGeoTarget = targetGeo || profile?.inferredGeo || "GLOBAL";
  const market = getGeoMarketProfile(geo);
  const f = (inr: number, compact = false) => formatLocalizedCatalogInr(inr, geo, { compact });
  const c20 = f(catalog.cabin20CostInr);
  const c40 = f(catalog.cabin40CostInr);
  const c20TurnkeyHi = f(Math.round(catalog.cabin20CostInr * 1.85));
  const c40TurnkeyLo = f(Math.round(catalog.cabin40CostInr * 1.35));
  const c40TurnkeyHi = f(Math.round(catalog.cabin40CostInr * 2.15));
  const canopy = f(catalog.canopy75CostInr);
  const kdFee = f(catalog.knockDownAssemblyInr);
  const craneG = f(catalog.craneGroundInr);
  const craneT = f(catalog.craneTerraceInr);
  const bathLo = f(75000);
  const bathHi = f(135000);
  const plinthLo = f(8000);
  const plinthHi = f(18000);
  const zeroCost = formatGeoAmount(0, geo);
  const distRate = formatPerDistanceRate(catalog.transportPerKm20ftInr, geo);
  const radiusLabel = market.distanceUnit === "mi" ? "30–100 miles" : "50–150 km";
  const businessIdLabel = market.isIndia
    ? "GSTIN registration"
    : market.countryCode === "GB"
    ? "Companies House / VAT registration"
    : market.countryCode === "AU"
    ? "ABN / QBCC builder registration"
    : "state contractor / modular builder license";
  const profileFaqs = profile ? buildProfileSpecificFaqs(keyword, profile) : [];
  const baseFaqs: SeoFaqItem[] = [
    // Cluster A — General Basics
    { cluster: "A. General Basics", question: `What is ${keyword} and how is it built?`, answer: "A prefabricated modular room is fabricated inside a climate-controlled factory using welded hollow structural steel frames, insulated sandwich wall panels, double-glazed windows, and pre-wired electrical conduits before delivery by trailer or flat-pack assembly." },
    { cluster: "A. General Basics", question: "How fast can a prefab room be installed compared to brick construction?", answer: `Verified factory partners dispatch finished 20ft and 40ft modules in ${catalog.minLeadDays}–21 days, with on-site placement completed in 2–4 hours by crane or 1–2 days via flat-pack bolting—versus 3–6 months for conventional masonry.` },
    { cluster: "A. General Basics", question: "Are prefabricated rooms durable enough for permanent daily living?", answer: "Yes, when built with >=2.0mm structural steel corner posts, marine-grade epoxy primers, fiber-cement/marine plywood floors, and high-density PUF/Rockwool insulation—delivering 20–30+ year service life." },
    { cluster: "A. General Basics", question: "Can a prefabricated cabin be relocated if I move houses?", answer: "Single-module 20ft and 40ft units include ISO-grade corner lift points engineered for crane re-lifting onto a flatbed truck, retaining substantial secondary resale liquidity." },
    { cluster: "A. General Basics", question: "What is the standard floor area of a 20ft and 40ft prefab module?", answer: "A 20ft unit measures 6.06m × 2.44m (approx. 160 sq ft / 14.8 m² exterior envelope), while a 40ft unit measures 12.19m × 2.44m (320 sq ft / 29.7 m²). Multi-module joins double or triple usable space." },

    // Cluster B — Manufacturer Selection & E-E-A-T
    { cluster: "B. Selecting Verified Makers", question: `How do I verify whether a prefab manufacturer in ${market.countryLabel} is trustworthy?`, answer: `Verify active ${businessIdLabel}, physical workshop street address, steel frame thickness specs in writing, itemized crane exclusions, and documented weld/leak warranties.` },
    { cluster: "B. Selecting Verified Makers", question: "Should I pick a local yard or an out-of-region fabricator?", answer: `Because 20ft wide-load transport averages ~${distRate}, ordering within ${radiusLabel} often beats slightly cheaper distant factory quotes once round-trip crane mobilization is added.` },
    { cluster: "B. Selecting Verified Makers", question: "Do sponsored manufacturers pay to override safety or quality criteria?", answer: "No. On MyPrefabRoom, sponsored placement flags paid promotional visibility transparently while technical scores remain strictly tied to warranty length, flat-pack capability, verified delivery options, and transparent rate cards." },
    { cluster: "B. Selecting Verified Makers", question: "In-house factory assembly vs local welding crew: which is safer?", answer: "Controlled factory welding jigs ensure square door plumbness, uniform anti-corrosion coatings, and hidden conduit safety tested before dispatch, reducing on-site rain delays and sloppy site welds." },
    { cluster: "B. Selecting Verified Makers", question: "What questions must I ask before paying any factory deposit?", answer: "Ask in writing: exact steel RHS tube wall thickness, PUF panel density (kg/m³), floor board thickness, included/excluded crane tonnage, wire capacity ratings, and written water-leak warranty terms." },

    // Cluster C — Pricing & Hidden Fees
    { cluster: "C. Costs & Hidden Fees", question: `How much does a 20ft prefab room cost in ${market.countryLabel} (${getContentYear()})?`, answer: `Base insulated 20ft modules in ${market.countryLabel} (${market.currency}) start around ${c20}, with full turnkey setup (delivery, crane set, site pads, and ${market.taxLabel}) typically ranging ${c20}–${c20TurnkeyHi}.` },
    { cluster: "C. Costs & Hidden Fees", question: `How much does a larger 40ft studio or 1-bed modular unit cost in ${market.currency}?`, answer: `Base 40ft modular units begin near ${c40} before site prep, while fully plumbed turnkey 40ft studios with bath/kitchenette and utilities commonly run ${c40TurnkeyLo}–${c40TurnkeyHi} in ${market.currency}.` },
    { cluster: "C. Costs & Hidden Fees", question: "What hidden costs commonly surprise first-time prefab buyers?", answer: `Five hidden costs cause most surprises: high-reach crane hire, narrow-access flat-pack assembly labor, concrete pier footings or structural load beams, utility trenching, and regional ${market.taxLabel}.` },
    { cluster: "C. Costs & Hidden Fees", question: "Can I arrange my own transport (Self-Pickup) to lower the quote?", answer: `Yes. If you operate your own flatbed or local boom truck, choosing Self-Pickup eliminates platform freight margins (${zeroCost} delivery surcharge).` },
    { cluster: "C. Costs & Hidden Fees", question: "Are cheap uninsulated container shells safe for home offices?", answer: "Cheap single-sheet boxes trap extreme radiant solar heat above 45–50°C (113–122°F) indoors, suffer condensation drip on electronics, and lack proper GFCI/RCCB earthing—costing more to retrofit later than specifying 50mm–75mm PUF upfront." },

    // Cluster D — Structural Loads & Foundations
    { cluster: "D. Structural Loads & Foundations", question: "Can I place a prefab room safely on a flat concrete terrace or deck slab?", answer: "Yes, provided a licensed structural engineer verifies bearing capacity and places longitudinal steel I-beam load-transfer runners across primary bearing walls/columns rather than loading mid-span slabs directly." },
    { cluster: "D. Structural Loads & Foundations", question: "How much does a 20ft prefabricated room weigh?", answer: "An outfitted 20ft insulated steel room with durable flooring, HVAC, and partitioned glazing typically weighs 1,600–2,400 kg (3,500–5,300 lbs) spread across corner bearing pads." },
    { cluster: "D. Structural Loads & Foundations", question: "Will placing a cabin on an existing roof slab damage waterproofing?", answer: "Never set metal runners flat onto roof membranes. Elevate the chassis 150–200mm (6–8 in) on cushioned concrete plinth blocks or welded steel pedestals so rainwater flows freely and membranes stay inspectable." },
    { cluster: "D. Structural Loads & Foundations", question: "What ground foundation is cheapest for a lawn or backyard office pod?", answer: "Compact level ground pods generally require 6 precast concrete plinth piers or helical screw piles over compacted gravel rather than a full expensive continuous poured slab." },
    { cluster: "D. Structural Loads & Foundations", question: "How much extra does high-reach crane rigging cost vs standard ground placement?", answer: `Standard ground unloading averages ~${craneG}, whereas lifting over fences or buildings requires heavier telescopic boom cranes (~${craneT}+ depending on setback distance).` },
    { cluster: "D. Structural Loads & Foundations", question: "Do prefab cabins require anchoring bolts against high cyclonic or coastal winds?", answer: "Yes. In coastal, hurricane, or elevated wind belts, anchor chassis corner baseplates using galvanized J-bolts or hurricane tie-downs secured into concrete piers or engineered structural runners." },

    // Cluster E — Permits, Zoning & Compliance (YMYL)
    { cluster: "E. Permits & Zoning Codes", question: "Do US homeowners need a building permit for a backyard office pod?", answer: "Many US counties exempt detached single-story non-habitable office/sheds under 100–120 sq ft from building permits (subject to yard setbacks), while plumbed ADUs or electric service subpanels always require permitting." },
    { cluster: "E. Permits & Zoning Codes", question: "When is a UK garden room exempt under Class E Permitted Development?", answer: "Under UK Class E rules, detached rear garden outbuildings not used for overnight sleeping generally need no planning permission if kept single-story, <=2.5m high within 2m of boundaries, covering <50% of garden land." },
    {
      cluster: "E. Permits & Zoning Codes",
      question: market.isIndia
        ? "What permits apply in India for farmhouses vs urban terraces?"
        : `What local municipal approvals apply for ${keyword} in ${market.countryLabel}?`,
      answer: market.isIndia
        ? "Portable non-permanent units on private agricultural/industrial land typically avoid heavy permanent masonry FSI penalties, whereas urban apartment terraces require Housing Society NOCs and municipal structural safety adherence."
        : `Under ${market.permitBody}, check boundary setbacks, maximum detached eaves height, lot coverage caps, and electrical/plumbing tie-in inspections before factory fabrication starts.`,
    },
    { cluster: "E. Permits & Zoning Codes", question: "Can I legally rent out a backyard prefab pod on Airbnb?", answer: "Short-term rental legality depends strictly on municipal ADU zoning, fire egress windows, hardwired smoke alarms, and local short-term rental registration—verify city code before investing for rental ROI." },
    { cluster: "E. Permits & Zoning Codes", question: "Do I need a certified electrician to hook up mains power?", answer: "Always yes. Even factory pre-wired pods require licensed on-site armored subpanel trenching, dedicated GFCI/RCCB earth-leakage protection, and code-compliant grounding." },

    // Cluster F — New vs Refurbished vs 2nd-Hand
    { cluster: "F. New vs 2nd-Hand Units", question: "How much cheaper is a factory-refurbished cabin than brand new?", answer: `Factory-refurbished units typically save around ${catalog.refurbDiscountPct}% off new build prices (${f(Math.round(catalog.cabin20CostInr * (1 - catalog.refurbDiscountPct / 100)))} baseline) while providing new interior cladding, re-sealed roofs, fresh paint, and serviced wiring.` },
    { cluster: "F. New vs 2nd-Hand Units", question: "What does Used Wind & Water Tight (WWT) mean and what are its risks?", answer: `Used As-Is WWT units cost roughly ${catalog.usedWwtDiscountPct}% less than new builds and guarantee no open roof holes during transit, but carry cosmetic dents, older insulation, and zero extended cosmetic warranty.` },
    { cluster: "F. New vs 2nd-Hand Units", question: "What red flags must I check before buying a second-hand cabin?", answer: `Crawl underneath to inspect floor channel rust/pitting, press floor corners for soft water-damaged ply, hose-test roof weld corners, and verify clear seller title / ${market.taxLabel} ownership bill before lifting.` },
    { cluster: "F. New vs 2nd-Hand Units", question: "Do refurbished units qualify for manufacturer leak warranties?", answer: "Established fabricators routinely offer 1–3 year seam leak warranties on refurbished re-sealed hulls (versus 5–7 years on brand-new custom steel fabrications)." },
    { cluster: "F. New vs 2nd-Hand Units", question: "Can a used shipping container be converted into an insulated living room?", answer: "Yes, though cutting Corten container walls for doors and sliding glass requires welded steel frame reinforcement, fresh chemical rust passivation, and 50mm-75mm internal PUF or Rockwool battening." },
    { cluster: "F. New vs 2nd-Hand Units", question: "How long do factory-refurbished modular rooms last compared to brand-new builds?", answer: "A properly stripped, zinc-primed, and re-sealed refurbished steel chassis commonly serves another 12-18 years, compared with 20-30+ years for a brand-new welded RHS modular structure." },

    // Cluster G — Insulation, Canopies & Comfort
    { cluster: "G. Thermal & Acoustic Comfort", question: "PUF vs Rockwool vs EPS insulation: which is best for living?", answer: "High-density PUF (Polyurethane Foam) leads thermal resistance per mm for thin walls; Rockwool (mineral wool) excels at soundproofing offices & fire resistance; EPS should be restricted to budget temperate zones." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "How effective is adding a 75mm PUF wall + sloped Fly-Roof Canopy?", answer: `Combining 75mm PUF panels with an air-gapped elevated sloped Fly-Roof Canopy (+${canopy}) blocks direct solar radiation on the ceiling plate, trimming peak afternoon interior heat by 6–9°C (11–16°F).` },
    { cluster: "G. Thermal & Acoustic Comfort", question: "What glass type keeps summer glare out of a glass-front pod?", answer: "Specify Double-Glazed Toughened (Low-E / DGU) units rather than thin single-pane clear glass to slash HVAC cooling load, UV fade, and neighborhood noise." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "How do I prevent damp condensation inside metal modular rooms?", answer: "Ensure continuous insulated vapor barrier panels, sealed cold steel thermal bridges, perimeter EPDM window gaskets, and cross-ventilation or split heat-pump dehumidification." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "How loud is heavy rain on a prefabricated steel roof cabin?", answer: "Bare single-sheet roofs drum loudly in downpours, whereas a 50mm-75mm PUF core topped by an acoustic ceiling liner and sloped rain canopy dampens impact noise to quiet residential room levels." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "What interior acoustic rating can a double-glazed WFH office pod achieve?", answer: "With 50kg/m³ Rockwool wall infill, EPDM perimeter door seals, and laminated acoustic glass, modular office pods typically cut outside street noise by 32-38 dB for clear video calls." },

    // Cluster H — Crane, Narrow Lanes & Flat-Pack Delivery
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "What if my lot driveway is under 12 ft wide or blocked by trees?", answer: `Do not book a fully welded unit if trailers cannot swing through your gate. Order a Knock-Down Flat-Pack Kit (+${kdFee} assembly) so installers carry individual wall panels inside and bolt them weather-tight on site.` },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "How do overhead electrical wires affect crane installation?", answer: "Hydraulic crane booms require strict 3–5 meter (10–16 ft) safe clearance from live overhead power lines; if lines cross the drop zone, arrange utility sleeve/shutoff or switch to flat-pack assembly." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "Is a knock-down flat-pack cabin as waterproof as a welded cabin?", answer: "Quality bolted flat-pack frames use recessed EPDM compression channels, interlocking rain-drip gutter rails, and neutral-cure silicone/PU perimeter caulking tested under spray inspection before handover." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "What road width and gate clearance does a 20ft flatbed truck require?", answer: "Ready-built 20ft deliveries generally need a minimum 12-14ft clear drive width, 14ft (4.2m) overhead tree/cable clearance, and adequate swing clearance without parked cars blocking approach." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "How long does on-site knock-down flat-pack assembly take from start to handover?", answer: "A trained 3-person crew typically bolts a 20ft flat-pack insulated frame, doors, windows, and pre-loomed wiring weather-tight within 1-2 working days on a prepared pier foundation." },

    // Cluster I — Solar, Off-Grid & Utilities
    { cluster: "I. Solar & Utility Sizing", question: "What solar size powers a 160 sq ft prefab office with air conditioning?", answer: "A 2.5kW–3.0kW rooftop monocrystalline solar kit paired with a 5kWh–7.5kWh LiFePO4 battery inverter comfortably runs an inverter heat pump / AC, LED lighting, monitors, and Wi-Fi router." },
    { cluster: "I. Solar & Utility Sizing", question: "Can a prefabricated cabin include an attached bathroom & kitchen?", answer: "Yes. Prefab bathroom pods install seamlessly along one side wall with waterproof FRP/tile liners, insulated plumbing lines, exhaust fan, and stubbed greywater/septic drain outlets." },
    { cluster: "I. Solar & Utility Sizing", question: "How are plumbing greywater and blackwater drains connected for backyard ADUs?", answer: "Factories stub 3-inch greywater and 4-inch soil outlets through the insulated subfloor channel so a licensed plumber ties directly into your main house cleanout or an approved septic system." },
    { cluster: "I. Solar & Utility Sizing", question: "Can a prefabricated cabin run a mini-split heat pump and kitchenette simultaneously?", answer: "Yes, provided the factory wires a dedicated 30A–50A subpanel fed by appropriately gauged underground conduit from your main distribution box." },
    { cluster: "I. Solar & Utility Sizing", question: "What gutter or roof drainage setup prevents splash damage around prefab piers?", answer: "Specify perimeter box-section gutters and downspouts along the rear eaves of the sloped roof so rainwater directs cleanly into French drains or municipal storm lines away from foundation piers." },

    // Cluster J — Financing, Taxes & ROI
    {
      cluster: "J. Financing, Taxes & ROI",
      question: market.isIndia
        ? "What GST / tax applies to prefabricated modular cabins in India?"
        : `What ${market.taxLabel} or permit tax rules apply to ${keyword} in ${market.countryLabel}?`,
      answer: market.isIndia
        ? "Prefabricated buildings generally classify under HSN Chapter 9406 attracting standard 18% GST on invoice (eligible for input tax credit when billed to registered commercial businesses)."
        : `Buyers in ${market.countryLabel} should confirm upfront whether manufacturer quotes include ${market.taxLabel}, freight tax, and municipal ADU permit filing fees—commercial studios may also qualify for business equipment depreciation under local tax codes.`,
    },
    { cluster: "J. Financing, Taxes & ROI", question: "Can US/UK/AU buyers finance prefab pods via HELOC or home improvement loans?", answer: "Yes—while unattached non-permitted sheds rarely qualify for primary 30-year mortgages, homeowners routinely finance backyard office pods via HELOCs, unsecured home improvement loans, or maker installment plans." },
    { cluster: "J. Financing, Taxes & ROI", question: "What payback timeline do Airbnb glamping or backyard rental pods achieve?", answer: `In high-tourism or urban university markets, well-insulated turnkey studio pods costing ${c20TurnkeyHi}–${c40TurnkeyHi} installed commonly break even in 18–36 months of active occupancy once cleaning and utilities are modeled.` },
    { cluster: "J. Financing, Taxes & ROI", question: "Does adding a detached prefab office pod increase residential property taxes?", answer: "Small permit-exempt portable pods on dry piers typically do not trigger property tax reassessment, whereas permanently plumbed ADUs on poured foundations generally add assessed value under local tax rules." },
    { cluster: "J. Financing, Taxes & ROI", question: "What property or homeowner insurance coverage applies to a modular backyard room?", answer: "Notify your homeowner insurer to schedule detached outbuildings or high-value office electronics under Coverage B (Other Structures) or commercial business property endorsements if running client visits." },
  ];

  const expandedFaqs: SeoFaqItem[] = [
    // Cluster A extras (5)
    { cluster: "A. General Basics", question: `What steel frame gauge is recommended for ${keyword}?`, answer: "Choose at least 2.0mm (14-gauge) to 2.5mm cold-formed RHS steel posts with welded base plates. Thin garden-shed sheet frames warp quickly." },
    { cluster: "A. General Basics", question: "Can two 20ft prefab modules join side-by-side into one wide room?", answer: "Yes. Factories leave the mating side open with bolted flange plates and EPDM rain gaskets to form a 16ft wide space." },
    { cluster: "A. General Basics", question: "What standard ceiling height do modern insulated prefab cabins offer?", answer: "High-cube living pods provide 8.5ft to 9.5ft exterior height with 7.8ft to 8.4ft finished interior clear headroom." },
    { cluster: "A. General Basics", question: "Do prefab rooms include pre-finished interior walls and flooring?", answer: "Turnkey units ship complete with finished composite/gypsum interior panels, marine subfloors, LVP vinyl planking, and LED lighting." },
    { cluster: "A. General Basics", question: "How quiet is a steel modular cabin compared with stick-built rooms?", answer: "50mm to 75mm insulated walls paired with double-glazed windows cut outside street noise by 32 to 38 decibels." },

    // Cluster B extras (5)
    { cluster: "B. Selecting Verified Makers", question: "Should I tour the fabricator shop or demand build photos before paying a deposit?", answer: "Yes. Inspect active weld bays, steel gauge specs, insulation density samples, and finished roof seams before wiring a deposit." },
    { cluster: "B. Selecting Verified Makers", question: "What milestone payment split protects buyers when ordering custom cabins?", answer: "Use staged payments: 30% on drawing sign-off, 40% after bare frame inspection, 20% pre-dispatch, and 10% after handover testing." },
    { cluster: "B. Selecting Verified Makers", question: "How do I spot middleman brokers posing as prefab manufacturers?", answer: "Ask for a live video walkthrough from the shop floor showing state/business registration, CNC cutting/welding bays, and serial plates." },
    { cluster: "B. Selecting Verified Makers", question: "Do factory warranties cover roof sealants and window gaskets?", answer: "Reputable makers issue 5-year structural weld and roof seam leak warranties. Confirm glazing and HVAC mini-split warranties separately." },
    { cluster: "B. Selecting Verified Makers", question: "Can makers customize door, window, and AC locations before fabrication?", answer: "Yes. Export your exact 3D placement plan from MyPrefabRoom so fabricators cut steel openings accurately before cladding." },

    // Cluster C extras (5)
    { cluster: "C. Costs & Hidden Fees", question: "Why do online prefab price quotes vary so wildly?", answer: `Low quotes often advertise bare unfinished shell pricing only—omitting PUF/Rockwool insulation, Low-E glass, flatbed transport, crane rigging, foundation piers, and ${market.taxLabel}.` },
    { cluster: "C. Costs & Hidden Fees", question: "How much does adding an attached modular bathroom pod cost?", answer: `A waterproof factory-fitted bath pod with toilet, vanity, water heater, and exhaust fan typically adds ${bathLo} to ${bathHi} (${market.currency}) depending on plumbing fixtures.` },
    { cluster: "C. Costs & Hidden Fees", question: "Does choosing double-glazed toughened glass raise total cost significantly?", answer: "Upgrading single clear glass to insulated double-glazed tempered Low-E glass adds 8-12% upfront while slashing afternoon HVAC power draw." },
    { cluster: "C. Costs & Hidden Fees", question: "Are crane mobilization fees charged hourly or per shift?", answer: "Boom cranes normally bill per 4-hour or 8-hour shift plus mobilization transit distance from the nearest crane depot." },
    { cluster: "C. Costs & Hidden Fees", question: "How much should I budget for basic site piers before cabin delivery?", answer: `Six precast concrete pier pads on compact ground usually cost ${plinthLo} to ${plinthHi} (${market.currency}) installed, whereas deep frost-depth or helical piles cost higher in cold zones.` },

    // Cluster D extras (5)
    { cluster: "D. Structural Loads & Foundations", question: "How should weight be distributed when setting a cabin on an existing slab?", answer: "Use continuous steel I-beam load spreaders aligned across structural bearing walls or column grids rather than concentrating corners on weak thin pavement." },
    { cluster: "D. Structural Loads & Foundations", question: "How high above grade or slab should backyard modular units sit for drainage?", answer: "Elevate the chassis 150mm to 200mm (6–8 in) on masonry piers or galvanized risers so rainwater drains freely and bottom steel stays dry." },
    { cluster: "D. Structural Loads & Foundations", question: "Can prefab garden rooms sit directly on grass or bare soil?", answer: "No. Soil moisture rusts bottom steel channels quickly. Always elevate cabins onto concrete piers, timber bearers, or compacted gravel pads." },
    { cluster: "D. Structural Loads & Foundations", question: "What wind anchoring applies to coastal or high-wind prefab units?", answer: "Bolt base plates using galvanized chemical anchors or helical tie-down straps rated for regional wind uplift speeds." },
    { cluster: "D. Structural Loads & Foundations", question: "Do I need drainage grading before setting a backyard pod?", answer: "Yes. Compact 100mm+ crushed stone drainage sub-base beneath piers to prevent storm runoff from undermining footings." },

    // Cluster E extras (5)
    { cluster: "E. Permits & Zoning Codes", question: "What Australian exemption rules apply to backyard studio pods?", answer: "Several Australian states allow non-habitable detached sheds under 10-20 m² under exempt rules, whereas plumbed granny flats require approval." },
    { cluster: "E. Permits & Zoning Codes", question: market.isIndia ? "Do housing societies in Indian apartments allow rooftop portable cabins?" : "Do HOAs or neighborhood covenants restrict backyard prefab pods?", answer: market.isIndia ? "Always secure written Managing Committee NOC plus a structural engineer stability certificate before hoisting any terrace module." : "Review HOA CC&Rs for siding color, max roofline height, and lot setback mandates before ordering—many HOAs approve pre-matched fiber-cement cladding quickly." },
    { cluster: "E. Permits & Zoning Codes", question: "Can a backyard office pod qualify as a legal bedroom ADU?", answer: "Overnight sleeping ADUs require minimum egress windows, hardwired smoke/CO detectors, thermal R-value compliance, and municipal inspection." },
    { cluster: "E. Permits & Zoning Codes", question: "Does solar installation on a prefab pod need separate net-metering approval?", answer: "Grid-tied rooftop solar kits require local utility interconnection sign-off, whereas off-grid battery setups typically need no utility export agreement." },
    { cluster: "E. Permits & Zoning Codes", question: "Are factory structural drawings required for municipal building applications?", answer: "Yes. Ask your fabricator for stamped structural framing elevations, snow/wind load calculations, and electrical single-line diagrams." },

    // Cluster F extras (5)
    { cluster: "F. New vs 2nd-Hand Units", question: "How old is too old when buying a used shipping container cabin?", answer: "Avoid marine hulls older than 12-15 years with pitted bottom cross-members or delaminated floor plywood." },
    { cluster: "F. New vs 2nd-Hand Units", question: "Can I add 75mm PUF + cool canopy onto a refurbished cabin?", answer: "Yes. Adding exterior thermal roof shading over a refurbished insulated cabin delivers strong heat comfort at roughly 30% lower cost." },
    { cluster: "F. New vs 2nd-Hand Units", question: "What resale value does a well-maintained 20ft prefab cabin hold?", answer: "Clean insulated units commonly retain 50-65% resale value after 3-5 years because buyers can crane-lift and relocate them." },
    { cluster: "F. New vs 2nd-Hand Units", question: "Why do shipping containers need fresh primer before interior cladding?", answer: "Grinding off surface rust and sealing welds with zinc-rich epoxy stops hidden moisture corrosion behind wall panels." },
    { cluster: "F. New vs 2nd-Hand Units", question: "Is buying used WWT safe for a quiet air-conditioned home office?", answer: "Only after stripping bare steel, adding closed-cell thermal lining, replacing door gaskets, and rewiring with fresh breaker protection." },

    // Cluster G extras (5)
    { cluster: "G. Thermal & Acoustic Comfort", question: "What density PUF foam performs best inside modular cabin walls?", answer: "Specify closed-cell PUF at 40 +/- 2 kg/m³ density with galvanized pre-painted steel skins for durable R-value stability." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "Which window tint reduces west-facing afternoon heat most effectively?", answer: "Low-E solar-control double glazing blocks harsh infrared glare while keeping clear daytime views outward." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "Should I install a mini-split heat pump or window AC in a 20ft pod?", answer: "Ductless inverter mini-split heat pumps run far quieter on video calls, heat in winter, and avoid cutting large leaky wall holes." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "Does a high-reflectance cool roof coating help on prefabricated rooms?", answer: "High-SRI reflective paint helps mildly, while an air-gapped shaded over-roof canopy + R-30 insulation yields bigger comfort gains." },
    { cluster: "G. Thermal & Acoustic Comfort", question: "How do I ventilate an insulated prefab room in winter without condensation?", answer: "Pair trickle window vents or an energy recovery ventilator (ERV) with continuous vapor-sealed interior wall cladding." },

    // Cluster H extras (5)
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "What crane capacity lifts a 20ft cabin over a single-story house?", answer: "Long-reach lifts over roof ridges usually require a 35-ton to 65-ton telescopic boom crane depending on street setback distance." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "What are spreader bars and why must cranes use them?", answer: "Steel spreader frames distribute sling tension vertically on ISO corner castings so diagonal straps don't crush roof eaves." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "Can flat-pack cabin wall panels fit through tight narrow walkways?", answer: "Custom flat-pack wall cassettes sized around 4ft x 8ft carry easily through standard backyard side-gates and narrow stair landings." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "Who pays if rain or soft lawn gets the delivery truck stuck?", answer: "Confirm firm paved access or composite ground mats beforehand; site bog-down crane standby charges are typically billed to the buyer." },
    { cluster: "H. Crane & Narrow-Lane Delivery", question: "How many technicians arrive for a knock-down flat-pack installation?", answer: "Installers normally dispatch a 3-to-4 person crew with structural fasteners, EPDM flashing tape, and alignment jigs." },

    // Cluster I extras (5)
    { cluster: "I. Solar & Utility Sizing", question: "What feeder cable gauge feeds a prefabricated office with heat pump and lighting?", answer: "Have a licensed electrician pull an underground rated copper feeder sized for 30A–50A at 240V/230V from your main panel." },
    { cluster: "I. Solar & Utility Sizing", question: "Why is GFCI / RCCB ground-fault protection mandatory in steel cabins?", answer: "Steel walls conduct fault currents; fast ground-fault circuit protection trips instantaneously on leakage to protect occupants." },
    { cluster: "I. Solar & Utility Sizing", question: "Can solar panels mount directly on a sloped modular roof?", answer: "Yes. Heavy-gauge structural roof purlins provide an ideal racking subframe for clamping monocrystalline PV panels safely." },
    { cluster: "I. Solar & Utility Sizing", question: "How do plumbing lines resist winter freezing in cold-climate backyard pods?", answer: "Route insulated PEX lines through heated interior wall chases and add heat-tape + frost-proof buried cleanouts below local frost depth." },
    { cluster: "I. Solar & Utility Sizing", question: "How do off-grid cabins handle waste without city sewer tie-ins?", answer: "Connect the 4-inch soil outlet to a permitted compact aerobic septic system, holding tank, or waterless composting toilet." },

    // Cluster J extras (5)
    { cluster: "J. Financing, Taxes & ROI", question: "How quickly can a prefabricated cafe or retail studio pod break even?", answer: "Well-located coffee kiosks or takeaway pods frequently recover capital in 8 to 18 months versus long commercial storefront leases." },
    { cluster: "J. Financing, Taxes & ROI", question: "Can businesses claim depreciation on movable modular pods?", answer: "Yes. Consult your CPA on Section 179, capital allowances, or equipment depreciation schedules applicable to removable structures." },
    { cluster: "J. Financing, Taxes & ROI", question: "Does leasing land make modular pods smarter than site-built construction?", answer: "Yes. When a 3-to-5 year commercial ground lease ends, you disconnect utilities, crane-lift the unit, and relocate your capital asset." },
    { cluster: "J. Financing, Taxes & ROI", question: "Are online modular quotes inclusive of tax and delivery by default?", answer: `Many builders quote base ex-factory pricing first—always request an itemized all-in sheet covering ${market.taxLabel}, freight, crane set, and site piers.` },
    { cluster: "J. Financing, Taxes & ROI", question: "How can I lock a guaranteed turnkey price before booking?", answer: "Save your 3D layout on MyPrefabRoom, request itemized written quotes from regional yards, and complete a gate-width photo check first." },
  ];

  return [...profileFaqs, ...baseFaqs, ...expandedFaqs];
}

type ProfileContextBundle = ReturnType<typeof buildProfileSpecificContextBlock> & {
  profile: KeywordProfile;
};

export function renderSectionBodyDeterministically(
  spec: BlueprintSectionSpec,
  keyword: string,
  geo: SeoGeoTarget,
  catalog: GroundedCatalogSummary,
  profileCtx?: ProfileContextBundle
): string {
  const market = getGeoMarketProfile(geo);
  const f = (inr: number, compact = false) => formatLocalizedCatalogInr(inr, geo, { compact });
  const shell20 = f(catalog.cabin20CostInr);
  const shell40 = f(catalog.cabin40CostInr);
  const puf50 = f(catalog.puf50CostInr);
  const canopy = f(catalog.canopy75CostInr);
  const craneG = f(catalog.craneGroundInr);
  const craneT = f(catalog.craneTerraceInr);
  const kdFee = f(catalog.knockDownAssemblyInr);
  const bathLo = f(75000);
  const bathHi = f(140000);
  const turnkey40Hi = f(Math.round(catalog.cabin40CostInr * 2.15));
  const zeroCost = formatGeoAmount(0, geo);
  const distRate = formatPerDistanceRate(catalog.transportPerKm20ftInr, geo);
  const radiusLabel = market.distanceUnit === "mi" ? "35–90 miles" : "50–150 km";
  const singleTurnkeyEst = f(Math.round(catalog.cabin20CostInr * 1.9));
  const taxColumnNote = market.isIndia
    ? `${catalog.gstPct}% GST (HSN 9406)`
    : `${market.taxLabel} + municipal permit fee`;

  switch (spec.category) {
    case "INTRO":
      return `${
        profileCtx ? `${profileCtx.tldrSpecificLead}${profileCtx.secondaryKeywordsMarkdown}\n\n` : ""
      }Choosing the right solution for **${keyword}** across ${market.countryLabel} has evolved rapidly over the last three years. Instead of committing 4–8 months to noisy site-built masonry, weather delays, and spiraling contractor quotes, homeowners, remote professionals, and boutique entrepreneurs increasingly turn to factory-engineered modular rooms. Modern prefabricated steel and PUF-insulated units arrive ready for crane placement in days—or assemble cleanly via knock-down panels on tight city lots.\n\nYet searching online exposes a major consumer blind spot: most generic supplier ads quote an artificial "starting shell price" while hiding **crane hire, flat-pack assembly, municipal permit checks, slab load beams, thermal insulation, and ${market.taxLabel}**. Making an informed decision requires understanding both sides of the equation: **which structural specification fits your site** AND **which verified manufacturer delivers transparently to your exact GPS coordinates**.\n\nBefore selecting any vendor or paying a deposit, every buyer should evaluate six essential pillars:\n\n1. **Verified Structural Steel Framing & Cladding:** Confirm hollow-section steel gauge (minimum 2.0mm RHS posts), continuous epoxy anti-rust primer, and sealed polyurethane roof seams rather than flimsy thin backyard sheds.\n2. **True Climate Insulation Envelope:** Bare metal sheets turn unbearable in sun and drip condensation in cold climates; 50mm–75mm high-density PUF + double-glazed toughened glass transforms a metal box into a quiet year-round room.\n3. **Delivery Geometry & Crane Clearances:** A 20ft module requires a flatbed truck turning radius and crane boom overhead freedom; narrow lanes under 12ft or overhanging overhead electrical lines require flat-pack knock-down fabrication.\n4. **Structural Roof vs Ground Support:** Setting 1.8 tons on an existing concrete roof deck without structural I-beam load spreaders across bearing columns risks cracking slabs or waterproofing.\n5. **Regional Zoning & Permit Adherence (${market.permitBody}):** Knowing permit-exempt footprint limits versus full secondary dwelling approvals avoids costly municipal removal orders.\n6. **Post-Handover Warranty & Repair Terms:** Distinguish between 5–7 year brand-new structural leak warranties versus 1–3 year refurbished coverage.\n\nExplore real-time sizes, finishes, thermal comfort ratings, and live localized pricing inside the [MyPrefabRoom Interactive 3D Configurator](/).`;

    case "QUICK_TABLE": {
      const hasLiveVendors = catalog.vendors.length > 0;
      const rows = hasLiveVendors
        ? catalog.vendors.map((v, i) => {
            const modes = [
              "Ready-Built Crane",
              v.knockDownSupported ? "Knock-Down Kit" : null,
              "Self-Pickup",
            ]
              .filter(Boolean)
              .join(", ");
            const promoTag = v.isSponsored ? " (Sponsored Partner)" : "";
            return `| **${i + 1}. ${v.companyName}**${promoTag} | ${v.city} | ${v.bestSuitedFor} | ${modes} | ${f(v.cabin20PriceInr)} | ${v.warrantyYears} yrs (${v.leadDays}d lead) |`;
          })
        : [
            `| **Tier A: Turnkey Insulated Studio & ADU Builders** | ${market.countryLabel} Metro Hubs | Insulated WFH pods, ADUs & garden studios | Ready-Built Crane + Flat-Pack | From ${shell20} (${market.currency}) | Verify 5–7 yr leak warranty |`,
            `| **Tier B: Knock-Down / Tight-Access Specialists** | Dense Urban Belts | <12ft streets, side yards & structural decks | On-Site Bolted Flat-Pack Kits | Base + ${kdFee} assembly | Verify structural load runners |`,
            `| **Tier C: Refurbished & Fleet Conversion Yards** | Port & Industrial Zones | Cafes, retail pods & cost-capped cabins | Crane or Self-Pickup | -${catalog.refurbDiscountPct}% to -${catalog.usedWwtDiscountPct}% off new | Inspect floor frame & seals |`,
            `| **Tier D: Off-Grid Solar & Bath Pod Integrators** | Regional Highway Corridors | Guest cabins, farm stays & rentals | Flatbed Trailer Delivery | Add ${bathLo}–${bathHi} utilities | Confirm breaker box & septic tie-in |`,
          ];
      return `The comparison matrix below reflects **${
        hasLiveVendors
          ? `audited regional rate cards and logistics benchmarks across ${catalog.vendors.length} manufacturer tiers for ${market.countryLabel}`
          : `verified modular manufacturing categories & ${market.currency} baseline catalog benchmarks`
      }** as of **${catalog.verifiedDate}**. Rather than ranking blindly on promotional ads, options are benchmarked by delivery geometry, entry 20ft pricing in ${market.currency}, dispatch speed, and structural leak protection.\n\n| Partner / Manufacturer Tier | Hub / Corridor | Best Suited For | Delivery Modes | Base 20ft (${market.currency}) | Warranty / Verification |\n| --- | --- | --- | --- | --- | --- |\n${rows.join("\n")}\n\n### Quick Category Leaders Summary\n\n- **Best for Tight Yards & Narrow Access (<12ft):** Choose **Knock-Down Kit** capable fabricators so insulated wall cassettes carry cleanly through garden side gates or narrow alleys without boom cranes.\n- **Best for Lowest Turnkey Budget (Used / Refurbished Stock):** Look for yards stocking inspected **Refurbished Stock** offering **${catalog.refurbDiscountPct}%–${catalog.usedWwtDiscountPct}% capital savings** versus custom fabrication.\n- **Best for Long-Term Daily Living & Extended Protection:** Prioritize partners offering **5–7 year leak & structural steel warranties** paired with 75mm PUF + sloped canopy packages.\n\nVerify live partner pricing near your property's GPS pin inside the [Live Multi-Maker Quote Engine](/).`;
    }

    case "METHODOLOGY":
      return `Generic directory articles routinely invent arbitrary "Top 10" badges without inspecting whether listed workshops build insulated living spaces or merely tack-weld basic tin guard booths. To protect buyers under strict **E-E-A-T and YMYL transparency standards**, MyPrefabRoom audits partner manufacturers across ten verifiable criteria (${market.countryLabel}).\n\n| Evaluation Dimension | What Our Audit Verifies | Why It Protects Buyers |\n| --- | --- | --- |
| **1. Business & License Registry** | Active ${market.isIndia ? "GSTIN" : "contractor/business license"} & physical fabrication yard city | Eliminates unverified middleman brokers inflating quotes 20–35% |\n| **2. Structural Chassis Specs** | Minimum RHS hollow steel section sizes, weld continuity & corner castings | Ensures unit survives road vibration and crane lifting cleanly |\n| **3. Thermal Envelope Options** | Availability of 50mm / 75mm PUF & reflective Low-E DGU upgrades | Prevents unusable indoor greenhouse heat in summer & damp winters |\n| **4. Itemized Rate Transparency** | Published freight (${distRate}), ground/high-reach crane & flat-pack rates | Stops surprise 30% dispatch surcharges on delivery morning |\n| **5. Delivery Mode Versatility** | Ready-Built crane lift, Knock-Down flat-pack assembly, & Ex-Yard Self-Pickup | Solves narrow-road residential delivery bottlenecks |\n| **6. Second-Hand Disclosure** | Strict separation between Brand New, Factory Refurbished & As-Is WWT stock | Prevents shady repainting of rusted old boxes as "new" |\n| **7. Utility Integration** | Pre-routed GFCI/RCCB breaker panels, mini-split sleeves & bath pods | Avoids unsafe exposed site wiring or leak-prone plumbing joints |\n| **8. Warranty Commitments** | Written leak-proof roof seam & structural weld warranty duration | Guarantees post-storm weatherproofing service support |\n| **9. Factory Dispatch Speed** | Realistic production lead days (10–21 days standard) | Aligns crane & civil site prep accurately |\n| **10. Sponsorship Separation** | Clear separation of paid bid visibility vs objective spec scoring | Keeps technical comparisons unbiased for buyers |\n\n### Mandatory Commercial & Sponsorship Disclosure\n\nManufacturers operating active ad bids inside MyPrefabRoom are clearly marked with a **Sponsored** badge in comparison tables and vendor drawers. Paid promotional bids affect showcase card ordering where noted, **never structural safety warnings, permit disclaimers, or verified pricing calculations**.`;

    case "VENDOR_PROFILES":
      if (catalog.vendors.length === 0) {
        return `When shortlisting individual prefabricated room workshops across ${market.countryLabel}, compare every candidate using an identical standardized profile template so quotes stay apples-to-apples (fabricators apply via [Maker Registration](/auth/signin?tab=vendor)):\n\n### 1. Custom Insulated Living & Backyard Office Workshops\n- **Core Capabilities:** Welded >=2.0mm RHS frames, 50mm–75mm PUF wall insulation, DGU toughened glass sliders, concealed GFCI/RCCB electrical wiring.\n- **Pricing Benchmark (${market.currency}):** Base insulated 20ft shells start from **${shell20}**; full turnkey plumbed setups typically run up to **${turnkey40Hi}**.\n- **Pre-Booking Verification:** Demand physical workshop GPS address, insulation R-value/density proof, and written 5-year roof seam leak coverage.\n\n### 2. Flat-Pack & Tight-Access Modular Specialists\n- **Core Capabilities:** Factory-jibbed bolt-together structural mullions, EPDM compression seals, manual-carry panel sizing for tight backyard side gates.\n- **Assembly Cost Impact:** Site assembly averages ~${kdFee} while avoiding ${craneT}+ high-reach boom crane mobilization.\n- **Pre-Booking Verification:** Require flood-hose leak test before final 10% milestone payout and confirm structural pier or steel I-beam support.\n\n### 3. Second-Hand & Factory-Refurbished Fleet Yards\n- **Core Capabilities:** Re-sealed marine or modular steel shells with replaced interior wall cladding and serviced HVAC/electrical fixtures.\n- **Savings Potential:** Typically **${catalog.refurbDiscountPct}% off** (Factory Refurbished) up to **${catalog.usedWwtDiscountPct}% off** (As-Is WWT).\n- **Pre-Booking Verification:** Inspect subfloor cross-channels for pitting rust and verify ownership invoice prior to pickup.`;
      }
      return catalog.vendors
        .map((v, idx) => {
          return `### ${idx + 1}. ${v.companyName} — ${v.city} Hub\n\n- **Verified Service Profile:** Operates from the **${v.city}** manufacturing hub with an audited baseline lead time of **${v.leadDays} days** and **${v.warrantyYears}-year structural & seam warranty**.\n- **Published Catalog Base Rates (${catalog.verifiedDate} • ${market.currency}):** Standard 20ft (160 sq ft) module rate begins at **${f(v.cabin20PriceInr)}** ex-works; extended 40ft (320 sq ft) footprint begins at **${f(v.cabin40PriceInr)}** before ${market.taxLabel}.\n- **Supported Delivery Architecture:** Ready-Built trailer crane placement${v.knockDownSupported ? ", **On-Site Knock-Down Flat-Pack Assembly** (ideal for tight yards & <12ft streets)" : ""}, plus **Ex-Factory Self-Pickup** (${zeroCost} freight).\n- **Second-Hand & Budget Inventory:** ${v.sellsRefurbished ? `Stocks inspected **Factory-Refurbished** units (${v.refurbStockCount} ready stock noted) at roughly ${catalog.refurbDiscountPct}% lower capital cost.` : "Focuses strictly on new custom-fabricated builds to client layout."}\n- **Best Suited Buyer Profile:** ${v.bestSuitedFor}.\n- **Pre-Booking Questions to Confirm:** Confirm written steel wall gauge, PUF insulation density, exact haulage rate (${distRate}) from ${v.city}, and written roof leak warranty inclusions prior to advance payment.\n`;
        })
        .join("\n");

    case "NEED_ROUTER":
      return `No single factory or structural package wins for every plot. Match your exact homeowner constraint to the recommended configuration below before requesting itemized quotes:\n\n| Buyer Priority / Site Need | Recommended Module Spec | Delivery Mode | Critical Spec Not to Skip |\n| --- | --- | --- | --- |\n| **Quiet Backyard WFH Studio** | 20ft (160 sq ft) + Acoustic DGU Glass + Mini-Split | Ready-Built Crane Lift | Min 50mm PUF + thermal solar shading |\n| **Elevated Deck / Extra Guest Suite** | 20ft Lightweight + Load-Spread I-Beams | Knock-Down Flat-Pack | **75mm PUF + Sloped Fly-Roof Canopy** (-6 to 9°C drop) |\n| **Narrow Lot / Gate (<12ft Lane)** | Any 20ft / Joined Multi-Module Kit | Knock-Down Bolted Panels | Check side-gate / stair diagonal width >= 4 ft |\n| **Budget Startup Cafe / Retail Pod** | 20ft Refurbished (-${catalog.refurbDiscountPct}%) + Glass Front | Self-Pickup or Crane | 30A–50A commercial wiring & greywater/grease trap |\n| **Off-Grid Retreat / Rental Pod** | 40ft or 20ft + Bath Pod + 3kW Solar | Ready-Built Flatbed | Approved septic / bio-tank + insulated water storage |\n\nYou can click through each layout interactively inside our [3D Modular Studio](/).`;

    case "COST":
      return `${
        profileCtx ? `${profileCtx.budgetRealityMarkdown}\n\n` : ""
      }Accurate budgeting for **${keyword}** across ${market.countryLabel} requires inspecting every layer between base factory pricing and final keys-in-hand installation (${shell20} base 20ft / ${shell40} base 40ft in **${market.currency}**), factoring regional electrical codes, snow/wind engineering stamps, crane rigging, and site concrete footings:\n\n| Budget Component | ${market.countryLabel} (${market.currency}) Benchmark | Scope & Specifications | Buyer Notes |\n| --- | --- | --- | --- |\n| **20ft Insulated Chassis (160 sq ft)** | ${shell20} base + ${puf50} PUF-50 | Code-certified steel frame, insulated walls, floor & dual-glazed openings | Ask whether HVAC mini-split is included |\n| **40ft Studio / 1-Bed Module (320 sq ft)** | ${shell40} base to ${turnkey40Hi} turnkey | Dual-zone framing, attached bath rough-in & kitchenette ready | Compare ship-shell vs full interior finish |\n| **Heat-Shield 75mm + Sloped Canopy** | +${canopy} upgrade | Elevated solar-shade roof shield + thicker closed-cell envelope | Cuts peak afternoon indoor heat load by 6–9°C |\n| **Transport & Rigging Crane** | ${distRate} + ${craneG} (Ground) / ${craneT} (High-Reach) | Flatbed freight + hydraulic crane lift (or ${kdFee} flat-pack kit crew) | Verify overhead wires & gate turning radius first |\n| **Taxes & Compliance Permits** | ${taxColumnNote} | Invoice tax + municipal permit drawings & inspection stamp | Confirm tax-inclusive total before signing |\n\n### 9-Point Hidden Costs Audit Before Paying Deposit\n\n| Item | Confirm in Written Quote |\n| --- | --- |\n| **1. Civil Concrete Piers / Pads** | Are precast footings, helical piles, or load-spread steel I-beam skids included? |\n| **2. Crane Overtime Hours** | Who pays standby hourly fees if street traffic or utility shutoffs delay lifting? |\n| **3. Pilot Vehicle / Wide-Load Transit** | Are highway escort permits included across state or regional borders? |\n| **4. Electrical Mains Trenching** | Does quote cover underground armored feeder from main panel + ground rod? |\n| **5. Plumbing Stub-Outs** | Are greywater/septic pipes extended cleanly below the floor skirt for tie-in? |\n| **6. ${market.taxLabel} Inclusion** | Are quote table figures pre-tax factory rates or final tax-paid landed totals? |\n| **7. Waterproof Sealant Warranty** | Written 3–7 year guarantee covering roof perimeter joints & window flashing? |\n| **8. Tight-Access Knock-Down Labor** | Travel & crew lodging during 1–2 day on-site bolted assembly? |\n| **9. Return Freight Clause** | Pre-dispatch photo gate checklist signed so flatbed/crane isn't turned away? |`;

    case "PRODUCTS": {
      const zoneLabel = (zone: string) => {
        const map: Record<string, string> = {
          ROOF_TOP: "rooftop",
          FLOOR_INTERIOR: "interior floor",
          WALL_EXTERIOR: "exterior wall",
          WALL_INTERIOR: "interior wall",
          STAIRS_EXTERNAL: "external staircase",
          PERIMETER_EDGE: "perimeter edge",
        };
        return map[zone] || String(zone || "interior").replace(/_/g, " ").toLowerCase();
      };
      return `Understanding each physical module and utility upgrade lets you balance upfront ${market.currency} budget against daily comfort inside your prefabricated structure. Live catalog equipment currently integrated in the [MyPrefabRoom 3D Designer](/) includes:\n\n${catalog.elementsList
        .slice(0, 10)
        .map(
          (e) =>
            `### ${e.name}\n- **Mount Location & Role:** Engineered for ${zoneLabel(e.mountZone)} placement.\n- **Localized Reference Cost (${market.currency}):** Approx. **${f(e.baseCostInr)}** regional hardware/installation tier.\n- **Buyer Limitation & Alternative:** Always verify structural load clearance on roof-mounted equipment (solar arrays, auxiliary roof hardware) and confirm breaker sizing inside the main subpanel before adding HVAC loads.\n`
        )
        .join("\n")}`;
    }

    case "PLANNING":
      return `${
        profileCtx ? `${profileCtx.engineeringChapterMarkdown}\n\n` : ""
      }Unlike rigid single-layout sheds, modern modular planning prioritizes human proportions, ergonomic daylighting, and clear structural sightlines. Inside a standard 2.44m (8ft) wide cabin, placing furniture thoughtfully decides whether the space feels spacious or claustrophobic.\n\n### Core Spatial & 3D Preview Guidelines\n\n- **Daylight Cross-Ventilation:** Anchor large sliding glass patio doors on the shaded north or garden-facing elevation while offsetting dual panoramic casement windows on adjacent walls for passive cross-breeze without afternoon solar glare.\n- **360° Interior Walkthrough Validation:** Never approve a layout strictly from an exterior isometric render. Switch into **Look Inside (First-Person 360° Mode)** inside the [3D Configurator](/) to inspect desk depth, wardrobe swing clearance, ceiling LED light spread, and split-AC airflow height before fabrication.\n- **Important Digital Preview Caveat (YMYL):** Architectural 3D visualizations demonstrate layout proportions, solar glare angles, and hardware placement—they are **design tools, not stamped permit blueprints**. Final structural member dimensions and electrical wiring schematics must always be issued on your chosen manufacturer's signed shop drawings.`;

    case "SPECIALISTS":
      return `Knowing which licensed specialist handles each stage prevents dangerous compliance mistakes—especially on elevated decks, plumbed ADUs, and off-grid builds.\n\n| Professional Role | Primary Responsibility | When Mandatory |\n| --- | --- | --- |\n| **Modular Factory Fabricator** | Chassis fabrication, PUF cladding, glazed openings, pre-wiring, leak test | Every build — produces structural module |\n| **Structural / Civil Engineer** | Evaluates slab bearing limits, helical piles, beam skids & wind/snow stamps | Mandatory for structural decks, 2-story stacked pods & high-wind/seismic zones |\n| **Licensed Electrician** | Armored mains trenching, ground rods, GFCI/RCCB protection & Part P / NEC sign-off | Mandatory for ALL powered offices, HVAC installations & commercial pods |\n| **Municipal / Planning Consultant** | Verifies setbacks, ${market.permitBody} & utility sewer hookup filings | Whenever unit exceeds permit-exempt area or includes kitchen/bath plumbing |\n| **Certified Crane Rigger** | Sweeps street width, assesses overhead wires & lifts with spreader bars | Mandatory for crane-set Ready-Built placements over fences or structures |`;

    case "COMPARISONS":
      return `Comparing structural options side-by-side prevents overpaying for features you do not need—or cheaping out on components that fail in year two.\n\n| Feature Comparison | Option A | Option B | Clear Buyer Winner |\n| --- | --- | --- | --- |\n| **Build Condition** | **Brand New Custom** (100% base price, 5–7 yr warranty) | **Factory Refurbished (-${catalog.refurbDiscountPct}%)** vs **Used WWT (-${catalog.usedWwtDiscountPct}%)** | New for permanent home offices/living; Refurbished for budget studios; Used WWT for short site offices |\n| **Roof Insulation** | **50mm PUF Standard** (+${puf50}) | **75mm PUF + Sloped Fly-Roof Canopy** (+${canopy}) | 75mm Canopy wins hands down in exposed sun & heavy rain/snow climates |\n| **Delivery Method** | **Ready-Built Trailer + Crane** (Fast 2–4 hr placement) | **Flat-Pack Knock-Down** (+${kdFee} assembly) | Ready-Built if access >=14ft clear; Knock-Down mandatory for <12ft gates & tight yards |\n| **Prefab vs Stick/Masonry** | **Modular Prefab** (14–21 days, minimal site disruption, relocatable) | **Conventional Site Build** (4–6 months weather exposure, fixed) | Prefab wins on schedule certainty, factory quality control & relocatability |`;

    case "ELIGIBILITY":
      return `For **YMYL structural and financial safety**, not every site or roof qualifies automatically for prefabricated placement without remedial engineering.\n\n### Critical Eligibility & Disqualification Checks\n\n- **Bearing Pad & Deck Capacity:** Never place a 2-ton modular pod onto unengineered timber decks or unsupported roof spans without structural engineer sign-off and continuous I-beam load spreaders aligned over load-bearing columns.\n- **Active Drainage & Soil Frost Depth:** Remediate standing water or soft organic topsoil and seat concrete/helical piers below local frost depth or storm runoff planes before module delivery.\n- **Overhead Electrical Distribution Lines:** Cranes cannot swing heavy booms near uninsulated overhead distribution cables; constrained sites must relocate placement zone or switch to flat-pack manual carry kits.\n- **Flood & Coastal Exposure Zones:** Low-lying flood plains or salt-spray zones require elevated galvanized piers (300mm–600mm+) and marine zinc-rich epoxy chassis protection.`;

    case "PROBLEMS":
      return `Use this rapid problem-solver matrix to eliminate installation headaches before your build enters fabrication:\n\n| Site or Buyer Problem | Root Technical Cause | Recommended Engineering Solution |\n| --- | --- | --- |\n| **1. Narrow Access Gate or Alley (<12ft)** | 20ft trailer cannot swing through residential drive | Order **Knock-Down Flat-Pack** cassettes & bolt airtight on site |\n| **2. Extreme Noon Solar Heat (>38°C / 100°F)** | Single-skin steel absorbs radiant roof heat | Upgrade to **75mm PUF + Sloped Canopy** + Low-E DGU glass |\n| **3. Heavy Storm / Snow Roof Leaks** | Flat roof ponding over unsealed lap screws | Demand **welded roof perimeter channels + sloped fly canopy** |\n| **4. HOA / Property Manager Blocks Heavy Crane** | Driveway clearance or crane weight exceeds lot rules | Use **Knock-Down Flat-Pack** panels carried cleanly without heavy cranes |\n| **5. Urgent Business Launch (<15 Days)** | Conventional build misses seasonal retail/rental revenue | Pick in-stock Refurbished unit or verified fast-dispatch yard |\n| **6. Tight Initial Budget** | Custom 40ft builds exceed starter cash | Start with **20ft Refurbished (-${catalog.refurbDiscountPct}%)** or Self-Pickup |\n| **7. Road Traffic / Street Echo Inside Office** | Thin aluminum & single glass pass 50+ dB noise | Upgrade to **DGU Laminated Glass + Rockwool/PUF Wall Core** |\n| **8. Leased Land / Temporary Site** | Cannot risk permanent concrete investment on leased lot | Bolt steel modular cabin on dry piers -> **crane & relocate later** |`;

    case "SEGMENTS":
      return `Prefab modular demand spans diverse residential and commercial buyer segments across ${market.countryLabel}—yet layout ergonomics change dramatically depending on who occupies the room daily:\n\n- **Remote Professionals & Creators (Ages 25–55):** Prioritize acoustic isolation during video calls, anti-glare monitor wall orientation (facing away from west sun), recessed task lighting, and wired Cat6 ethernet conduit inside wall channels.\n- **Multigenerational Families & Seniors (Backyard ADUs):** Require wider 950mm+ clear door thresholds, subtle entry ramp options over plinth steps, anti-slip textured vinyl plank floors, accessible grab-bar wall reinforcement inside bathroom pods, and reliable winter thermal insulation.\n- **Compact Urban Homes & Tight Yards:** Benefit from lightweight construction, insulated quiet climate shells, privacy boundary screening, and flat-pack backyard gate carry.\n- **Boutique Retail, Clinics & Cafes:** Require high-visibility tempered showcase storefront glazing, heavy 30A–50A commercial load wiring, dedicated fresh/greywater plumbing cleanouts, and removable exterior signage fascias.`;

    case "FINANCING":
      return `Understanding financing mechanics, tax rules, and payback ROI transforms a modular structure from an emotional expense into a measurable property asset.\n\n### Financing, Tax & Payback Channels (${market.countryLabel})\n\n1. **${market.isIndia ? "Home Equity, Top-Up & Business Asset Loans" : "Home Equity (HELOC), Construction & Personal Renovation Loans"}:** Because standalone unplumbed pods below ADU thresholds are frequently classified as chattel or non-permanent outbuildings, primary 30-year purchase mortgages usually apply only once permanently anchored as a code-permitted ADU. Homeowners typically compare HELOCs, unsecured renovation loans, or manufacturer installment plans by checking **total APR, origination fees, and prepayment terms**.\n2. **${market.isIndia ? `GST Classification (HSN 9406 · ${catalog.gstPct}%) & Depreciation` : `Commercial Equipment Depreciation & ${market.taxLabel}`}:** Confirm whether quotes include **${market.taxLabel}**. Registered businesses deploying portable offices, clinics, or retail pods routinely consult a tax advisor regarding movable commercial asset depreciation schedules.\n3. **Solar Clean-Energy Incentives & Net Metering:** Paired solar arrays on modular ADUs may qualify separately under regional renewable energy incentives (${market.isIndia ? "MNRE net-metering guidelines" : "regional clean-energy tax credits and utility net-metering"})—always verify current eligibility with a qualified CPA or tax professional.\n4. **Short-Term Rental & Workspace ROI Math:** Turning a **${singleTurnkeyEst}** turnkey outfitted studio pod into a bookable retreat or private rental frequently targets **18–36 month capital payback** once utilities, insurance, and maintenance reserves are modeled conservatively.`;

    case "MAINTENANCE":
      return `Treat a modular steel room with light predictable maintenance and it routinely outlasts conventional timber garden sheds by decades.\n\n| Service Interval | Inspection & Maintenance Action | Estimated Annual Effort |\n| --- | --- | --- |\n| **Every 6 Months (Pre/Post Rain/Snow)** | Clear leaf debris along roof gutters & sloped canopy air-gap channels; flush HVAC condensate line | 20 minutes DIY |\n| **Every 12 Months** | Lubricate sliding glass tracks, door hinges & EPDM rubber weatherstrips; inspect pier drainage clearance | 45 minutes DIY |\n| **Every 3–4 Years** | Inspect external polyurethane window perimeter beads; re-seal hairline UV cracks on roof flashings | Minimal sealant cost |\n| **Every 5 Years** | Touch up exterior marine epoxy primer along bottom corner castings & salt-air exposed frame joints | Low-cost paint touch-up |\n| **Relocation / Resale** | Disconnect mains isolator plug cleanly; book boom crane lift on corner ISO pads | Retains strong resale value |`;

    case "GEO_HUBS": {
      const metroTipsByCountry: Record<string, { dense: string; hot: string; coldOrWet: string }> = {
        IN: {
          dense: "**Dense Metro Cores (Mumbai, Delhi NCR, Bengaluru, Pune, Chennai):** Narrow residential lanes, apartment parking limits, and Housing Society NOCs make **Knock-Down Flat-Pack kits** and acoustic DGU glass top priorities.",
          hot: "**High-Heat / Arid Zones (Rajasthan, Deccan, Gujarat):** Intense summer sun makes **75mm PUF + Sloped Fly-Roof Canopy** plus north-facing sliding glass critical for comfort.",
          coldOrWet: "**Coastal Monsoon Belts (Kerala, Goa, Mumbai, Kolkata):** Heavy humidity accelerates corrosion—specify marine epoxy zinc-rich primers and stainless fasteners.",
        },
        GB: {
          dense: "**Dense Urban Boroughs (London, Manchester, Birmingham, Bristol):** Limited side access and Class E 2.5m boundary eaves rules make **Knock-Down Flat-Pack kits** and Acoustic Part L insulation top priorities.",
          hot: "**Southern Warm Exposure Zones (Surrey, Kent, South Coast):** Low-E solar glazing and cross-ventilation prevent summer conservatory overheating.",
          coldOrWet: "**Wet & Coastal UK Zones (Scotland, Wales, North West):** High annual rainfall favors pitched EPDM/metal roof membranes, heated air-gap vapor control, and corrosion-protected chassis coatings.",
        },
        AU: {
          dense: "**Dense Inner Suburbs (Sydney, Melbourne, Brisbane):** Tight laneway access and council CDC boundary setbacks make flat-pack insulated wall cassettes and acoustic double glazing essential.",
          hot: "**Hot Arid & Subtropical Belts (Perth, Adelaide, Outback QLD/WA):** High summer solar gain demands **75mm PUF + ventilated over-roof cool canopy** and BAL bushfire ember mesh.",
          coldOrWet: "**Alpine & Cyclonic Coastal Belts (Tasmania, N. QLD, Coastal NSW):** Requires AS/NZS 1170 cyclonic tie-downs, marine-grade stainless hardware, and steep drainage pitch.",
        },
        US: {
          dense: "**Dense Metro Cores (New York, Los Angeles, Seattle, Boston, Chicago):** Tight driveway geometry, HOA color rules, and municipal backyard setbacks make flat-pack knock-down kits and Title 24 / IECC R-values top priorities.",
          hot: "**Sunbelt & Desert Zones (Texas, Arizona, Florida, Southern CA):** Extreme summer solar loads demand **75mm PUF + ventilated shade canopy**, Low-E SHGC < 0.25 glass, and hurricane anchor tie-downs on Gulf coasts.",
          coldOrWet: "**Northern Freeze & Coastal Rain Zones (Colorado, Michigan, Pacific NW, Northeast):** Requires R-21+ continuous thermal break insulation, snow-rated pitched roofs (30–70+ psf), and 42–48 inch frost-depth concrete piers.",
        },
      };
      const metro = metroTipsByCountry[market.countryCode] || metroTipsByCountry.US;
      return `${
        profileCtx ? `${profileCtx.regionalChapterMarkdown}\n\n` : ""
      }Regional geography shapes both **transportation line-item pricing** and **climate engineering priorities** across ${market.countryLabel}:\n\n- ${metro.dense}\n- ${metro.hot}\n- ${metro.coldOrWet}\n- **Suburban Sprawls & Regional Hub Yards:** Ordering within **${radiusLabel}** of verified manufacturer hubs (${catalog.vendors.map((v) => v.city).join(", ") || "major regional fabrication corridors"}) minimizes per-${market.distanceUnit} flatbed haulage (${distRate}) while enabling pre-dispatch shop inspections.`;
    }

    case "CHECKLIST":
      return `Bring this 6-category checklist to every phone call or factory inspection before transferring a deposit:\n\n1. **Credentials:** Active ${market.isIndia ? "GSTIN" : "state contractor/business registration"}, shop street address, verified sample photos of *this workshop's* actual past work.\n2. **Layout & Proportion Planning:** Exact interior clear headroom, door clearance vs desk/bed sizes, pre-cut HVAC line sleeves, 3D model check.\n3. **Materials & Insulation:** Written steel RHS section gauge, insulation thickness & R-value spec, subfloor moisture protection spec.\n4. **Financial Breakdown (${market.currency}):** Written quote separating factory shell, insulation upgrade, ${market.taxLabel}, transport per ${market.distanceUnit}, and crane/flat-pack assembly.\n5. **Site Safety & Loads:** Confirmation of concrete frost piers, helical piles, or load-spread beams + dedicated GFCI/RCCB breaker safety.\n6. **Aftercare & Repairs:** Explicit warranty certificate covering weld/roof leaks & response timeline if a seal needs touch-up.\n\n### Red Flags That Mean Walk Away Immediately\n\n- Guaranteeing "no permit needed anywhere" without checking local lot setbacks or structural loads.\n- Refusing to disclose steel section gauge or insulation R-value spec in writing.\n- Quoting suspiciously cheap lump sums without inspecting gate road width or overhead power wires.\n- Demanding 80% upfront cash payment without milestone weld/factory inspection photos.\n- Passing off repainted rusted second-hand marine containers as brand-new insulated studios.`;

    case "SCENARIOS":
      return `Below are three **hypothetical transparent planning blueprints (${market.currency})** demonstrating how identical core hardware adapts across distinct buyer budgets in ${market.countryLabel} (not fabricated testimonials):\n\n- **Scenario A — Backyard WFH Studio (Wide Gate Lawn):** New 20ft insulated module (${shell20}) + 50mm PUF (${puf50}) + acoustic sliding glass + ground crane unload (${craneG}) within ${radiusLabel} yard radius = fast 1-morning crane install ready for work same evening.\n- **Scenario B — Tight-Access Courtyard / High-Heat Upgrade (<12ft Gate):** Because wide flatbed cranes cannot reach through narrow side gates or overhead wires, buyer picks **Knock-Down Flat-Pack Kit** (${kdFee} crew carry + assembly) paired with concrete pier footings and **PUF-75mm + Sloped Canopy** (${canopy}) so noon indoor heat drops 6–9°C.\n- **Scenario C — Budget Boutique Commercial Pod (Shop / Studio):** Founder chooses a **Factory-Refurbished 20ft unit (-${catalog.refurbDiscountPct}%)** with fresh code-compliant interior cladding and Self-Pickup trailer arrangement (${zeroCost} marketplace freight), redirecting capital savings into plumbing fixtures and solar battery backup.`;

    case "DECISION":
      return `If you are undecided between configurations right now, follow this 3-step decision rule:\n\n1. **Pick Footprint First:** Solo desk + guest sofa = **20ft (160 sq ft)**; Separate bedroom + attached bath + kitchenette = **40ft (320 sq ft)** or dual joined modules.\n2. **Match Delivery Mode to Your Lot:** Clear >=14ft drive = **Ready-Built Crane Lift**; Narrow <12ft gate, fenced courtyard, or overhead wires = **Knock-Down Flat-Pack**; Own truck/crane = **Self-Pickup**.\n3. **Match Insulation to Climate:** Temperate shade = **PUF 50mm**; Open rooftop, summer heat >38°C, or freezing winters = **PUF 75mm + Sloped Canopy + Low-E Glazing**.`;

    case "VERDICT":
    default:
      return `The smartest way to buy **${keyword}** in ${market.countryLabel} today is to verify engineering, site access, and itemized landed ${market.currency} costs **before** calling multiple salespeople. Generic brochures hide freight, crane reach, thermal comfort, and permit rules until after you pay a booking fee.\n\nBy configuring your layout in the [MyPrefabRoom Interactive 3D Designer](/), running the **Inline Site Decision Guide** on this page, tagging your exact **GPS Location Pin**, and comparing transparent multi-maker rate cards side-by-side, you lock down realistic ${market.currency} pricing from verified regional workshops—saving 15–35% on hidden logistics mistakes while building a durable space made to last decades.`;
  }
}

export async function generateFullSeoArticle(params: {
  keyword: string;
  slug?: string;
  targetGeo?: SeoGeoTarget;
  intent?: SeoIntentType;
  clusterRole?: SeoClusterRole;
  parentPillarSlug?: string | null;
  linkedPresetCode?: string | null;
  secondaryKeywords?: string[];
  minWords?: number;
  authorName?: string;
  authorRole?: string;
  llmConfig?: LlmRuntimeConfig;
  skipLlmHumanize?: boolean;
}): Promise<{ postId: string; slug: string; wordCount: number; engineUsed: string; scoreTotal: number }> {
  const keyword = params.keyword.trim();
  const profile = extractKeywordProfile(keyword, params.targetGeo, params.secondaryKeywords || []);
  const targetGeo: SeoGeoTarget = params.targetGeo || profile.inferredGeo || "GLOBAL";
  const effectiveProfile = { ...profile, inferredGeo: targetGeo };
  const profileCtx = { ...buildProfileSpecificContextBlock(effectiveProfile), profile: effectiveProfile };
  const intent: SeoIntentType = params.intent || profile.inferredIntent || "COST";
  const clusterRole: SeoClusterRole = params.clusterRole || "PILLAR";
  const parentPillarSlug = params.parentPillarSlug || null;
  const minWords = Math.max(1500, Number(params.minWords) || 2400);
  const slug = slugifySeo(params.slug || keyword) || `prefab-guide-${Date.now()}`;
  const geoAuthor = await resolveProfileForGeoAsync(targetGeo, "AUTHOR");
  const authorName = params.authorName?.trim() || geoAuthor.name;
  const authorRole = params.authorRole?.trim() || geoAuthor.role;
  const authorSlug = params.authorName?.trim()
    ? resolveAuthorProfile(params.authorName, targetGeo).slug
    : geoAuthor.slug;

  const catalog = await loadGroundedCatalog(targetGeo);
  const market = getGeoMarketProfile(targetGeo);
  const f = (inr: number) => formatLocalizedCatalogInr(inr, targetGeo);
  const distRate = formatPerDistanceRate(catalog.transportPerKm20ftInr, targetGeo);
  const geoInfo = GEO_LABELS[targetGeo];
  const blueprint = buildAuthorityBlueprint20(keyword, targetGeo);

  const groundFactBlock = [
    `VERIFIED CATALOG & PARTNER BENCHMARKS (${catalog.verifiedDate} — ${market.countryLabel} • CURRENCY ${market.currency} — DO NOT INVENT FAKE VENDORS OR RATINGS):`,
    `- Specific Topic Profile: ${profile.styleDisplayName} in ${profile.regionLabel}${profile.stateSpec ? ` (${profile.stateSpec.climateZone}, ${profile.stateSpec.snowOrWindSpec})` : ""}`,
    `- Regional Builder Tiers (${catalog.vendors.length}): ${catalog.vendors.map((v) => `${v.companyName} in ${v.city} ${f(v.cabin20PriceInr)}/20ft ${v.warrantyYears}yr`).join("; ")}`,
    `- Base Units (${market.currency}): 20ft (160 sq ft) ${f(catalog.cabin20CostInr)} | 40ft (320 sq ft) ${f(catalog.cabin40CostInr)}`,
    `- ${catalog.currencyGuide}`,
    `- Upgrades: PUF-50mm +${f(catalog.puf50CostInr)} | PUF-75mm + Sloped Canopy +${f(catalog.canopy75CostInr)} (6-9°C drop)`,
    `- Logistics: Crane Ground ${f(catalog.craneGroundInr)} | High-Reach ${f(catalog.craneTerraceInr)} | Freight ${distRate} | Flat-pack assembly ${f(catalog.knockDownAssemblyInr)}`,
    `- Used Stock: Factory Refurbished -${catalog.refurbDiscountPct}% | Used WWT -${catalog.usedWwtDiscountPct}%`,
    ...(profile.secondaryKeywords.length > 0 ? [`- Related Variant Terms to Cover Naturally: ${profile.secondaryKeywords.slice(0, 6).join(", ")}`] : []),
  ].join("\n");

  const enginesUsed = new Set<string>();
  const isCloudLlm = hasCloudLlmConfigured(params.llmConfig);
  const compactFactLine = `Geo ${market.countryLabel}, Currency ${market.currency}, 20ft ${f(catalog.cabin20CostInr)}, 40ft ${f(catalog.cabin40CostInr)}, Canopy +${f(catalog.canopy75CostInr)}, ${catalog.vendors.length} builder tiers`;

  // Pass 1: Title, Meta & AEO Direct Answer Box
  const archRes = await generateWithBestLlm(
    `Senior modular building architect for MyPrefabRoom (${geoInfo.name}). Return valid JSON ONLY: {"title":"...","metaTitle":"<=62 char","metaDesc":"135-158 char","tldrAnswer":"50-75 word direct answer with real prices"}. Always label the planning/pricing year as ${getContentYear()} (never 2025 or 2026).`,
    isCloudLlm
      ? `Keyword: "${keyword}". Cluster Role: ${clusterRole}. Intent: ${intent}.\n${groundFactBlock}`
      : `Keyword: "${keyword}". Geo: ${geoInfo.name}. Role: ${clusterRole}. Facts: ${compactFactLine}.`,
    params.llmConfig,
    { jsonMode: true }
  );
  enginesUsed.add(archRes.engineUsed);

  let title = `${keyword.replace(/\b\w/g, (c) => c.toUpperCase())}${profile.stateSpec ? ` (${profile.stateSpec.name} ${getContentYear()} Guide)` : ` (${getContentYear()} Authority Guide)`}`;
  let metaTitle = title.slice(0, 62);
  let metaDesc = `Compare ${profile.styleDisplayName.toLowerCase()} costs in ${profile.regionLabel}, local ${profile.stateSpec?.abbr || targetGeo} permits, crane/flat-pack delivery & 3D layouts for ${keyword}.`.slice(0, 158);
  let tldrAnswer = `${profileCtx.tldrSpecificLead} Always separate factory unit fabrication cost from concrete plinth/frost footings, telescopic crane vs flat-pack access, insulation R-values, and municipal inspection permits.`;

  if (archRes.ok) {
    try {
      const cleanedJson = archRes.text.replace(/```json/gi, "").replace(/```/g, "").trim();
      const jsonMatch = cleanedJson.match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleanedJson);
      if (parsed.title) title = String(parsed.title).trim();
      if (parsed.metaTitle) metaTitle = String(parsed.metaTitle).trim().slice(0, 65);
      if (parsed.metaDesc) metaDesc = String(parsed.metaDesc).trim().slice(0, 160);
      if (parsed.tldrAnswer && countWords(parsed.tldrAnswer) >= 35) tldrAnswer = String(parsed.tldrAnswer).trim();
    } catch {
      // Keep clean grounded defaults
    }
  }

  // Pass 2: Concurrent 20-Chapter Deep Authority Generation (5x faster on cloud LLMs; lean on slow CPU Ollama)
  const localPriorityCats = new Set(["INTRO"]);
  const concurrency = isCloudLlm ? 5 : 1;

  const sections: SeoSectionBlock[] = await runWithConcurrency(
    blueprint,
    concurrency,
    async (spec, i) => {
      const deterministicCore = renderSectionBodyDeterministically(spec, keyword, targetGeo, catalog, profileCtx);
      let secBody = "";
      const shouldEnrichWithLlm =
        params.llmConfig?.provider !== "deterministic" &&
        spec.category !== "QUICK_TABLE" &&
        spec.category !== "VENDOR_PROFILES" &&
        (isCloudLlm || localPriorityCats.has(spec.category));

      if (shouldEnrichWithLlm) {
        const surrounding = blueprint
          .slice(Math.max(0, i - 3), i)
          .map((b) => b.heading)
          .join(" | ");
        const secPrompt = isCloudLlm
          ? `Topic: "${keyword}". Chapter Heading: "${spec.heading}". Focus: ${spec.focus}.\nPrior chapters: ${surrounding || "Intro"}\n\n${groundFactBlock}`
          : `Topic: "${keyword}". Section: "${spec.heading}". Write 250-350 practical buyer words (${compactFactLine}). Focus: ${spec.focus}.`;
        const secRes = await generateWithBestLlm(
          isCloudLlm
            ? `You are a licensed modular construction engineer writing Chapter ${i + 1}/20 of an authoritative E-E-A-T/YMYL buyer guide for MyPrefabRoom (${geoInfo.name}).
Write 450-650 words in clean Markdown (H3s + concrete comparison bullets/tables + internal link to [Interactive 3D Configurator](/)), zero clichés, never fabricate fake vendor ratings or awards.`
            : `Modular construction engineer writing concise practical Markdown bullets for MyPrefabRoom (${geoInfo.name}). Zero filler, real costs only.`,
          secPrompt,
          params.llmConfig
        );
        enginesUsed.add(secRes.engineUsed);
        if (secRes.ok) {
          const cleaned = secRes.text.replace(/^##\s+.*\n+/, "").trim();
          const minAccepted = isCloudLlm ? 380 : 140;
          if (countWords(cleaned) >= minAccepted) {
            const keepTable = spec.category === "COST" || spec.category === "FINANCING";
            secBody = keepTable ? `${cleaned}\n\n${deterministicCore}` : cleaned;
          } else {
            secBody = deterministicCore;
          }
        }
      }

      if (!secBody) {
        secBody = deterministicCore;
      }

      return {
        id: spec.id,
        heading: spec.heading,
        markdown: secBody,
        wordCount: countWords(secBody),
      };
    }
  );

  // Build Localized Clustered AEO/GEO Questions (no synthetic 8,500w appendix padding loop)
  const faqs = buildClusteredAeoFaqs(keyword, catalog, profile, targetGeo);

  let humanPass = await humanizeSectionsWithAi(sections, {
    keyword,
    llmConfig: params.skipLlmHumanize ? { provider: "deterministic" } : params.llmConfig,
  });
  sections.splice(0, sections.length, ...humanPass.sections);
  enginesUsed.add(`editorial:${humanPass.engineUsed}`);

  const compiled = compileHumanizedPostFields({
    title,
    metaTitle,
    metaDesc,
    tldrAnswer,
    sections,
    faqs,
    keyStats: catalog.keyStats,
    targetGeo,
    vendorCount: catalog.vendors.length,
    avgWarrantyYears: catalog.avgWarrantyYears,
  });

  const resolvedPresetCode = params.linkedPresetCode || profile.linkedPresetCode || "terrace-room";
  const defaultGuideImages = [
    {
      url: `/floorplans/${encodeURIComponent(resolvedPresetCode)}/opengraph-image`,
      alt: `${compiled.title} — 3D modular floorplan architectural specification`,
      caption: `Interactive 3D Blueprint & Spec Sheet (${resolvedPresetCode})`,
    },
    {
      url: `/guides/${encodeURIComponent(slug)}/opengraph-image`,
      alt: `${compiled.title} engineering & cost guide visual summary`,
      caption: `${market.countryLabel} Cost & Code Summary`,
    },
  ];

  // Do NOT fabricate a human reviewer stamp automatically; require real HITL sign-off via Admin console.
  const reviewerName: string | null = null;
  const reviewerCreds: string | null = null;
  const reviewedAt: Date | null = null;

  const ymylDisclaimer =
    `YMYL Engineering, Zoning & Financial Disclaimer: Costs (${market.currency}), thermal metrics, municipal permit summaries (${market.permitBody}), and financing estimates on MyPrefabRoom are informational benchmarks audited against partner rate cards and public codes. Structural load engineering, concrete slab piers, utility trenching, municipal approvals, and financing commitments must be reviewed and signed off by licensed local civil engineers, electricians, and qualified financial/tax advisors prior to construction.`;

  const sponsorshipDisclosure =
    "Editorial & AI Workflow Disclosure: Drafted with AI-assisted editorial structuring strictly grounded against MyPrefabRoom's manufacturer rate-card tables and public building code citations; requires human engineering sign-off before live publication. Partners running active sponsored promotional bids are explicitly labeled 'Sponsored Partner' and cannot override safety disclosures or verified rate math.";

  const finalScore = scoreSeoPost({
    title: compiled.title,
    slug,
    metaTitle: compiled.metaTitle,
    metaDesc: compiled.metaDesc,
    keyword,
    tldrAnswer: compiled.tldrAnswer,
    contentMarkdown: compiled.contentMarkdown,
    faqs: compiled.faqs,
    keyStats: compiled.keyStats,
    citations: catalog.authoritativeCitations,
    vendors: catalog.vendors,
    ymylDisclaimer,
    sponsorshipDisclosure,
    authorName,
    reviewerName,
  });

  const readingMinutes = Math.max(8, Math.round(finalScore.wordCount / 220));
  const schema = buildSchemaJsonLd({
    slug,
    title: compiled.title,
    metaDesc: compiled.metaDesc,
    keyword,
    targetGeo,
    authorName,
    authorRole,
    reviewerName,
    reviewerCreds,
    reviewedAt: null,
    faqs: compiled.faqs,
    guideImages: defaultGuideImages,
    citations: catalog.authoritativeCitations,
    vendors: catalog.vendors,
    linkedPresetCode: resolvedPresetCode,
    wordCount: finalScore.wordCount,
  });

  const saved = await prisma.seoPost.upsert({
    where: { slug },
    update: {
      title: compiled.title,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      targetGeo,
      keyword,
      intent,
      clusterRole,
      parentPillarSlug,
      status: "HITL_REVIEW",
      tldrAnswer: compiled.tldrAnswer,
      sectionsJson: JSON.stringify(compiled.sections),
      contentMarkdown: compiled.contentMarkdown,
      wordCount: finalScore.wordCount,
      readingMinutes,
      faqJson: JSON.stringify(compiled.faqs),
      keyStatsJson: JSON.stringify(compiled.keyStats),
      citationsJson: JSON.stringify(catalog.authoritativeCitations),
      vendorSnapshotJson: JSON.stringify(catalog.vendors),
      guideImagesJson: JSON.stringify(defaultGuideImages),
      ymylDisclaimer,
      sponsorshipDisclosure,
      priceVerifiedDate: catalog.verifiedDate,
      authorName,
      authorRole,
      authorSlug,
      reviewerName,
      reviewerCreds,
      reviewedAt,
      scoreJson: JSON.stringify(finalScore),
      linkedPresetCode: resolvedPresetCode,
      pushTarget: JSON.stringify({ engines: Array.from(enginesUsed), sections: compiled.sections.length }),
    },
    create: {
      slug,
      title: compiled.title,
      metaTitle: compiled.metaTitle,
      metaDesc: compiled.metaDesc,
      targetGeo,
      keyword,
      intent,
      clusterRole,
      parentPillarSlug,
      status: "HITL_REVIEW",
      tldrAnswer: compiled.tldrAnswer,
      sectionsJson: JSON.stringify(compiled.sections),
      contentMarkdown: compiled.contentMarkdown,
      wordCount: finalScore.wordCount,
      readingMinutes,
      faqJson: JSON.stringify(compiled.faqs),
      keyStatsJson: JSON.stringify(compiled.keyStats),
      citationsJson: JSON.stringify(catalog.authoritativeCitations),
      vendorSnapshotJson: JSON.stringify(catalog.vendors),
      guideImagesJson: JSON.stringify(defaultGuideImages),
      ymylDisclaimer,
      sponsorshipDisclosure,
      priceVerifiedDate: catalog.verifiedDate,
      authorName,
      authorRole,
      authorSlug,
      reviewerName,
      reviewerCreds,
      reviewedAt,
      scoreJson: JSON.stringify(finalScore),
      linkedPresetCode: resolvedPresetCode,
      pushTarget: JSON.stringify({ engines: Array.from(enginesUsed), schemaGraphCount: schema["@graph"].length }),
    },
  });

  return {
    postId: saved.id,
    slug: saved.slug,
    wordCount: saved.wordCount,
    engineUsed: Array.from(enginesUsed).join(", "),
    scoreTotal: finalScore.total,
  };
}

const SUPPLEMENTAL_CATEGORIES: BlueprintSectionSpec["category"][] = [
  "MAINTENANCE",
  "ELIGIBILITY",
  "PLANNING",
  "PROBLEMS",
  "FINANCING",
  "CHECKLIST",
  "SCENARIOS",
  "DECISION",
];

const SUPPLEMENTAL_HEADINGS: Partial<Record<BlueprintSectionSpec["category"], string>> = {
  MAINTENANCE: "Weatherproofing, Corrosion Audit & 10-Year Structural Maintenance",
  ELIGIBILITY: "Buyer Qualification, Structural Code & Permit Eligibility Checklist",
  PLANNING: "Site Access, Plinth Foundations & Utility Connection Planning",
  PROBLEMS: "Common Procurement Pitfalls, Hidden Costs & Defect Prevention",
  FINANCING: "Turnkey Financing, Depreciation & ROI Payback Modeling",
  CHECKLIST: "Pre-Purchase Fabricator Verification & Milestone Payment Schedule",
  SCENARIOS: "Regional Climate Adaptation, Thermal R-Value & Storm Readiness",
  DECISION: "Engineering Selection Matrix & Turnkey Quote Comparison",
};

/** Builds a domain-grounded supplemental technical section without emitting banned synthetic appendix headers. */
export async function buildSupplementalSection(params: {
  index: number;
  keyword: string;
  targetGeo: SeoGeoTarget;
  catalog: GroundedCatalogSummary;
  llmConfig?: LlmRuntimeConfig;
  skipLlm?: boolean;
}): Promise<{ section: SeoSectionBlock; engineUsed: string }> {
  const { index, keyword, targetGeo, catalog, llmConfig, skipLlm } = params;
  const cat = SUPPLEMENTAL_CATEGORIES[(index - 1) % SUPPLEMENTAL_CATEGORIES.length];
  const secondaryCat = SUPPLEMENTAL_CATEGORIES[index % SUPPLEMENTAL_CATEGORIES.length];
  const chapterTitle = SUPPLEMENTAL_HEADINGS[cat] || "Field Inspection, Code Compliance & Cost Control";
  const appendixHeading = `${chapterTitle} for ${keyword}`;
  const appSpec: BlueprintSectionSpec = {
    id: `sec-sup-${index}-${Date.now()}`,
    heading: appendixHeading,
    focus: "Step-by-step factory sign-off test, seam flood testing, electrical load balancing, and regional compliance checklist.",
    category: cat,
  };
  const det = renderSectionBodyDeterministically(appSpec, keyword, targetGeo, catalog);
  if (skipLlm || llmConfig?.provider === "deterministic") {
    const body = humanizeMarkdownDeterministic(
      `${det}\n\n${renderSectionBodyDeterministically({ ...appSpec, category: secondaryCat }, keyword, targetGeo, catalog)}`
    );
    return {
      section: {
        id: appSpec.id,
        heading: humanizeTextPlain(appendixHeading),
        markdown: body,
        wordCount: countWords(body),
      },
      engineUsed: "deterministic-grounded",
    };
  }
  const f = (inr: number) => formatLocalizedCatalogInr(inr, targetGeo);
  const res = await generateWithBestLlm(
    "Write 700-900 words of technical construction inspection protocols, waterproofing verification tests, and electrical safety standards in clean Markdown.",
    `Topic: "${keyword}" (${targetGeo}). Focus: ${appendixHeading}. Grounded 20ft shell ${f(catalog.cabin20CostInr)}.`,
    llmConfig
  );
  const rawBody =
    res.ok && countWords(res.text) >= 350
      ? `${res.text.trim()}\n\n${det}`
      : `${det}\n\n${renderSectionBodyDeterministically({ ...appSpec, category: secondaryCat }, keyword, targetGeo, catalog)}`;
  const body = humanizeMarkdownDeterministic(rawBody);

  return {
    section: {
      id: appSpec.id,
      heading: humanizeTextPlain(appendixHeading),
      markdown: body,
      wordCount: countWords(body),
    },
    engineUsed: res.engineUsed,
  };
}

export async function appendDeepSectionToPost(
  postId: string,
  customHeading?: string,
  llmConfig?: LlmRuntimeConfig
): Promise<{ wordCount: number; scoreTotal: number }> {
  const row = await prisma.seoPost.findUnique({ where: { id: postId } });
  if (!row) throw new Error("Post not found");

  const sections: SeoSectionBlock[] = JSON.parse(row.sectionsJson || "[]");
  const faqs: SeoFaqItem[] = JSON.parse(row.faqJson || "[]");
  const keyStats = JSON.parse(row.keyStatsJson || "[]");
  const citations = JSON.parse(row.citationsJson || "[]");
  const vendors = JSON.parse(row.vendorSnapshotJson || "[]");
  const catalog = await loadGroundedCatalog((row.targetGeo as SeoGeoTarget) || "GLOBAL");

  const nextHeading = humanizeTextPlain(
    (customHeading || "").trim() ||
      `Extended Engineering & Procurement Guide ${sections.length + 1}: Field Audits & Quotes for ${row.keyword}`
  );
  const spec: BlueprintSectionSpec = {
    id: `sec-extra-${Date.now()}`,
    heading: nextHeading,
    focus: "Deep structural specifications, insurance, depreciation, and step-by-step vendor verification.",
    category: "CHECKLIST",
  };

  const f = (inr: number) => formatLocalizedCatalogInr(inr, (row.targetGeo as SeoGeoTarget) || "GLOBAL");
  const res = await generateWithBestLlm(
    "Write an exhaustive 700-900 word deep technical & buyer verification guide chapter in Markdown with realistic tables and bullet checklists. Zero AI filler.",
    `Article Topic: "${row.keyword}" (${row.targetGeo}). Chapter: "${nextHeading}". Include grounded costs: 20ft ${f(catalog.cabin20CostInr)}, Canopy ${f(catalog.canopy75CostInr)}.`,
    llmConfig
  );
  const det = renderSectionBodyDeterministically(spec, row.keyword, (row.targetGeo as SeoGeoTarget) || "GLOBAL", catalog);
  const rawBody =
    res.ok && countWords(res.text) >= 350
      ? `${res.text.trim()}\n\n${det}`
      : `${det}\n\n${renderSectionBodyDeterministically({ ...spec, category: "SCENARIOS" }, row.keyword, (row.targetGeo as SeoGeoTarget) || "GLOBAL", catalog)}`;
  const body = humanizeMarkdownDeterministic(rawBody);

  sections.push({
    id: spec.id,
    heading: nextHeading,
    markdown: body,
    wordCount: countWords(body),
  });

  const compiled = compileHumanizedPostFields({
    title: row.title,
    metaTitle: row.metaTitle,
    metaDesc: row.metaDesc,
    tldrAnswer: row.tldrAnswer,
    sections,
    faqs,
    keyStats,
    targetGeo: row.targetGeo,
    vendorCount: Array.isArray(vendors) ? vendors.length : catalog.vendorCount,
    avgWarrantyYears: catalog.avgWarrantyYears,
  });

  const score = scoreSeoPost({
    title: compiled.title,
    slug: row.slug,
    metaTitle: compiled.metaTitle,
    metaDesc: compiled.metaDesc,
    keyword: row.keyword,
    tldrAnswer: compiled.tldrAnswer,
    contentMarkdown: compiled.contentMarkdown,
    faqs: compiled.faqs,
    keyStats: compiled.keyStats,
    citations,
    vendors,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure: row.sponsorshipDisclosure,
    authorName: row.authorName,
    reviewerName: row.reviewerName,
  });

  await prisma.seoPost.update({
    where: { id: row.id },
    data: {
      sectionsJson: JSON.stringify(compiled.sections),
      contentMarkdown: compiled.contentMarkdown,
      wordCount: score.wordCount,
      readingMinutes: Math.max(12, Math.round(score.wordCount / 220)),
      scoreJson: JSON.stringify(score),
    },
  });

  return { wordCount: score.wordCount, scoreTotal: score.total };
}
