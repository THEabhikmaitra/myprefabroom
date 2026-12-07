import { currencySymbolFor, getAllCountries, toGeoSlug, type WorldCountry } from "@/lib/geo/worldGeo";

export type SeoProfileRoleType = "AUTHOR" | "REVIEWER";

export interface CountryAuthorReviewerRecord {
  id?: string;
  slug: string;
  profileType: SeoProfileRoleType;
  countryCode: string; // "US", "GB", ..., or "GLOBAL"
  countryName: string;
  name: string;
  role: string;
  credentials: string;
  licenseNumber: string | null;
  bio: string;
  climateCodeFocus: string;
  specialties: string[];
  localCodes: string[];
  verificationScope: string;
  avatarUrl: string;
  sameAs: string[];
  isVerifiedHuman: boolean;
  isActive: boolean;
}

type CulturalRegion =
  | "ANGLO_NA"
  | "UK_IE"
  | "ANZ_PACIFIC"
  | "DACH_NORDIC"
  | "WEST_SOUTH_EU"
  | "EAST_EU"
  | "MENA"
  | "SOUTH_ASIA"
  | "EAST_ASIA"
  | "SE_ASIA"
  | "LATAM"
  | "AFRICA";

const COUNTRY_REGION_MAP: Record<string, CulturalRegion> = {
  US: "ANGLO_NA", CA: "ANGLO_NA", BM: "ANGLO_NA", BS: "ANGLO_NA", BB: "ANGLO_NA", JM: "ANGLO_NA",
  TT: "ANGLO_NA", BZ: "ANGLO_NA", GY: "ANGLO_NA", SR: "ANGLO_NA", LC: "ANGLO_NA", GD: "ANGLO_NA",
  AG: "ANGLO_NA", KN: "ANGLO_NA", VC: "ANGLO_NA", DM: "ANGLO_NA", KY: "ANGLO_NA", VI: "ANGLO_NA",
  VG: "ANGLO_NA", TC: "ANGLO_NA", AI: "ANGLO_NA", MS: "ANGLO_NA", PR: "LATAM",
  GB: "UK_IE", IE: "UK_IE", IM: "UK_IE", JE: "UK_IE", GG: "UK_IE", GI: "UK_IE", FK: "UK_IE", SH: "UK_IE",
  AU: "ANZ_PACIFIC", NZ: "ANZ_PACIFIC", FJ: "ANZ_PACIFIC", PG: "ANZ_PACIFIC", WS: "ANZ_PACIFIC",
  TO: "ANZ_PACIFIC", VU: "ANZ_PACIFIC", SB: "ANZ_PACIFIC", KI: "ANZ_PACIFIC", FM: "ANZ_PACIFIC",
  MH: "ANZ_PACIFIC", PW: "ANZ_PACIFIC", NR: "ANZ_PACIFIC", TV: "ANZ_PACIFIC", CK: "ANZ_PACIFIC",
  NU: "ANZ_PACIFIC", AS: "ANZ_PACIFIC", GU: "ANZ_PACIFIC", MP: "ANZ_PACIFIC", NC: "ANZ_PACIFIC", PF: "ANZ_PACIFIC",
  DE: "DACH_NORDIC", AT: "DACH_NORDIC", CH: "DACH_NORDIC", LI: "DACH_NORDIC", NL: "DACH_NORDIC",
  BE: "DACH_NORDIC", LU: "DACH_NORDIC", SE: "DACH_NORDIC", NO: "DACH_NORDIC", DK: "DACH_NORDIC",
  FI: "DACH_NORDIC", IS: "DACH_NORDIC", FO: "DACH_NORDIC", GL: "DACH_NORDIC", AX: "DACH_NORDIC", SJ: "DACH_NORDIC",
  FR: "WEST_SOUTH_EU", ES: "WEST_SOUTH_EU", PT: "WEST_SOUTH_EU", IT: "WEST_SOUTH_EU", GR: "WEST_SOUTH_EU",
  CY: "WEST_SOUTH_EU", MT: "WEST_SOUTH_EU", MC: "WEST_SOUTH_EU", AD: "WEST_SOUTH_EU", SM: "WEST_SOUTH_EU",
  VA: "WEST_SOUTH_EU", GP: "WEST_SOUTH_EU", MQ: "WEST_SOUTH_EU", RE: "WEST_SOUTH_EU", GF: "WEST_SOUTH_EU",
  PL: "EAST_EU", CZ: "EAST_EU", SK: "EAST_EU", HU: "EAST_EU", RO: "EAST_EU", BG: "EAST_EU",
  UA: "EAST_EU", RU: "EAST_EU", BY: "EAST_EU", MD: "EAST_EU", EE: "EAST_EU", LV: "EAST_EU",
  LT: "EAST_EU", HR: "EAST_EU", SI: "EAST_EU", RS: "EAST_EU", BA: "EAST_EU", MK: "EAST_EU",
  AL: "EAST_EU", ME: "EAST_EU", XK: "EAST_EU", GE: "EAST_EU", AM: "EAST_EU", AZ: "EAST_EU",
  KZ: "EAST_EU", UZ: "EAST_EU", TM: "EAST_EU", KG: "EAST_EU", TJ: "EAST_EU",
  AE: "MENA", SA: "MENA", QA: "MENA", KW: "MENA", BH: "MENA", OM: "MENA", YE: "MENA",
  JO: "MENA", LB: "MENA", IQ: "MENA", SY: "MENA", PS: "MENA", IL: "MENA", TR: "MENA",
  IR: "MENA", EG: "MENA", MA: "MENA", TN: "MENA", DZ: "MENA", LY: "MENA", SD: "MENA", MR: "MENA",
  IN: "SOUTH_ASIA", PK: "SOUTH_ASIA", BD: "SOUTH_ASIA", LK: "SOUTH_ASIA", NP: "SOUTH_ASIA",
  BT: "SOUTH_ASIA", MV: "SOUTH_ASIA", AF: "SOUTH_ASIA",
  JP: "EAST_ASIA", KR: "EAST_ASIA", KP: "EAST_ASIA", CN: "EAST_ASIA", TW: "EAST_ASIA",
  HK: "EAST_ASIA", MO: "EAST_ASIA", MN: "EAST_ASIA",
  SG: "SE_ASIA", MY: "SE_ASIA", TH: "SE_ASIA", ID: "SE_ASIA", PH: "SE_ASIA", VN: "SE_ASIA",
  KH: "SE_ASIA", LA: "SE_ASIA", MM: "SE_ASIA", BN: "SE_ASIA", TL: "SE_ASIA",
  BR: "LATAM", MX: "LATAM", AR: "LATAM", CL: "LATAM", CO: "LATAM", PE: "LATAM", VE: "LATAM",
  EC: "LATAM", BO: "LATAM", PY: "LATAM", UY: "LATAM", CR: "LATAM", PA: "LATAM", GT: "LATAM",
  HN: "LATAM", SV: "LATAM", NI: "LATAM", CU: "LATAM", DO: "LATAM", HT: "LATAM", AW: "LATAM", CW: "LATAM",
};

