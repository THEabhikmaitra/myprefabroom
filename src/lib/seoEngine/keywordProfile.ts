import { SeoFaqItem, SeoGeoTarget, SeoIntentType } from "./types";
import { convertCurrency } from "@/lib/currency/fxEngine";
import { formatGeoAmount, getGeoMarketProfile } from "./geoPricing";

export interface StateClimateSpec {
  name: string;
  abbr: string;
  climateZone: string;
  snowOrWindSpec: string;
  permitNote: string;
  foundationNote: string;
}

export interface KeywordProfile {
  keyword: string;
  inferredGeo: SeoGeoTarget;
  inferredIntent: SeoIntentType;
  regionLabel: string;
  stateSpec: StateClimateSpec | null;
  countryOrCityLabel: string | null;
  structureStyle:
    | "CONTAINER"
    | "A_FRAME"
    | "BARNDOMINIUM"
    | "CONCRETE"
    | "STEEL_FRAME"
    | "TIMBER_WOOD"
    | "SIP_PANEL"
    | "DOME_QUONSET"
    | "EXPANDABLE_KIT"
    | "MULTI_STORY"
    | "ROOFTOP_PORTACABIN"
    | "ADU_BACKYARD"
    | "MODULAR_RESIDENTIAL";
  styleDisplayName: string;
  sqFt: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  budgetCapUsd: number | null;
  isBudgetFocused: boolean;
  isHurricaneWind: boolean;
  isColdSnow: boolean;
  isFireCoastal: boolean;
  isLuxuryModern: boolean;
  comparisonTarget: string | null;
  brandFocus: string | null;
  secondaryKeywords: string[];
  linkedPresetCode: string;
}