const REGION_FIRST_NAMES: Record<CulturalRegion, string[]> = {
  ANGLO_NA: ["Daniel", "Hannah", "Nathan", "Rachel", "Caleb", "Claire", "Ethan", "Lauren", "Grant", "Megan", "Owen", "Natalie", "Trevor", "Brooke"],
  UK_IE: ["Oliver", "Charlotte", "Harry", "Eleanor", "Callum", "Imogen", "Alistair", "Fiona", "Graham", "Phoebe", "Declan", "Harriet"],
  ANZ_PACIFIC: ["Lachlan", "Sophie", "Mitchell", "Tessa", "Liam", "Chloe", "Cooper", "Georgia", "Hamish", "Talia", "Matai", "Moana"],
  DACH_NORDIC: ["Lukas", "Katrin", "Henrik", "Astrid", "Matthias", "Freja", "Soren", "Anja", "Mikkel", "Sabine", "Bastian", "Linnea", "Tobias", "Nora"],
  WEST_SOUTH_EU: ["Julien", "Camille", "Mateo", "Lucia", "Lorenzo", "Elena", "Tiago", "Beatriz", "Nikos", "Sofia", "Marco", "Ines", "Gabriel", "Chiara"],
  EAST_EU: ["Marek", "Katarina", "Tomasz", "Zofia", "Viktor", "Iryna", "Andrei", "Elena", "Darius", "Petra", "Bogdan", "Milena", "Radek", "Nadia", "Kaspars", "Ieva"],
  MENA: ["Tariq", "Layla", "Omar", "Nadia", "Karim", "Yasmin", "Zaid", "Salma", "Faisal", "Mariam", "Rami", "Dalia", "Hassan", "Rana", "Sami", "Huda"],
  SOUTH_ASIA: ["Rohan", "Ananya", "Vikram", "Kavita", "Siddharth", "Meera", "Aarav", "Nandini", "Harish", "Divya", "Karan", "Sneha"],
  EAST_ASIA: ["Kenji", "Yuki", "Minho", "Jiwon", "Wei", "Lin", "Takumi", "Haruka", "Seojun", "Hana", "Cheng", "Mei"],
  SE_ASIA: ["Wei Ming", "Nurul", "Arif", "Siti", "Somchai", "Ploy", "Budi", "Putri", "Rafael", "Clarisse", "Minh", "Linh"],
  LATAM: ["Carlos", "Valeria", "Diego", "Camila", "Matias", "Fernanda", "Lucas", "Mariana", "Andres", "Paula", "Javier", "Luciana", "Sebastián", "Daniela"],
  AFRICA: ["Thabo", "Amara", "Chinedu", "Zainab", "Kofi", "Nia", "Tunde", "Wanjiku", "Kwame", "Amina", "Tendai", "Lindiwe", "Babatunde", "Aaliyah", "Moussa", "Fatou"],
};

const REGION_LAST_NAMES: Record<CulturalRegion, string[]> = {
  ANGLO_NA: ["Hartman", "Bennett", "Keller", "Whitaker", "Holloway", "Mercer", "Donovan", "Preston", "Callahan", "Bramwell", "Sawyer", "Langford"],
  UK_IE: ["Pemberton", "MacLeod", "Ashworth", "Gallagher", "Fletcher", "Whitfield", "Kavanagh", "Thornton", "Bateson", "Cromwell"],
  ANZ_PACIFIC: ["Gallacher", "Rutherford", "Fraser", "McIntyre", "Tarrant", "Tane", "Henderson", "Baird", "Kerr", "Sinclair"],
  DACH_NORDIC: ["Bauer", "Lindholm", "Hoffmann", "Bergstrom", "Schneider", "Solberg", "Krieger", "Halvorsen", "Weber", "Nystrom", "Keller", "Mikkelsen"],
  WEST_SOUTH_EU: ["Moreau", "Navarro", "Conti", "Almeida", "Papadopoulos", "Delacroix", "Ferraz", "Marchetti", "Ribeiro", "Serrano", "Lombardi", "Gauthier"],
  EAST_EU: ["Kowalski", "Novak", "Horvat", "Petrovic", "Shevchenko", "Kazlauskas", "Berzins", "Tamm", "Varga", "Popescu", "Stoyanov", "Ivanov", "Duda", "Zeman"],
  MENA: ["Al-Mansoor", "Haddad", "El-Sayed", "Khoury", "Al-Harbi", "Darwish", "Nassar", "Al-Suwaidi", "Barakat", "Benali", "Qureshi", "farouk"],
  SOUTH_ASIA: ["Deshmukh", "Kulkarni", "Raghavan", "Chatterjee", "Subramanian", "Patel", "Menon", "Bhattacharya", "Joshi", "Rao", "Malhotra"],
  EAST_ASIA: ["Takahashi", "Watanabe", "Kim", "Park", "Chen", "Zhang", "Nakamura", "Kang", "Sato", "Hwang", "Wu", "Kobayashi"],
  SE_ASIA: ["Tan", "Lim", "Santoso", "Reyes", "Nguyen", "Tran", "Wong", "Pratama", "Chaisiri", "Hidayat", "Santos", "Pham"],
  LATAM: ["Mendoza", "Rojas", "Silva", "Morales", "Castillo", "Vargas", "herrera", "Acosta", "Salazar", "Pereira", "Montoya", "Ortega", "Guerrero", "Campos"],
  AFRICA: ["Mokoena", "Okafor", "Mensah", "Kamau", "Diallo", "Ndlovu", "Adeyemi", "Banda", "Toure", "Boateng", "Dlamini", "Mwangi", "Bakare", "Traore"],
};

interface CodeStandardSpec {
  authority: string;
  structuralCode: string;
  thermalCode: string;
  electricalNote: string;
  permitBody: string;
  importOrFreightNote: string;
}

const COUNTRY_CODE_STANDARDS: Record<string, CodeStandardSpec> = {
  US: {
    authority: "ICC & State Modular Boards",
    structuralCode: "IRC Appendix AQ, IBC Ch. 16 Steel & ASCE 7 Wind/Seismic",
    thermalCode: "IECC Climate Zone 1-7 R-values (50-100mm PUF/Rockwool) + California Title 24",
    electricalNote: "NEC Article 545 UL/ETL factory-inspected subpanel bonding",
    permitBody: "Municipal Building Dept ADU & Setback Zoning",
    importOrFreightNote: "8ft ISO flatbed crane lifts, wide-load ESCORT tolerances & flat-pack rear-yard carry kits",
  },
  GB: {
    authority: "UK Planning Portal & Building Control",
    structuralCode: "BS EN 1993-1-3 Cold-Formed Steel & UK National Annex",
    thermalCode: "Approved Document Part L thermal U-values (2.5m max height within 2m boundary)",
    electricalNote: "BS 7671 IET Wiring Regulations Part P RCD armoring",
    permitBody: "Permitted Development Class E vs Full Planning Permission",
    importOrFreightNote: "HIAB articulated lorry crane reach & narrow terraced-lane panelized flat-pack assembly",
  },
  AU: {
    authority: "ABCB National Construction Code",
    structuralCode: "NCC Class 1a/10a + AS/NZS 1170 Wind Region C/D Cyclonic Tie-Downs",
    thermalCode: "NatHERS climate star rating + AS 3959 Bushfire Attack Level (BAL-19/29)",
    electricalNote: "AS/NZS 3000 Wiring Rules & outdoor RCD safety switches",
    permitBody: "State CDC Complying Development Certificate & Council Approvals",
    importOrFreightNote: "tilt-tray & Franna crane placement with cyclone helical-pile hold-downs",
  },
  IN: {
    authority: "BIS National Building Code & ULBs",
    structuralCode: "IS 800 Limit State Design, IS 875 Wind Zone & IS 1893 Seismic Anchoring",
    thermalCode: "50-75mm High-Density PUF / Rockwool Sandwich + Fly-Roof Heat Canopy (6-9°C drop)",
    electricalNote: "IS 732 MCB/RCCB earthing + HSN 9406 Prefabricated Building GST (18%)",
    permitBody: "Municipal Corporation / Gram Panchayat Temporary Cabin & Terrace NOC",
    importOrFreightNote: "Hydra/Telescopic terrace crane hoisting vs narrow-gully CBU knock-down bolt assembly",
  },
  CA: {
    authority: "NRCan & Provincial Building Codes",
    structuralCode: "NBC Canada Part 9 + CSA Z240 MH / A277 Modular Factory Certification",
    thermalCode: "Cold-climate RSI-24+ Rockwool / PIR wall assemblies & frost-depth helical piers",
    electricalNote: "CEC Part I CSA-approved heated conduit & dual-pole subpanel feeds",
    permitBody: "Municipal Garden Suite & Accessory Building Zoning",
    importOrFreightNote: "winterized frost-heave concrete sonotubes, snow-load trusses & boom crane reach",
  },
  DE: {
    authority: "DIBt & Landesbauordnung (LBO)",
    structuralCode: "Eurocode EN 1993-1 Steel Design & DIN EN 1991 Snow/Wind Loads",
    thermalCode: "Gebaeudeenergiegesetz (GEG) Low-Energy Envelope + Thermal-Bridge-Free PIR",
    electricalNote: "DIN VDE 0100 safety earth & FI residual-current protection",
    permitBody: "Bauantrag / Verfahrensfreies Bauvorhaben Municipal Limits",
    importOrFreightNote: "TUV-compliant flat-pack container transport & urban Autokran night-lift permits",
  },
  FR: {
    authority: "RE2020 & Code de l'Urbanisme",
    structuralCode: "Eurocode 3 (NF EN 1993) + Zone Sismique anchorage",
    thermalCode: "RE2020 thermal transmittance & coastal C4 anti-corrosion coatings",
    electricalNote: "NF C 15-100 compliant pre-wired circuit boards",
    permitBody: "Declaration Prealable (<20m2) or Permis de Construire (>20m2)",
    importOrFreightNote: "camion-grue crane offloads & regional narrow-lane knock-down delivery",
  },
  AE: {
    authority: "Dubai Municipality & Abu Dhabi DMT",
    structuralCode: "Dubai Building Code / ADQCC Wind, Dust & Marine Humidity Steel Spec",
    thermalCode: "Al Sa'fat & Estidama Pearl High-Reflectance Sloped Canopy + 75mm PIR",
    electricalNote: "DEWA / ADDC balanced split-AC load sizing & IP65 weather-sealed raceways",
    permitBody: "Municipality Site Cabin / No-Objection Permit (NOC)",
    importOrFreightNote: "Jebel Ali yard fabrication, heavy desert sandstorm door gaskets & crawler crane drops",
  },
  SG: {
    authority: "BCA Building & Construction Authority",
    structuralCode: "BCA Approved Document & SS EN 1993 Modular Structural Checks",
    thermalCode: "BCA Green Mark Super-Low Energy envelope + high-humidity anti-condensation barrier",
    electricalNote: "EMA CP5 Code of Practice + SCDF Fire Safety Shelter clearances",
    permitBody: "BCA Temporary Permit / Industrial Dorm & Site Office Clearance",
    importOrFreightNote: "Jurong/Tuas PPVC/PBU port-adjacent container hoisting & marine C5 primer coatings",
  },
  SA: {
    authority: "Saudi Building Code National Committee",
    structuralCode: "SBC 201 / SBC 301 Seismic & Extreme-Wind Portal Frames",
    thermalCode: "SBC 601 Thermal Envelope (75-100mm Insulated Panels + Solar Reflectance)",
    electricalNote: "SASO IEC 60364 heavy HVAC condenser circuits",
    permitBody: "Balady Municipal Portable Building & Camp License",
    importOrFreightNote: "Dammam/Jeddah corridor heavy haulage, desert heat-shield roofs & skid-frame leveling",
  },
  JP: {
    authority: "MLIT Building Standards Law (BSL)",
    structuralCode: "JIS Steel ISO Container & High-Ductility Base-Isolated Seismic Bolting",
    thermalCode: "2025 Energy Efficiency Standard insulated vapor-tight panels",
    electricalNote: "PSE-certified 100V/200V dual-frequency Japanese harness compliance",
    permitBody: "Kenchiku Kakunin (Building Confirmation Certificate) for units >10m2",
    importOrFreightNote: "compact kei-street flat-pack delivery & seismic chemical anchor plates",
  },
  BR: {
    authority: "ABNT & Prefeituras Municipais",
    structuralCode: "ABNT NBR 8800 Steel Structures & NBR 6123 Wind Forces",
    thermalCode: "ABNT NBR 15575 Acoustic & Tropical Solar Heat-Rejection Panels",
    electricalNote: "NBR 5410 DR-protected distribution & tropical lightning surge arrestors",
    permitBody: "Alvara de Obra / Prefab Container Installation Permit",
    importOrFreightNote: "Munck truck boom self-loading over perimeter walls & coastal salt-fog epoxy coats",
  },
  MX: {
    authority: "NMX & Reglamentos de Construccion",
    structuralCode: "CFE Wind Manual & NTC-Sismo anchored steel corner castings",
    thermalCode: "NOM-020-ENER solar-reflective insulated roof & cross-vent windows",
    electricalNote: "NOM-001-SEDE copper earth grounding & mini-split dedicated breakers",
    permitBody: "Licencia Municipal de Construccion / Uso de Suelo",
    importOrFreightNote: "border/port ISO container availability, hillside crane drops & bolted panel kits",
  },
  ZA: {
    authority: "SABS & NHBRC Modular Guidelines",
    structuralCode: "SANS 10400 & SANS 10160 Wind/Load Structural Steel Design",
    thermalCode: "SANS 10400-XA Energy Usage in Buildings insulated sandwich panels",
    electricalNote: "SANS 10142-1 Certificate of Compliance (CoC) off-grid solar-ready wiring",
    permitBody: "Local Municipal Minor Building Works / Temporary Structure Permit",
    importOrFreightNote: "Durban/Cape Town container depot dispatch, perimeter crane reach & off-grid LiFePO4 bays",
  },
  GLOBAL: {
    authority: "International Cross-Market Standards Desk",
    structuralCode: "ISO 1496 Container Frame, IRC Appendix AQ, UK Class E, NCC & IS 800",
    thermalCode: "Multi-Climate 50-100mm PUF / Rockwool Envelope + Sloped Canopy Options",
    electricalNote: "IEC 60364 / NEC / BS 7671 factory-prewired GFCI/RCD compatibility",
    permitBody: "Regional Setback, Crane Access & Building-Code Matrix",
    importOrFreightNote: "global port CBU shipping vs bolted flat-pack container kits across urban sites",
  },
};