const US_STATES: Array<StateClimateSpec & { aliases: string[] }> = [
  { name: "Ohio", abbr: "OH", aliases: ["ohio"], climateZone: "IECC Zone 5A", snowOrWindSpec: "25–35 psf roof snow load; freeze-thaw insulated slab", permitNote: "Ohio Board of Building Standards (OBBS) industrialized unit insignia simplifies county inspection vs raw site-built stick framing", foundationNote: "42-inch below frost line concrete piers or full basement wall" },
  { name: "Michigan", abbr: "MI", aliases: ["michigan", "detroit"], climateZone: "IECC Zone 5A/6A", snowOrWindSpec: "35–60 psf heavy Great Lakes snow load", permitNote: "Michigan Residential Code modular state seal overrides inconsistent township frame reviews once local zoning setbacks pass", foundationNote: "42-inch deep frost-protected piers or heated crawlspace" },
  { name: "Colorado", abbr: "CO", aliases: ["colorado", "denver"], climateZone: "IECC Zone 5B/6B/7", snowOrWindSpec: "40–90+ psf mountain snow load & high UV altitude envelope", permitNote: "Colorado Division of Housing (DOH) state factory seal required for habitable modulars", foundationNote: "36–48 inch frost piers engineered for expansive Front Range bentonite clay soils" },
  { name: "Florida", abbr: "FL", aliases: ["florida", "miami", "orlando", "tampa", "jacksonville"], climateZone: "IECC Zone 1A/2A", snowOrWindSpec: "Florida Building Code 140–175 mph HVHZ wind uplift & impact glazing", permitNote: "Florida DBPR Manufactured/Modular insignia + county floodplain elevation sign-off", foundationNote: "Deep stem-wall piers or raised helical piles with corrosion-resistant straps" },
  { name: "Texas", abbr: "TX", aliases: ["texas", "houston", "austin", "dallas", "san antonio", "fort worth"], climateZone: "IECC Zone 2A/3A/3B", snowOrWindSpec: "Low solar SHGC < 0.25 glass + TDI coastal windstorm certs near Gulf", permitNote: "TDLR Industrialized Housing program mandates third-party factory inspection seal", foundationNote: "Post-tensioned slab or deep piers accommodating expansive Blackland clay soil" },
  { name: "California", abbr: "CA", aliases: ["california", "los angeles", "san francisco", "bay area", "san diego", "riverside county", "sacramento"], climateZone: "IECC Zone 3B/3C + Title 24", snowOrWindSpec: "Seismic SDC D/E shear bracing + WUI Chapter 7A fire-resistant siding", permitNote: "California HCD factory insignia + statewide 60-day ministerial ADU approval rule", foundationNote: "Seismic-bolted reinforced strip footing with earthquake hold-downs" },
  { name: "Maryland", abbr: "MD", aliases: ["maryland", "baltimore"], climateZone: "IECC Zone 4A", snowOrWindSpec: "25–30 psf snow load + humid bay vapor barrier", permitNote: "Maryland Industrialized Building & Mobile Homes Act state seal required", foundationNote: "30-inch frost-depth concrete footings or crawlspace" },
  { name: "Wisconsin", abbr: "WI", aliases: ["wisconsin", "milwaukee"], climateZone: "IECC Zone 6A", snowOrWindSpec: "40–55 psf winter snow load + R-38 ceiling / R-21 wall", permitNote: "Wisconsin DSPS UDC Modular Home insignia required before crane set", foundationNote: "48-inch frost footings with rigid perimeter foam break" },
  { name: "Oklahoma", abbr: "OK", aliases: ["oklahoma", "tulsa", "oklahoma city"], climateZone: "IECC Zone 3A", snowOrWindSpec: "High tornado/straight-line wind tie-downs (115–130 mph gusts)", permitNote: "Check municipal zoning lot size rules & optional FEMA storm-shelter anchoring", foundationNote: "Reinforced monolithic slab or anchored concrete pier grid" },
  { name: "Louisiana", abbr: "LA", aliases: ["louisiana", "new orleans", "baton rouge"], climateZone: "IECC Zone 2A", snowOrWindSpec: "130–160 mph Gulf wind uplift + high-humidity mold-resistant panels", permitNote: "Louisiana State Uniform Construction Code modular registration + flood base elevation", foundationNote: "Elevated brick/concrete piers above BFE flood datum" },
  { name: "New Mexico", abbr: "NM", aliases: ["new mexico", "albuquerque", "santa fe"], climateZone: "IECC Zone 4B/5B", snowOrWindSpec: "High-desert diurnal thermal swing + reflective roof coatings", permitNote: "NM CID Manufactured Housing & Modular Division inspection seal", foundationNote: "Shallow frost-protected slab or stabilized adobe-style perimeter pier" },
  { name: "Washington", abbr: "WA", aliases: ["washington state", "seattle", "spokane", "tacoma"], climateZone: "IECC Zone 4C/5B", snowOrWindSpec: "Heavy Cascades snow / Puget rain screen drainage cavity", permitNote: "WA L&I Factory Assembled Structures (FAS) black/gold insignia mandatory", foundationNote: "Pin piles or ventilated concrete stem wall" },
  { name: "Oregon", abbr: "OR", aliases: ["oregon", "portland", "bend"], climateZone: "IECC Zone 4C/5B", snowOrWindSpec: "Moisture-managed rainscreen + wildfire ember vents in east OR", permitNote: "Oregon BCD Prefabricated Structure state insignia", foundationNote: "18–24 inch frost concrete perimeter wall or helical piles" },
  { name: "Arizona", abbr: "AZ", aliases: ["arizona", "phoenix", "tucson", "scottsdale"], climateZone: "IECC Zone 2B/3B/5B", snowOrWindSpec: "Extreme 115°F radiant solar shielding + cool-roof canopy & Low-E glass", permitNote: "Arizona Dept. of Housing (ADOH) Modular/FBB installation seal", foundationNote: "Concrete slab-on-grade or dry masonry stem piers" },
  { name: "Pennsylvania", abbr: "PA", aliases: ["pennsylvania", "philadelphia", "pittsburgh"], climateZone: "IECC Zone 4A/5A", snowOrWindSpec: "30–45 psf Appalachian snow load", permitNote: "PA DCED Industrialized Housing label required across municipalities", foundationNote: "36-inch frost footings with French perimeter drainage" },
  { name: "Tennessee", abbr: "TN", aliases: ["tennessee", "nashville", "memphis", "knoxville"], climateZone: "IECC Zone 3A/4A", snowOrWindSpec: "Severe thunderstorm wind bracing + sloped rainwater shedding", permitNote: "Tennessee Modular Building Program label via Dept. of Commerce", foundationNote: "Concrete block crawlspace or slab over compacted limestone gravel" },
  { name: "Illinois", abbr: "IL", aliases: ["illinois", "chicago"], climateZone: "IECC Zone 4A/5A", snowOrWindSpec: "30–40 psf lake-effect wind & freeze-thaw cycles", permitNote: "IDPH Modular Dwelling yellow state seal", foundationNote: "42-inch frost wall or full basement" },
  { name: "Vermont", abbr: "VT", aliases: ["vermont", "burlington"], climateZone: "IECC Zone 6A", snowOrWindSpec: "55–75 psf heavy alpine snow roof + triple-pane thermal break", permitNote: "Vermont RBES energy stretch code compliance required on residential units", foundationNote: "48–60 inch deep frost piers or ICF insulated basement" },
  { name: "Massachusetts", abbr: "MA", aliases: ["massachusetts", "boston"], climateZone: "IECC Zone 5A", snowOrWindSpec: "40–55 psf coastal Nor'easter wind & snow envelope", permitNote: "MA BBRS state modular certification + updated ADU-by-right state law", foundationNote: "48-inch frost wall or helical pile coastal foundation" },
  { name: "Minnesota", abbr: "MN", aliases: ["minnesota", "minneapolis"], climateZone: "IECC Zone 6A/7", snowOrWindSpec: "50–70 psf deep sub-zero R-value envelope", permitNote: "MN Dept. of Labor Industrialized/Modular building label", foundationNote: "42–60 inch frost-protected shallow foundation or basement" },
  { name: "Missouri", abbr: "MO", aliases: ["missouri", "st louis", "kansas city"], climateZone: "IECC Zone 4A/5A", snowOrWindSpec: "20–30 psf snow + tornado tie-downs", permitNote: "Missouri PSC Modular Unit seal before county utility connection", foundationNote: "30–36 inch frost piers or crawlspace" },
  { name: "Idaho", abbr: "ID", aliases: ["idaho", "boise"], climateZone: "IECC Zone 5B/6B", snowOrWindSpec: "35–80 psf mountain snow load", permitNote: "Idaho Division of Occupational & Professional Licenses (DOPL) modular insignia", foundationNote: "24–36 inch frost footings" },
  { name: "Alabama", abbr: "AL", aliases: ["alabama", "birmingham", "huntsville"], climateZone: "IECC Zone 2A/3A", snowOrWindSpec: "Fortified Roof wind resistance + southern humidity vapor control", permitNote: "County building inspector permit + septic perc test on rural lots", foundationNote: "12–18 inch concrete piers or crawlspace" },
  { name: "North Carolina", abbr: "NC", aliases: ["north carolina", "charlotte", "raleigh", "asheville"], climateZone: "IECC Zone 3A/4A/5A", snowOrWindSpec: "Coastal hurricane tie-downs or Blue Ridge mountain snow rating", permitNote: "NCDOI Modular Construction label + county zoning setback sign-off", foundationNote: "Masonry crawlspace piers with flood vents on coastal lots" },
  { name: "New York", abbr: "NY", aliases: ["new york", "nyc", "upstate ny", "long island"], climateZone: "IECC Zone 4A/5A/6A", snowOrWindSpec: "40–65 psf upstate snow + strict NYC crane lane logistics", permitNote: "NY DOS Modular Building Code seal + local municipality DOB permit", foundationNote: "48-inch deep frost foundation or screw piles" },
  { name: "Georgia", abbr: "GA", aliases: ["georgia", "atlanta", "savannah"], climateZone: "IECC Zone 2A/3A/4A", snowOrWindSpec: "High summer latent humidity + coastal wind ratings near Savannah", permitNote: "Georgia DCA Industrialized Buildings insignia", foundationNote: "Reinforced perimeter crawlspace or slab-on-grade" },
  { name: "Virginia", abbr: "VA", aliases: ["virginia", "richmond", "virginia beach"], climateZone: "IECC Zone 4A", snowOrWindSpec: "Coastal wind bracing + Mid-Atlantic humid insulation", permitNote: "VA DHCD Industrialized Building Safety registration seal", foundationNote: "24–30 inch concrete strip footing" },
  { name: "Indiana", abbr: "IN", aliases: ["indiana", "indianapolis"], climateZone: "IECC Zone 4A/5A", snowOrWindSpec: "25–35 psf winter snow load", permitNote: "Indiana DHS Industrialized Building Systems release seal", foundationNote: "30–36 inch frost-depth piers" },
];