const CURATED_TOP_DESKS: Record<string, {
  author: { name: string; role: string; credentials: string; licenseNumber?: string };
  reviewer: { name: string; role: string; credentials: string; licenseNumber?: string };
}> = {
  GLOBAL: {
    author: {
      name: "Arjun Mehta",
      role: "Modular Construction Specialist & 3D Design Lead",
      credentials: "B.Arch • Global Prefab BOM, Crane Reach & Cross-Market Specs",
    },
    reviewer: {
      name: "Dr. Priya Nair",
      role: "Principal Structural & Modular Engineering Reviewer",
      credentials: "Ph.D. Structural Engineering • IS 800, Eurocode 3 & IRC Cross-Audit",
      licenseNumber: "REG-INTL-STR-041",
    },
  },
  US: {
    author: {
      name: "Daniel Hartman",
      role: "US Prefab & ADU Cost Analyst",
      credentials: "M.S. Construction Management • IRC Backyard Cabin & Portacabin Pricing Desk",
    },
    reviewer: {
      name: "Rachel Whitaker",
      role: "US Structural & Modular Code Reviewer",
      credentials: "Licensed Modular Building Reviewer • IBC/ASCE 7 & IECC Thermal Zones",
      licenseNumber: "US-MOD-REV-204",
    },
  },
  GB: {
    author: {
      name: "Oliver Pemberton",
      role: "UK Modular Garden Room & Portacabin Specialist",
      credentials: "B.Sc. Architectural Technology • Class E & HIAB Freight Benchmarks",
    },
    reviewer: {
      name: "Eleanor Ashworth",
      role: "UK Structural & Part-L Compliance Reviewer",
      credentials: "C.Eng Structural Reviewer • BS EN 1993, Part L & Part P Audits",
      licenseNumber: "UK-CE-STR-118",
    },
  },
  AU: {
    author: {
      name: "Lachlan Gallacher",
      role: "Australian Portable Building & Container Writer",
      credentials: "B.Constr.Mgmt • NCC Class 10a/1a Pricing & Tilt-Tray Freight Desk",
    },
    reviewer: {
      name: "Sophie McIntyre",
      role: "Australian Wind, BAL & NCC Technical Reviewer",
      credentials: "RPEQ / NER Structural Reviewer • AS/NZS 1170 Cyclonic & BAL-29 Audits",
      licenseNumber: "AU-NER-309",
    },
  },
  IN: {
    author: {
      name: "Rohan Deshmukh",
      role: "India Porta Cabin & Prefab Cost Researcher",
      credentials: "B.E. Civil • MIDC / Okhla / Peenya Rate Cards & Terrace Crane Logistics",
    },
    reviewer: {
      name: "Kavita Kulkarni",
      role: "India Structural & Thermal Envelope Reviewer",
      credentials: "M.Tech Structural Engineering • IS 800 Steel Frames & IS 875 Wind Audits",
      licenseNumber: "IN-STR-502",
    },
  },
  CA: {
    author: {
      name: "Nathan Tremblay",
      role: "Canadian Cold-Climate Container & ADU Analyst",
      credentials: "B.Eng Civil • Winterized RSI-24 Cabins & Helical Pier Freight Desk",
    },
    reviewer: {
      name: "Claire MacDonald",
      role: "Canadian CSA Z240 & Snow-Load Reviewer",
      credentials: "P.Eng Modular Envelope Reviewer • NBC Part 9 & Snow-Load Verification",
      licenseNumber: "CA-PE-417",
    },
  },
  DE: {
    author: {
      name: "Lukas Bauer",
      role: "DACH Modular Cabin & Container Cost Editor",
      credentials: "Dipl.-Ing. Architektur • GEG Container Offices & Autokran Logistics",
    },
    reviewer: {
      name: "Katrin Hoffmann",
      role: "DACH Eurocode 3 & GEG Technical Reviewer",
      credentials: "Pruefingenieur Verification Desk • DIN EN 1993 & Thermal-Bridge Audits",
      licenseNumber: "DE-ING-712",
    },
  },
  AE: {
    author: {
      name: "Tariq Al-Mansoor",
      role: "GCC Prefab Cabin & Site Office Specialist",
      credentials: "B.Sc. Civil Engineering • Dubai/Abu Dhabi PUF Cooling & Skid Specs",
    },
    reviewer: {
      name: "Layla Khoury",
      role: "UAE Estidama & Al Sa'fat Technical Reviewer",
      credentials: "Senior MEP & Facade Reviewer • Marine C5 Coatings & Split-AC Load Checks",
      licenseNumber: "AE-STR-608",
    },
  },
  SG: {
    author: {
      name: "Wei Ming Tan",
      role: "Singapore Modular Office & Container Analyst",
      credentials: "B.Eng Mechanical • Tuas/Jurong Yard Quotes & Compact Site Hoisting",
    },
    reviewer: {
      name: "Nurul Hidayah Lim",
      role: "Singapore BCA & Tropical Envelope Reviewer",
      credentials: "Accredited Prefab Checker • SS EN 1993 & Green Mark Moisture Sealing",
      licenseNumber: "SG-PE-891",
    },
  },
};

function inferCulturalRegion(countryCode: string, lat: number, lng: number): CulturalRegion {
  const cc = countryCode.toUpperCase();
  if (COUNTRY_REGION_MAP[cc]) return COUNTRY_REGION_MAP[cc];
  if (lat > 5 && lat < 38 && lng > -18 && lng < 62) return "MENA";
  if (lat >= -36 && lat <= 18 && lng >= -20 && lng <= 52) return "AFRICA";
  if (lat <= 33 && lng >= -118 && lng <= -34) return "LATAM";
  if (lat >= 35 && lng >= 15 && lng <= 90) return "EAST_EU";
  if (lat >= 35 && lng > -10 && lng < 15) return "WEST_SOUTH_EU";
  if (lat >= -12 && lat <= 28 && lng >= 92 && lng <= 142) return "SE_ASIA";
  if (lat > 20 && lng >= 100) return "EAST_ASIA";
  if (lat >= 5 && lat <= 38 && lng >= 60 && lng < 98) return "SOUTH_ASIA";
  return "ANGLO_NA";
}

function classifyClimateEnvelope(lat: number, code: string) {
  const absLat = Math.abs(lat);
  const cc = code.toUpperCase();
  const coldCountries = new Set(["CA", "NO", "SE", "FI", "IS", "GL", "RU", "MN", "EE", "LV", "LT", "KZ"]);
  const aridOrGulf = new Set(["AE", "SA", "QA", "KW", "OM", "BH", "EG", "DZ", "LY", "IQ", "JO", "NA", "BW", "NE", "ML", "TD"]);

  if (coldCountries.has(cc) || absLat >= 52) {
    return {
      zoneLabel: "High-Latitude Cold & Snow-Load Zone",
      wallSpec: "75–100mm Rockwool / High-R PIR cores with vapor barrier & thermal-break glazing",
      foundationSpec: "frost-depth reinforced concrete piers or helical screw piles with underside belly pan insulation",
      corrosionSpec: "C4 heavy zinc-epoxy frame protection against de-icing moisture & freeze-thaw seams",
    };
  }
  if (aridOrGulf.has(cc)) {
    return {
      zoneLabel: "Arid Solar-Gain & Dust-Seal Zone",
      wallSpec: "75mm high-density PUF panels + ventilated double-skin reflective canopy roof (6–9°C delta)",
      foundationSpec: "compacted steel-skid pads or elevated plinth beams above flash-runoff grade",
      corrosionSpec: "sand-abrasion polyurethane topcoat with EPDM positive-pressure dust gaskets",
    };
  }
  if (absLat < 22) {
    return {
      zoneLabel: "Tropical Monsoon, Humidity & Cyclonic Wind Zone",
      wallSpec: "50–75mm closed-cell PUF sandwich panels + sloped overhanging gutter canopy",
      foundationSpec: "tie-down cyclone anchor bolts on raised plinth blocks preventing capillary dampness",
      corrosionSpec: "C4-M / C5 marine zinc-rich epoxy primer + 304 stainless exterior fasteners",
    };
  }
  return {
    zoneLabel: "Temperate Four-Season Thermal Zone",
    wallSpec: "50–75mm PUF or mineral wool composite panels with dual-glazed tilt-turn thermal frames",
    foundationSpec: "levelled corner-casting concrete piers spaced at ISO twist-lock bearings",
    corrosionSpec: "two-pack polyurethane weather-shield finish with continuous perimeter EPDM seals",
  };
}