const US_ABBR_REGEX_MAP: Record<string, string> = {
  oh: "Ohio",
  mi: "Michigan",
  co: "Colorado",
  fl: "Florida",
  md: "Maryland",
  tx: "Texas",
  wi: "Wisconsin",
  ok: "Oklahoma",
  la: "Louisiana",
  ca: "California",
  wa: "Washington",
  or: "Oregon",
  az: "Arizona",
  nm: "New Mexico",
  pa: "Pennsylvania",
  tn: "Tennessee",
  il: "Illinois",
  vt: "Vermont",
  ma: "Massachusetts",
  mn: "Minnesota",
  mo: "Missouri",
  id: "Idaho",
  al: "Alabama",
  nc: "North Carolina",
  ny: "New York",
  ga: "Georgia",
  va: "Virginia",
  sc: "South Carolina",
  ut: "Utah",
  nv: "Nevada",
};

const KNOWN_BRANDS: Array<[RegExp, string]> = [
  [/\bboxabl\b/i, "Boxabl"],
  [/\bdvele\b/i, "Dvele"],
  [/\bnestron\b/i, "Nestron"],
  [/\bmuji\b/i, "Muji Hut"],
  [/\bkoda\b/i, "Koda Living"],
  [/\bblu\s*homes?\b|\bblu\s*house\b/i, "Blu Homes"],
  [/\bmenards\b/i, "Menards"],
  [/\bunity\s*homes?\b/i, "Unity Homes"],
  [/\balibaba\b/i, "Alibaba Factory Direct"],
  [/\bhome\s*depot\b|\blowe'?s\b/i, "Big-Box Retail Kits"],
  [/\bclayton\b/i, "Clayton Built"],
  [/\bdwell\b/i, "Dwell Prefab Showcase"],
];

export function extractKeywordProfile(
  rawKeyword: string,
  explicitGeo?: SeoGeoTarget,
  secondaryKeywords: string[] = []
): KeywordProfile {
  const kw = String(rawKeyword || "").trim();
  const lower = kw.toLowerCase();

  // 1. State / Region matching
  let stateSpec: StateClimateSpec | null = null;
  for (const s of US_STATES) {
    if (s.aliases.some((al) => new RegExp(`\\b${al}\\b`, "i").test(lower))) {
      stateSpec = s;
      break;
    }
  }
  if (!stateSpec) {
    // Check safe trailing/middle 2-letter US postal codes e.g. "prefab homes md", "homes in pa", "az prefab homes"
    const abbrMatch = lower.match(/(?:^|\bin\s+|\s)(oh|mi|co|fl|md|tx|wi|ok|la|ca|wa|or|az|nm|pa|tn|il|vt|ma|mn|mo|id|al|nc|ny|ga|va)(?:\s|$)/i);
    if (abbrMatch) {
      const targetName = US_ABBR_REGEX_MAP[abbrMatch[1].toLowerCase()];
      stateSpec = US_STATES.find((s) => s.name === targetName) || null;
    }
  }

  let inferredGeo: SeoGeoTarget = explicitGeo || "GLOBAL";
  let countryOrCityLabel: string | null = null;
  if (stateSpec) {
    inferredGeo = explicitGeo || "US";
    countryOrCityLabel = `${stateSpec.name}, USA`;
  } else if (/\b(india|mumbai|delhi|ncr|pune|bangalore|bengaluru|hyderabad|chennai|kolkata|ahmedabad|kerala|goa|rajasthan)\b/i.test(lower)) {
    inferredGeo = explicitGeo || "IN";
    countryOrCityLabel = "India";
  } else if (/\b(uk|united kingdom|london|manchester|england|scotland|wales|ireland|gb)\b/i.test(lower)) {
    inferredGeo = explicitGeo || "UK";
    countryOrCityLabel = "United Kingdom";
  } else if (/\b(australia|sydney|melbourne|brisbane|perth|adelaide|nsw|queensland|victoria)\b/i.test(lower)) {
    inferredGeo = explicitGeo || "AU";
    countryOrCityLabel = "Australia";
  } else if (/\b(canada|ontario|toronto|vancouver|alberta|british columbia|usa|us|united states|american|fha)\b/i.test(lower)) {
    inferredGeo = explicitGeo || "US";
    countryOrCityLabel = /\bcanada|ontario|toronto|vancouver|alberta\b/i.test(lower) ? "Canada" : "United States";
  } else if (/\b(philippines|jamaica|west indies|caribbean|uae|dubai|mexico|europe|spain|portugal)\b/i.test(lower)) {
    inferredGeo = explicitGeo || "GLOBAL";
    const m = lower.match(/\b(philippines|jamaica|caribbean|uae|dubai|mexico|europe|spain|portugal)\b/i);
    countryOrCityLabel = m ? m[1].replace(/\b\w/g, (c) => c.toUpperCase()) : null;
  }

  // Note: SEMrush US broad datasets frequently reflect USD homebuyers unless explicit country appears
  if (!explicitGeo && inferredGeo === "GLOBAL" && /\b(homes?|barndominium|adu|sq\s*ft|under\s*\$\d+|bedroom|ranch|colonial|triple\s*wide|fha)\b/i.test(lower)) {
    inferredGeo = "US";
  }

  const regionLabel =
    stateSpec?.name ||
    countryOrCityLabel ||
    (inferredGeo === "IN"
      ? "India"
      : inferredGeo === "US"
      ? "United States & Canada"
      : inferredGeo === "UK"
      ? "United Kingdom"
      : inferredGeo === "AU"
      ? "Australia & NZ"
      : "Global Markets");

  // 2. Structural Style
  let structureStyle: KeywordProfile["structureStyle"] = "MODULAR_RESIDENTIAL";
  let styleDisplayName = "Factory-Built Modular Home & Room";
  if (/\bcontainer\b/i.test(lower)) {
    structureStyle = "CONTAINER";
    styleDisplayName = "Shipping Container Modular Home";
  } else if (/\ba[\s-]*frame\b/i.test(lower)) {
    structureStyle = "A_FRAME";
    styleDisplayName = "Steep-Pitch Prefab A-Frame Cabin";
  } else if (/\bbarndo(minium)?|barn\b/i.test(lower)) {
    structureStyle = "BARNDOMINIUM";
    styleDisplayName = "Steel & Timber Prefab Barndominium";
  } else if (/\bconcrete|precast\b/i.test(lower)) {
    structureStyle = "CONCRETE";
    styleDisplayName = "Precast Structural Concrete Prefab Home";
  } else if (/\bdome|geodesic|quonset\b/i.test(lower)) {
    structureStyle = "DOME_QUONSET";
    styleDisplayName = /\bquonset\b/i.test(lower) ? "Arch Steel Quonset Prefab Structure" : "Geodesic Prefab Dome Home";
  } else if (/\bsip\b|structural insulated/i.test(lower)) {
    structureStyle = "SIP_PANEL";
    styleDisplayName = "Structural Insulated Panel (SIP) Prefab Home";
  } else if (/\b(2|two)[\s-]*story|double[\s-]*story|triple[\s-]*wide|duplex\b/i.test(lower)) {
    structureStyle = "MULTI_STORY";
    styleDisplayName = /\btriple\b/i.test(lower)
      ? "Triple-Wide Multi-Section Prefab Home"
      : /\bduplex\b/i.test(lower)
      ? "Two-Unit Prefab Modular Duplex"
      : "Two-Story Stacked Prefab Home";
  } else if (/\bsteel|metal\b/i.test(lower)) {
    structureStyle = "STEEL_FRAME";
    styleDisplayName = "Cold-Formed Light-Gauge Steel Prefab";
  } else if (/\btimber|wood|log|cedar|teak|chalet|cottage|bungalow\b/i.test(lower)) {
    structureStyle = "TIMBER_WOOD";
    styleDisplayName = "Engineered Timber & Wood Prefab Home";
  } else if (/\bfoldable|expandable|kit|kits\b/i.test(lower)) {
    structureStyle = "EXPANDABLE_KIT";
    styleDisplayName = "Flat-Pack & Expandable Prefab Home Kit";
  } else if (
    /\b(portacabin|porta[\s-]*(cabin|home|room|office|studio|house|container|shop|cafe|clinic|washroom|toilet)|portable[\s-]*(cabin|office|site|room|house|home|studio|bunkhouse|washroom|toilet|classroom|clinic|guard|ablution)|demountable|jackleg|frp[\s-]*cabin|ms[\s-]*cabin|rooftop|terrace)\b/i.test(
      lower
    )
  ) {
    structureStyle = "ROOFTOP_PORTACABIN";
    styleDisplayName = /\b(rooftop|terrace)\b/i.test(lower)
      ? "Rooftop Terrace Portacabin & Steel Studio"
      : "Portable Steel Portacabin & Modular Cabin";
  } else if (/\badu|granny\s*flat|tiny|backyard|office\s*pod|garden\s*room\b/i.test(lower)) {
    structureStyle = "ADU_BACKYARD";
    styleDisplayName = "Prefab ADU, Tiny Home & Backyard Studio Pod";
  }

  // 3. Size, Bedrooms, Budget (handles "1000 sf", "3000+sq. ft", "1,000 sq ft", "600-sq-ft")
  const sqftMatch = lower.match(/(\d[\d,]{1,4})\s*\+?\s*-?\s*(?:sq\.?[\s-]*ft|sqft|square[\s-]*f(?:eet|oot)|sf\b)/i);
  const parsedSqFt = sqftMatch ? Number(sqftMatch[1].replace(/,/g, "")) : NaN;
  const sqFt =
    Number.isFinite(parsedSqFt) && parsedSqFt >= 40
      ? parsedSqFt
      : /\b40[\s-]*ft\b/i.test(lower)
      ? 320
      : /\b20[\s-]*ft\b/i.test(lower)
      ? 160
      : null;

  const bedMatch = lower.match(/(\d{1,3})[\s-]?(?:bed|bedroom|br|bhk)/i);
  const bedrooms = bedMatch ? Number(bedMatch[1]) : null;
  const bathMatch = lower.match(/(\d{1,3}(?:\.\d{1,2})?)[\s-]?(?:bath|bathroom|ba)/i);
  const bathrooms = bathMatch ? Number(bathMatch[1]) : null;

  let budgetCapUsd: number | null = null;
  const underDollar = lower.match(/under (?:\$ ?)?(\d{1,5}) ?k\b/i);
  if (underDollar) {
    budgetCapUsd = Number(underDollar[1]) * 1000;
  } else {
    const rawUnder = lower.match(/under (?:\$ ?)?(\d{4,6})\b/i);
    if (rawUnder) budgetCapUsd = Number(rawUnder[1]);
  }
  const isBudgetFocused =
    budgetCapUsd !== null ||
    /\b(cheap|affordable|low[\s-]*cost|budget|inexpensive|lowest[\s-]*cost|used|second[\s-]*hand|refurbished)\b/i.test(lower);

  const isHurricaneWind =
    /\bhurricane|wind|cyclone|storm|tornado\b/i.test(lower) ||
    Boolean(stateSpec && ["FL", "LA", "NC", "TX"].includes(stateSpec.abbr));
  const isColdSnow =
    /\bcold\s*climate|snow|winter|northern\b/i.test(lower) ||
    Boolean(stateSpec && ["CO", "MI", "WI", "MN", "VT", "MA", "OH", "PA", "ID", "NY"].includes(stateSpec.abbr));
  const isFireCoastal =
    /\bfire\s*resistant|wildfire|coastal\b/i.test(lower) ||
    Boolean(stateSpec && ["CA", "OR", "WA", "FL", "LA", "AU"].includes(stateSpec.abbr));
  const isLuxuryModern = /\bluxury|modern|contemporary|architectural|glass|custom|turnkey\b/i.test(lower);

  // 4. Intent & Comparison / Brand
  let inferredIntent: SeoIntentType = "GUIDE";
  if (/\b(vs|versus|compare|difference|pros|cons|disadvantages|problems|manufactured|stick built|traditional)\b/i.test(lower)) {
    inferredIntent = "COMPARISON";
  } else if (/\b(permit|zoning|code|approval|regulation|rules|hurricane|fire|load|insignia)\b/i.test(lower)) {
    inferredIntent = "PERMIT";
  } else if (/\b(loan|fha|mortgage|financing|finance|roi|tax|appraisal|resale|rent)\b/i.test(lower)) {
    inferredIntent = "FINANCE";
  } else if (/\b(cost|price|prices|pricing|under\s*\$?\d+|cheap|affordable|low\s*cost|budget|for\s*sale|buy|builder|builders|company|companies|distributors|manufacturers|dealers)\b/i.test(lower) || budgetCapUsd !== null) {
    inferredIntent = "COST";
  }

  let comparisonTarget: string | null = null;
  if (/\bmodular\b/i.test(lower) && /\bprefab\b/i.test(lower)) comparisonTarget = "HUD/IRC Modular vs Factory Prefab";
  else if (/\bmanufactured\b|\bmobile\b/i.test(lower)) comparisonTarget = "HUD Manufactured Homes vs IRC Modular Prefab";
  else if (/\bstick|traditional|site\s*built|conventional\b/i.test(lower)) comparisonTarget = "Factory Prefab vs Conventional Site-Built";

  let brandFocus: string | null = null;
  for (const [rx, label] of KNOWN_BRANDS) {
    if (rx.test(lower)) {
      brandFocus = label;
      break;
    }
  }

  let linkedPresetCode = "terrace-room";
  if (/\b(security|guard|toll|sentry)\b/i.test(lower)) linkedPresetCode = "security-guard-booth";
  else if (/\b(washroom|toilet|ablution|restroom)\b/i.test(lower)) linkedPresetCode = "portable-washroom-block";
  else if (/\b(bunkhouse|dormitory|worker|labour|labor)\b/i.test(lower)) linkedPresetCode = "worker-bunkhouse-40ft";
  else if (/\b(clinic|medical|health|pharmacy)\b/i.test(lower)) linkedPresetCode = "clinic-medical-pod";
  else if (/\b(classroom|school|training|tuition)\b/i.test(lower)) linkedPresetCode = "modular-classroom-double";
  else if (/\b(cafe|coffee|shop|kiosk|retail)\b/i.test(lower)) linkedPresetCode = "cafe-shop";
  else if (!/\b(rooftop|terrace)\b/i.test(lower) && /\b(site[\s-]*office|porta[\s-]*office|portable[\s-]*office|office[\s-]*cabin|portacabin|porta[\s-]*cabin)\b/i.test(lower)) {
    linkedPresetCode = "site-office-20x8";
  } else if (structureStyle === "CONTAINER") linkedPresetCode = "office-studio";
  else if (structureStyle === "MULTI_STORY" || (bedrooms !== null && bedrooms >= 2)) linkedPresetCode = "backyard-adu";
  else if (structureStyle === "ADU_BACKYARD") linkedPresetCode = "backyard-adu";

  return {
    keyword: kw,
    inferredGeo,
    inferredIntent,
    regionLabel,
    stateSpec,
    countryOrCityLabel,
    structureStyle,
    styleDisplayName,
    sqFt,
    bedrooms,
    bathrooms,
    budgetCapUsd,
    isBudgetFocused,
    isHurricaneWind,
    isColdSnow,
    isFireCoastal,
    isLuxuryModern,
    comparisonTarget,
    brandFocus,
    secondaryKeywords,
    linkedPresetCode,
  };
}

/** Formats honest keyword-specific sizing, regional engineering, and budget reality prose (no underscores!). */
export function buildProfileSpecificContextBlock(profile: KeywordProfile): {
  tldrSpecificLead: string;
  regionalChapterMarkdown: string;
  engineeringChapterMarkdown: string;
  budgetRealityMarkdown: string;
  secondaryKeywordsMarkdown: string;
} {
  const kwTitle = profile.keyword.replace(/\b\w/g, (c) => c.toUpperCase());
  const market = getGeoMarketProfile(profile.inferredGeo);

  const toGeoPrice = (usdAmount: number): number => {
    if (market.currency === "USD") return Math.round(usdAmount / 100) * 100;
    if (market.isIndia) {
      // Realistic India prefab fabrication scale vs US residential labor codes
      const inrApprox = (usdAmount / 6.4) / 0.0118;
      return Math.max(15000, Math.round(inrApprox / 5000) * 5000);
    }
    const converted = convertCurrency(usdAmount, "USD", market.currency);
    return Math.max(500, Math.round(converted / 100) * 100);
  };
  const fmt = (usdAmount: number) => formatGeoAmount(toGeoPrice(usdAmount), market.geoKey);

  // 1. Specific sizing & budget numbers tailored to exact query in native market currency
  const estSqFt = profile.sqFt || (profile.bedrooms ? profile.bedrooms * 380 + 250 : profile.structureStyle === "CONTAINER" ? 320 : 160);
  const lowUsd = Math.max(12000, Math.round((estSqFt * 115) / 1000) * 1000);
  const highUsd = Math.round((estSqFt * 215) / 1000) * 1000;
  const tldrBudgetNote = profile.budgetCapUsd
    ? `At an explicit budget ceiling under ${formatGeoAmount(profile.budgetCapUsd, market.geoKey)}, ${
        profile.budgetCapUsd <= 25000
          ? `only base structural shells, foldable container kits, or unplumbed backyard studio pods cover factory price alone, so budget an extra ${fmt(8000)}-${fmt(22000)} for site concrete, crane rigging, utility trenching, and local permit sign-offs.`
          : profile.budgetCapUsd <= 75000
          ? "buyers typically afford a finished 1-bedroom micro-home, single-wide ADU pod, or shell-only modular kit, keeping site utilities and foundation work closely itemized."
          : "full code-certified 1-3 bedroom modular dwellings with structural inspection seals are viable when transport distance, crane set, and foundation piers stay clearly item-separated."
      }`
    : `For an estimated ${estSqFt.toLocaleString("en-US")} sq ft ${profile.styleDisplayName.toLowerCase()} in ${profile.regionLabel}, realistic turnkey land-excluded budgets span ${fmt(lowUsd)}-${fmt(highUsd)}.`;

  const tldrSpecificLead = `${kwTitle} focuses specifically on ${profile.styleDisplayName}${
    profile.bedrooms ? ` (${profile.bedrooms} Bedroom${profile.bathrooms ? ` / ${profile.bathrooms} Bath` : ""} configuration)` : ""
  } tailored for ${profile.regionLabel}. ${tldrBudgetNote}`;

  // 2. State / Regional Code & Climate Chapter addition
  const regionalChapterMarkdown = profile.stateSpec
    ? `### State-Specific Engineering & Compliance (${profile.stateSpec.name} — ${profile.stateSpec.abbr})\n\n| Compliance Parameter | ${profile.stateSpec.name} Requirement & Field Note |\n| --- | --- |\n| **Energy & Climate Zone** | ${profile.stateSpec.climateZone} — verify continuous wall R-value & glazed Solar Heat Gain Coefficient (SHGC) before signing factory specs |\n| **Snow / Wind Design Load** | ${profile.stateSpec.snowOrWindSpec} |\n| **Modular Approval Authority** | ${profile.stateSpec.permitNote} |\n| **Recommended Foundation** | ${profile.stateSpec.foundationNote} |\n\nOrdering from a fabricator outside ${profile.stateSpec.name}? Confirm **in writing** that their factory carries an active state-reciprocal industrialized housing inspection seal for ${profile.stateSpec.name}—otherwise county building inspectors can block utility meter hookups upon delivery.`
    : `### Climate & Code Matching Across ${profile.regionLabel}\n\n- **Climate Envelope Match:** ${
        profile.isHurricaneWind
          ? "High-wind and hurricane corridors require heavy anchor straps, laminated impact glazing, and elevated corrosion-protected foundations."
          : profile.isColdSnow
          ? "Cold winter and alpine markets require minimum R-21/PUF-75mm walls, thermal-break frames, and steep 4:12–12:12 roof pitch snow capacity."
          : profile.isFireCoastal
          ? "Coastal and wildland-urban zones require non-combustible fiber-cement/steel cladding, stainless fasteners, and ember-baffled soffit vents."
          : "Verify your county/municipal IRC, Class E, NCC Class 1a, or IS 800 local snow/wind exposure map before committing factory drawings."
      }\n- **Factory Travel Radius Economics:** Wide-load modular sections and telescopic cranes cost heavily beyond 150–300 miles; shortlisting workshops inside or adjacent to ${profile.regionLabel} typically saves 12–22% on landed freight.`;

  // 3. Structure-Style Engineering & Honest Scope Check
  const engineeringMap: Record<KeywordProfile["structureStyle"], string> = {
    CONTAINER: "Shipping container homes require structural tube framing welded around cut door/window apertures, chemical rust stripping of marine Corten walls, and closed-cell spray/PUF cavity insulation to stop interior steel condensation dripping.",
    A_FRAME: "Steep-pitch prefab A-frame triangles shed heavy winter snow loads naturally without massive ridge beams, yet constrain upper loft standing width—verify loft guardrail heights, knee-wall storage cutouts, and triple-glazed gable wind bracing.",
    BARNDOMINIUM: "Prefab steel barndominiums clear wide column-free interior spans quickly using tapered steel portal frames + metal siding—always verify interior framed stud walls, closed-cell radiant insulation, and residential finish allowances separately from bare red-iron shell quotes.",
    CONCRETE: "Precast concrete panel prefab homes deliver superior thermal mass, Class A wildfire/termite resistance, and acoustic hush, yet demand far heavier flatbed haulage weights and high-tonnage crane pads than steel-framed modules.",
    STEEL_FRAME: "Cold-formed steel (CFS) and hollow RHS structural frames resist rot, termites, and high seismic shear without warping, provided continuous exterior foam thermal breaks prevent cold metal bridging condensation.",
    TIMBER_WOOD: "Engineered timber, glulam, and CLT prefab kits excel in biophilic aesthetics and warm cold-climate insulation—specify kiln-dried pressure-treated sill plates and breathable exterior rainscreen air gaps.",
    SIP_PANEL: "Structural Insulated Panels (OSB/MgO + rigid EPS/PUF core) lock structural load bearing and airtight insulation into single rapid-erect wall cassettes, cutting HVAC bills 35–50% vs sticky fiberglass-batt stud cavities.",
    DOME_QUONSET: "Arch Quonset huts and geodesic domes disperse omnidirectional hurricane wind and snow compression uniformly around curved shells, yet demand specialized curved flashing kits and custom interior cabinetry layouts.",
    EXPANDABLE_KIT: "Foldable hinged container kits and bolted knock-down flat-packs slash crane/shipping cube freight costs dramatically—inspect every hinge gasket, EPDM roof trough flashing, and multi-bolt site compression seal before rain exposure.",
    MULTI_STORY: "Two-story stacked prefab and triple-wide multi-section homes cross highways as oversized escorts, necessitating synchronized multi-crane lift days, precision inter-module mate-line lag bolting, and vertical plumbing stack couplings.",
    ROOFTOP_PORTACABIN: "Steel portacabins and portable modular units rely on RHS perimeter chassis rails, integrated forklift pockets, ISO corner castings, and PUF/Rockwool sandwich wall panels—for rooftop installs add engineered column-point load transfer, wind hold-down anchors, and a ventilated PUF-75mm + reflective canopy roof.",
    ADU_BACKYARD: "Detached prefab ADUs, granny flats, and backyard office pods bridge fast residential expansion without tearing up the main house—verify backyard gate width (12–14ft crane lane vs flat-pack panels) and utility subpanel trenching clearance.",
    MODULAR_RESIDENTIAL: "Modern factory-built IRC modular homes share identical local structural codes as conventional stick-built dwellings once craned onto permanent foundations, while compressing weather exposure and build timelines by 40–60%.",
  };

  const brandBlock = profile.brandFocus
    ? `\n\n### Objective Factory Benchmark Note (${profile.brandFocus})\n\nWhen researching marketed brands like **${profile.brandFocus}**, always compare **shipped shell price vs true site-installed turnkey total** separately: verify whether the advertised base number excludes foundation excavation, heavy boom crane hire, solar/HVAC hookup, utility trenching, sales tax, and multi-state freight mileage.`
    : "";

  const comparisonBlock = profile.comparisonTarget
    ? `\n\n### Architectural Difference Focus: ${profile.comparisonTarget}\n\nAlways distinguish **HUD-Code Manufactured Homes** (built on permanent steel I-beam chassis under federal preemption) from **IRC/State-Code Modular & Prefab Homes** (craned onto permanent concrete foundations meeting identical municipal codes as site-built homes—preserving conventional 30-year mortgage appraisals and resale equity).`
    : "";

  const engineeringChapterMarkdown = `### Architectural & Structural Reality for ${profile.styleDisplayName}\n\n${engineeringMap[profile.structureStyle]}${brandBlock}${comparisonBlock}`;

  // 4. Budget / SqFt Breakdown Table in native market currency
  const shellLow = Math.round(lowUsd * 0.62);
  const shellHigh = Math.round(highUsd * 0.66);
  const foundationEstLow = Math.round(estSqFt * 12);
  const foundationEstHigh = Math.round(estSqFt * 26);
  const utilityLow = profile.bedrooms ? 7500 : 2800;
  const utilityHigh = profile.bedrooms ? 19500 : 7500;

  const budgetRealityMarkdown = `### Size & Budget Allocation Benchmark (~${estSqFt.toLocaleString("en-US")} sq ft ${profile.bedrooms ? `/ ${profile.bedrooms} Bed` : ""} · ${market.currency})\n\n| Budget Category | Realistic ${market.currency} Estimate (Land Excluded) | Scope Covered |\n| --- | --- | --- |\n| **Factory Module / Kit** | ${fmt(shellLow)}–${fmt(shellHigh)} | Factory fabrication, structural framing, standard windows & pre-clad shell |\n| **Foundation / Site Prep** | ${fmt(foundationEstLow)}–${fmt(foundationEstHigh)} | Concrete piers, frost slab, or steel structural runners |\n| **Freight & Crane Rigging** | ${fmt(2200)}–${fmt(11500)}+ | Flatbed / wide-load delivery + boom crane lift |\n| **Utilities, Septic & Permits** | ${fmt(utilityLow)}–${fmt(utilityHigh)} | Electric mains trenching, HVAC, plumbing tie-in & municipal stamp |\n| **Estimated Turnkey Total** | **${fmt(lowUsd)}–${fmt(highUsd)}** | Realistic all-in comparison baseline across verified workshops |`;

  const cleanSecondary = profile.secondaryKeywords.filter((k) => k.trim().toLowerCase() !== profile.keyword.toLowerCase());
  const secondaryKeywordsMarkdown =
    cleanSecondary.length > 0
      ? `\n\n### Related Search Intents Covered in This Guide\n\nTo eliminate fragmented buyer guesswork, this technical resource consolidates data across closely related search terms: ${cleanSecondary.slice(0, 8).map((s) => `**${s}**`).join(", ")}.`
      : "";

  return {
    tldrSpecificLead,
    regionalChapterMarkdown,
    engineeringChapterMarkdown,
    budgetRealityMarkdown,
    secondaryKeywordsMarkdown,
  };
}

export function buildProfileSpecificFaqs(keyword: string, profile: KeywordProfile): SeoFaqItem[] {
  const kwTitle = keyword.replace(/\b\w/g, (c) => c.toUpperCase());
  const faqs: SeoFaqItem[] = [];

  if (profile.stateSpec) {
    faqs.push({
      cluster: "E. Permits & Zoning Codes",
      question: `Do prefab homes in ${profile.stateSpec.name} require a special state factory seal?`,
      answer: `${profile.stateSpec.permitNote}. Always ask your builder for their current ${profile.stateSpec.name} (${profile.stateSpec.abbr}) state modular seal number before paying a deposit.`,
    });
    faqs.push({
      cluster: "D. Terraces & Foundations",
      question: `What foundation is recommended for prefab homes in ${profile.stateSpec.name}?`,
      answer: `Under ${profile.stateSpec.climateZone} and local loads (${profile.stateSpec.snowOrWindSpec}), builders commonly pair the unit with ${profile.stateSpec.foundationNote}.`,
    });
  }

  if (profile.budgetCapUsd) {
    const market = getGeoMarketProfile(profile.inferredGeo);
    faqs.push({
      cluster: "C. Costs & Hidden Fees",
      question: `Can you really get ${keyword} turnkey within that budget cap?`,
      answer: `Verify whether advertised quotes under ${formatGeoAmount(profile.budgetCapUsd, market.geoKey)} cover factory shell/flat-pack kit pricing only or complete concrete piers, freight, crane hire, utility hookups, and ${market.taxLabel}—site work frequently adds 25–45% above bare shell rates.`,
    });
  }

  if (profile.sqFt || profile.bedrooms) {
    const dimLabel = profile.sqFt ? `${profile.sqFt.toLocaleString("en-US")} sq ft` : `${profile.bedrooms}-bedroom`;
    faqs.push({
      cluster: "A. General Basics",
      question: `How many transport modules does a ${dimLabel} ${profile.styleDisplayName.toLowerCase()} require?`,
      answer: `Modules ship cleanly up to ~12–14ft highway lane width per box: studio pods <=350 sq ft ship as one unit, whereas ${dimLabel} layouts ship either as multi-section mate-line boxes joined on site by crane or flat-pack wall cassettes.`,
    });
  }

  if (profile.comparisonTarget || profile.brandFocus) {
    faqs.push({
      cluster: "F. New vs 2nd-Hand Units",
      question: `How does ${kwTitle} compare on mortgage financing and long-term resale appraisal?`,
      answer: `Permanently anchored IRC/state-code modular dwellings appraise comparably to conventional stick-built homes for conventional/FHA mortgages, whereas unpermitted tiny pods or HUD chassis trailers typically finance via personal loans or chattel lenders.`,
    });
  }

  return faqs;
}