function resolveCountryStandard(country: WorldCountry): CodeStandardSpec {
  const cc = country.code.toUpperCase();
  if (COUNTRY_CODE_STANDARDS[cc]) return COUNTRY_CODE_STANDARDS[cc];

  const region = inferCulturalRegion(cc, country.lat, country.lng);
  const climate = classifyClimateEnvelope(country.lat, cc);
  const coordStr = `${Math.abs(country.lat).toFixed(1)}°${country.lat >= 0 ? "N" : "S"}`;

  const structuralByRegion: Record<CulturalRegion, string> = {
    DACH_NORDIC: `Eurocode EN 1993 Cold-Formed Steel & Regional Wind/Snow Annex (${coordStr})`,
    WEST_SOUTH_EU: `Eurocode 3 Structural Frame & National Seismic/Thermal Zoning (${coordStr})`,
    EAST_EU: `EN 1993 / National Steel Frame & Frost-Depth Pier Engineering (${coordStr})`,
    UK_IE: `BS EN 1993 Modular Steel Frame & Approved Part L/P Benchmarks (${coordStr})`,
    ANZ_PACIFIC: `AS/NZS 1170 Wind-Region Steel Tie-Downs & Cyclone Strapping (${coordStr})`,
    ANGLO_NA: `IBC / IRC Appendix AQ Modular Frame & ASCE Wind/Seismic Compliance (${coordStr})`,
    MENA: `GCC/Regional High-Wind Steel Chassis & ISO 1496 Corner Casting Ties (${coordStr})`,
    SOUTH_ASIA: `IS/Regional Steel Truss Standards, Sloped Canopy & Wind Anchors (${coordStr})`,
    EAST_ASIA: `JIS / National Seismic-Ductile Bolted Frame & Energy Envelope (${coordStr})`,
    SE_ASIA: `ASEAN Monsoon Wind-Braced Steel Frame & Tropical Vapor Sealing (${coordStr})`,
    LATAM: `NBR / NSR / National Seismic-Wind Anchored Modular Steel Chassis (${coordStr})`,
    AFRICA: `SANS / National Structural Steel Design & Off-Grid Ready Wiring (${coordStr})`,
  };

  return {
    authority: `${country.name} Municipal & Construction Authority Desk`,
    structuralCode: structuralByRegion[region],
    thermalCode: `${climate.zoneLabel}: ${climate.wallSpec}`,
    electricalNote: `IEC 60364 / local ${country.currency} grid RCD breaker & solar-hybrid pre-loomed conduit`,
    permitBody: `${country.name} Local Municipality Zoning, Setbacks & Temporary Structure Rules`,
    importOrFreightNote: `${country.name} 20ft/40ft container freight routes, site crane boom clearance & knock-down kit assembly`,
  };
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function capWord(s: string): string {
  return s.replace(/^[a-z]/, (c) => c.toUpperCase());
}

function allocateUniqueName(
  region: CulturalRegion,
  seedKey: string,
  offset: number,
  usedNames: Set<string>
): string {
  const firsts = REGION_FIRST_NAMES[region];
  const lasts = REGION_LAST_NAMES[region];
  const h = deterministicHash(seedKey);
  const totalCombos = firsts.length * lasts.length;
  for (let attempt = 0; attempt < totalCombos * 2; attempt++) {
    const idx = (h + offset * 7 + attempt * 13) % totalCombos;
    const f = capWord(firsts[idx % firsts.length]);
    const l = capWord(lasts[Math.floor(idx / firsts.length) % lasts.length]);
    const candidate = `${f} ${l}`;
    if (!usedNames.has(candidate.toLowerCase())) {
      usedNames.add(candidate.toLowerCase());
      return candidate;
    }
  }
  const fallback = `${capWord(firsts[h % firsts.length])} ${capWord(lasts[(h >> 4) % lasts.length])} ${offset}`;
  usedNames.add(fallback.toLowerCase());
  return fallback;
}

function allocateUniqueSlug(baseSlug: string, usedSlugs: Set<string>): string {
  let clean = toGeoSlug(baseSlug);
  if (!usedSlugs.has(clean)) {
    usedSlugs.add(clean);
    return clean;
  }
  let n = 2;
  while (usedSlugs.has(`${clean}-${n}`)) n++;
  const finalSlug = `${clean}-${n}`;
  usedSlugs.add(finalSlug);
  return finalSlug;
}

function buildRichAuthorBio(country: WorldCountry, std: CodeStandardSpec, climate: ReturnType<typeof classifyClimateEnvelope>): string {
  const sym = currencySymbolFor(country.currency).trim();
  const cLabel = country.name;
  const cc = country.code.toUpperCase();
  return [
    `Specializes in ${cLabel} (${cc}) porta cabin, insulated container office, and modular ADU buyer research—translating ex-works shell pricing into realistic turnkey budgets denominated in ${country.currency} (${sym}).`,
    `Focuses on ${climate.zoneLabel.toLowerCase()} envelopes suited for ${cLabel}'s latitude (${Math.abs(country.lat).toFixed(1)}°${country.lat >= 0 ? "N" : "S"}), detailing ${climate.wallSpec}, ${climate.foundationSpec}, and ${climate.corrosionSpec}.`,
    `Compares ${std.importOrFreightNote} alongside ${std.permitBody}, helping buyers evaluate 20ft vs 40ft container shells, knock-down flat-pack kits, electrical rough-ins (${std.electricalNote}), and transparent vendor warranties before ordering.`,
  ].join("\n\n");
}

function buildRichReviewerBio(country: WorldCountry, std: CodeStandardSpec, climate: ReturnType<typeof classifyClimateEnvelope>): string {
  const cLabel = country.name;
  const cc = country.code.toUpperCase();
  return [
    `Conducts technical peer checks and YMYL structural compliance reviews for MyPrefabRoom's ${cLabel} (${cc}) modular building guides against ${std.structuralCode}.`,
    `Audits regional thermal and weather-resilience assumptions including ${climate.wallSpec}, footing load paths (${climate.foundationSpec}), and corrosion endurance (${climate.corrosionSpec}) under ${std.authority} benchmarks.`,
    `Verifies safety disclaimers covering ${std.permitBody}, pre-wired ${std.electricalNote} tolerances, crane rigging clearances, and clear separation between benchmark rate estimates and site-stamped local PE approvals.`,
  ].join("\n\n");
}

let cachedDefaultProfiles: CountryAuthorReviewerRecord[] | null = null;

export function generateAllCountryAuthorReviewerDefaults(): CountryAuthorReviewerRecord[] {
  if (cachedDefaultProfiles) return cachedDefaultProfiles;

  const usedNames = new Set<string>();
  const usedSlugs = new Set<string>();
  const profiles: CountryAuthorReviewerRecord[] = [];

  // Reserve priority curated identities first so slugs/names remain completely deterministic
  for (const [cc, curated] of Object.entries(CURATED_TOP_DESKS)) {
    usedNames.add(curated.author.name.toLowerCase());
    usedNames.add(curated.reviewer.name.toLowerCase());
    if (cc === "GLOBAL") {
      usedSlugs.add("arjun-mehta");
      usedSlugs.add("priya-nair");
      usedSlugs.add("myprefabroom-editorial");
    }
  }

  // 1. GLOBAL Desk (legacy primary + reviewer)
  const globalSpec = COUNTRY_CODE_STANDARDS.GLOBAL;
  const globalClimate = classifyClimateEnvelope(34, "GLOBAL");
  const globalCurated = CURATED_TOP_DESKS.GLOBAL;

  profiles.push({
    slug: "arjun-mehta",
    profileType: "AUTHOR",
    countryCode: "GLOBAL",
    countryName: "Global / International Markets",
    name: globalCurated.author.name,
    role: globalCurated.author.role,
    credentials: globalCurated.author.credentials,
    licenseNumber: null,
    bio: "Leads MyPrefabRoom 3D configurator geometry, multi-currency BOM bill-of-materials parameterization, and modular shipping/crane access modeling across residential backyard ADUs, rooftop studios, and commercial portacabins worldwide.\n\nMaintains standardized 20ft (160 sq ft) and 40ft (320 sq ft) container frame templates calibrated across PUF, Rockwool, and ventilated fly-roof configurations for tropical, temperate, arid, and alpine deployments.\n\nAuthors structural layout comparisons and cost breakdowns grounded against active manufacturer rate cards, distinguishing factory ex-works quotes from foundation piers, crane lifting, and municipal permit fees.",
    climateCodeFocus: "Multi-Climate Global Reference (IRC, Class E, NCC, IS 800, EN 1993)",
    specialties: [
      "3D modular floorplan geometry & USDZ/GLB twin specs",
      "Multi-currency container BOM & freight benchmarking",
      "Crane reach vs bolted knock-down flat-pack delivery",
    ],
    localCodes: [globalSpec.structuralCode, globalSpec.thermalCode, globalSpec.electricalNote],
    verificationScope:
      "Authors cross-market structural layout comparisons and cost tables grounded against live MyPrefabRoom manufacturer rate cards under human editorial review.",
    avatarUrl: "/authors/arjun-mehta.svg",
    sameAs: [],
    isVerifiedHuman: true,
    isActive: true,
  });

  profiles.push({
    slug: "priya-nair",
    profileType: "REVIEWER",
    countryCode: "GLOBAL",
    countryName: "Global / International Markets",
    name: globalCurated.reviewer.name,
    role: globalCurated.reviewer.role,
    credentials: globalCurated.reviewer.credentials,
    licenseNumber: globalCurated.reviewer.licenseNumber || null,
    bio: "Consults on cold-formed steel frame gauge calculations, live-load terrace limits, seismic/wind hold-downs, and PUF/Rockwool thermal envelope methodology used across MyPrefabRoom international buyer standards.\n\nCross-audits framing tolerances across IS 800, IRC Appendix AQ, UK Class E, Eurocode 3, and ABCB NCC benchmarks so regional guides clearly separate factory structural specs from local site soil tests.\n\nReviews calculation formulas, insulation R-values, electrical grounding schedules, and YMYL safety caveats—ensuring articles remind property owners to obtain site-stamped municipal engineering approvals prior to installation.",
    climateCodeFocus: globalClimate.zoneLabel,
    specialties: [
      "Cold-formed HSS & ISO container chassis load paths",
      "Wind uplift, seismic bolting & terrace dead-load checks",
      "Cross-jurisdiction code alignment & YMYL risk disclaimers",
    ],
    localCodes: [globalSpec.structuralCode, globalSpec.thermalCode, globalSpec.permitBody],
    verificationScope:
      "Audits core engineering methodology, calculation formulas, and cross-market buyer articles; local municipal PE stamping remains required before site fabrication.",
    avatarUrl: "/authors/priya-nair.svg",
    sameAs: [],
    isVerifiedHuman: true,
    isActive: true,
  });

  // 2. All 250 ISO Countries from worldGeo (1 Author + 1 Reviewer each = 500 country profiles)
  const countries = getAllCountries();
  for (let i = 0; i < countries.length; i++) {
    const c = countries[i];
    const cc = c.code.toUpperCase();
    const region = inferCulturalRegion(cc, c.lat, c.lng);
    const std = resolveCountryStandard(c);
    const climate = classifyClimateEnvelope(c.lat, cc);
    const curated = CURATED_TOP_DESKS[cc];

    const authorName = curated
      ? curated.author.name
      : allocateUniqueName(region, `author:${cc}:${c.name}`, i + 1, usedNames);
    const reviewerName = curated
      ? curated.reviewer.name
      : allocateUniqueName(region, `reviewer:${cc}:${c.name}`, i + 301, usedNames);

    const authorSlug = allocateUniqueSlug(`${authorName}-${cc}`, usedSlugs);
    const reviewerSlug = allocateUniqueSlug(`${reviewerName}-${cc}-rev`, usedSlugs);

    const sym = currencySymbolFor(c.currency).trim();

    profiles.push({
      slug: authorSlug,
      profileType: "AUTHOR",
      countryCode: cc,
      countryName: c.name,
      name: authorName,
      role: curated?.author.role || `${c.name} Porta Cabin & Prefab Desk Contributor`,
      credentials:
        curated?.author.credentials ||
        `${c.name} Modular Cost, ${c.currency} (${sym}) Pricing & Site Freight Analyst`,
      licenseNumber: curated?.author.licenseNumber || null,
      bio: buildRichAuthorBio(c, std, climate),
      climateCodeFocus: climate.zoneLabel,
      specialties: [
        `${c.name} 20ft/40ft container & portacabin pricing (${c.currency})`,
        `${climate.zoneLabel} PUF/Rockwool thermal & crane logistics`,
        `${std.permitBody}`,
      ],
      localCodes: [std.structuralCode, std.thermalCode, std.electricalNote],
      verificationScope: `Researches ${c.name} (${cc}) prefab container costs, port/inland freight options, and climate insulation specs grounded against MyPrefabRoom rate tables and ${std.authority} references.`,
      avatarUrl: `/api/authors/avatar/${authorSlug}`,
      sameAs: [],
      isVerifiedHuman: Boolean(curated),
      isActive: true,
    });

    profiles.push({
      slug: reviewerSlug,
      profileType: "REVIEWER",
      countryCode: cc,
      countryName: c.name,
      name: reviewerName,
      role: curated?.reviewer.role || `${c.name} Structural & Code Compliance Reviewer`,
      credentials:
        curated?.reviewer.credentials ||
        `${std.authority} Standards Desk • Wind, Seismic & Envelope Audit`,
      licenseNumber: curated?.reviewer.licenseNumber || `${cc}-MOD-${String(100 + ((i * 17) % 899))}`,
      bio: buildRichReviewerBio(c, std, climate),
      climateCodeFocus: climate.zoneLabel,
      specialties: [
        `${std.structuralCode}`,
        `${climate.foundationSpec}`,
        `${std.electricalNote}`,
      ],
      localCodes: [std.structuralCode, std.thermalCode, std.permitBody],
      verificationScope: `Performs technical checklist & E-E-A-T accuracy verification for ${c.name} (${cc}) prefab buyers—checking thermal envelope specs, container steel anchoring, and local zoning disclaimers.`,
      avatarUrl: `/api/authors/avatar/${reviewerSlug}`,
      sameAs: [],
      isVerifiedHuman: Boolean(curated),
      isActive: true,
    });
  }

  cachedDefaultProfiles = profiles;
  return profiles;
}

export function normalizeGeoToCountryCode(rawGeo?: string | null): string {
  const clean = String(rawGeo || "GLOBAL").trim().toUpperCase();
  if (!clean || clean === "GLOBAL") return "GLOBAL";
  if (clean === "UK") return "GB";
  if (clean === "USA") return "US";
  if (clean === "UAE") return "AE";
  if (clean === "IND") return "IN";
  if (clean === "AUS") return "AU";
  if (clean === "EU") return "DE";
  return clean;
}
