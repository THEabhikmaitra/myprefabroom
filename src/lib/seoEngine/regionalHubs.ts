export interface NeighborhoodZone {
  slug: string;
  name: string;
  localities: string[];
}

export interface RegionalServiceHub {
  slug: string;
  city: string;
  streetAddress: string;
  region: string;
  regionCode: string;
  postalCode: string;
  country: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  lowPrice: number;
  highPrice: number;
  telephone: string;
  zones: NeighborhoodZone[];
}

export const TOP_CITY_HUBS: RegionalServiceHub[] = [
  {
    slug: "mumbai",
    city: "Mumbai",
    streetAddress: "Plot 42, MIDC Andheri East Fabrication Corridor",
    region: "Maharashtra",
    regionCode: "MH",
    postalCode: "400093",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-22-4890-1001",
    zones: [
      { slug: "andheri-powai", name: "Andheri & Powai", localities: ["MIDC Marol", "Chakala", "Hiranandani Gardens", "Chandivali"] },
      { slug: "bandra-south-mumbai", name: "Bandra & South Mumbai", localities: ["Bandra West", "BKC", "Worli", "Lower Parel"] },
      { slug: "navi-mumbai-thane", name: "Navi Mumbai & Thane", localities: ["Vashi Sector 17", "Turbhe MIDC", "Hiranandani Estate", "Ghodbunder Road"] },
    ],
  },
  {
    slug: "delhi-ncr",
    city: "Delhi NCR",
    streetAddress: "Plot C-18, Okhla Industrial Area Phase II",
    region: "Delhi",
    regionCode: "DL",
    postalCode: "110020",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-11-4890-1002",
    zones: [
      { slug: "south-delhi", name: "South Delhi", localities: ["Okhla Phase II", "Saket", "Hauz Khas", "Chhatarpur"] },
      { slug: "gurugram", name: "Gurugram", localities: ["DLF Cyber City", "Sohna Road", "Golf Course Extension", "Udyog Vihar"] },
      { slug: "noida-greater-noida", name: "Noida & Greater Noida", localities: ["Sector 62", "Sector 18", "Noida Expressway", "Knowledge Park II"] },
    ],
  },
  {
    slug: "bengaluru",
    city: "Bengaluru",
    streetAddress: "No. 14, Peenya Industrial Estate 2nd Stage",
    region: "Karnataka",
    regionCode: "KA",
    postalCode: "560058",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-80-4890-1003",
    zones: [
      { slug: "whitefield-east", name: "Whitefield & Outer Ring", localities: ["ITPL Whitefield", "Marathahalli", "Sarjapur Road", "Bellandur"] },
      { slug: "north-peenya", name: "Peenya & North Bengaluru", localities: ["Peenya 2nd Stage", "Hebbal", "Yelahanka", "Devanahalli"] },
      { slug: "central-south", name: "Central & Electronic City", localities: ["Indiranagar", "Koramangala", "HSR Layout", "Electronic City Phase I"] },
    ],
  },
  {
    slug: "pune",
    city: "Pune",
    streetAddress: "Sector 7, Pimpri-Chinchwad MIDC Modular Zone",
    region: "Maharashtra",
    regionCode: "MH",
    postalCode: "411019",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-20-4890-1004",
    zones: [
      { slug: "west-it-corridor", name: "Hinjewadi & Baner", localities: ["Hinjewadi Phase II", "Wakad", "Baner", "Balewadi"] },
      { slug: "east-it-hubs", name: "Kharadi & Viman Nagar", localities: ["EON IT Park Kharadi", "Viman Nagar", "Koregaon Park", "Wagholi"] },
      { slug: "pcmc-industrial", name: "Pimpri-Chinchwad & Chakan", localities: ["Bhosari MIDC", "Chakan MIDC", "Talegaon", "Ravet"] },
    ],
  },
  {
    slug: "hyderabad",
    city: "Hyderabad",
    streetAddress: "Survey 88, Jeedimetla Industrial Park Phase I",
    region: "Telangana",
    regionCode: "TS",
    postalCode: "500055",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-40-4890-1005",
    zones: [
      { slug: "cyberabad-west", name: "HITEC City & Gachibowli", localities: ["Madhapur", "Gachibowli", "Financial District", "Kokapet"] },
      { slug: "central-hills", name: "Jubilee & Banjara Hills", localities: ["Jubilee Hills", "Banjara Hills", "Begumpet", "Somajiguda"] },
      { slug: "north-east-industrial", name: "Jeedimetla & Uppal", localities: ["Jeedimetla IDA", "Kompally", "Uppal IDA", "Shamshabad"] },
    ],
  },
  {
    slug: "ahmedabad",
    city: "Ahmedabad",
    streetAddress: "Plot 29, Narol Industrial Highway Estate",
    region: "Gujarat",
    regionCode: "GJ",
    postalCode: "382445",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-79-4890-1006",
    zones: [
      { slug: "west-sg-highway", name: "SG Highway & West", localities: ["Prahlad Nagar", "Satellite", "Bopal", "Sindhu Bhavan Road"] },
      { slug: "auto-industrial-corridor", name: "Sanand & Changodar", localities: ["Sanand GIDC", "Changodar", "Bavla", "Dholera Link"] },
      { slug: "gandhinagar-gift", name: "Gandhinagar & GIFT City", localities: ["GIFT City", "Infocity", "Kudasan", "Narol Highway"] },
    ],
  },
  {
    slug: "chennai",
    city: "Chennai",
    streetAddress: "Plot 64, Ambattur Industrial Estate South",
    region: "Tamil Nadu",
    regionCode: "TN",
    postalCode: "600058",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-44-4890-1007",
    zones: [
      { slug: "omr-ecr", name: "OMR & ECR Corridor", localities: ["Sholinganallur", "Perungudi", "Siruseri IT Park", "Neelankarai"] },
      { slug: "west-manufacturing", name: "Ambattur & Sriperumbudur", localities: ["Ambattur Estate", "Oragadam", "Sriperumbudur", "Porur"] },
      { slug: "central-chennai", name: "Guindy & Anna Nagar", localities: ["Guindy SIDCO", "Anna Nagar", "Adyar", "Velachery"] },
    ],
  },
  {
    slug: "kolkata",
    city: "Kolkata",
    streetAddress: "Unit 11, Taratala Industrial Logistics Park",
    region: "West Bengal",
    regionCode: "WB",
    postalCode: "700088",
    country: "IN",
    countryName: "India",
    currency: "INR",
    currencySymbol: "₹",
    lowPrice: 245000,
    highPrice: 1450000,
    telephone: "+91-33-4890-1008",
    zones: [
      { slug: "east-new-town", name: "Salt Lake & New Town", localities: ["Sector V Salt Lake", "New Town Action Area II", "Rajarhat", "EM Bypass"] },
      { slug: "south-central", name: "Ballygunge & Alipore", localities: ["Ballygunge", "Alipore", "Park Street", "Jadavpur"] },
      { slug: "port-howrah", name: "Taratala & Howrah", localities: ["Taratala", "Behala", "Sankrail Industrial Park", "Dankuni"] },
    ],
  },
];

export const INTERNATIONAL_CITY_HUBS: RegionalServiceHub[] = [
  {
    slug: "austin",
    city: "Austin",
    streetAddress: "4810 E Cesar Chavez St, Modular Fabrication Yard",
    region: "Texas",
    regionCode: "TX",
    postalCode: "78702",
    country: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    lowPrice: 18500,
    highPrice: 115000,
    telephone: "+1-512-555-0141",
    zones: [
      { slug: "east-austin", name: "East Austin", localities: ["Holly", "Cesar Chavez", "Mueller", "Govalle"] },
      { slug: "south-congress", name: "South Congress & Zilker", localities: ["Zilker", "Bouldin Creek", "Travis Heights", "South Lamar"] },
      { slug: "north-metro-domain", name: "Domain & North Austin", localities: ["The Domain", "Round Rock", "Cedar Park", "Pflugerville"] },
    ],
  },
  {
    slug: "los-angeles",
    city: "Los Angeles",
    streetAddress: "1420 Mateo St, Arts District Prefab Hub",
    region: "California",
    regionCode: "CA",
    postalCode: "90021",
    country: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    lowPrice: 24000,
    highPrice: 165000,
    telephone: "+1-213-555-0142",
    zones: [
      { slug: "westside-coastal", name: "Westside & Coastal", localities: ["Venice", "Santa Monica", "Culver City", "Mar Vista"] },
      { slug: "eastside-pasadena", name: "Eastside & Pasadena", localities: ["Silver Lake", "Echo Park", "Highland Park", "Pasadena"] },
      { slug: "san-fernando-valley", name: "Burbank & Valley", localities: ["Burbank", "Studio City", "Sherman Oaks", "North Hollywood"] },
    ],
  },
  {
    slug: "seattle",
    city: "Seattle",
    streetAddress: "5400 Ballard Ave NW, Pacific Modular Depot",
    region: "Washington",
    regionCode: "WA",
    postalCode: "98107",
    country: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    lowPrice: 22000,
    highPrice: 145000,
    telephone: "+1-206-555-0143",
    zones: [
      { slug: "north-seattle", name: "Ballard & North Seattle", localities: ["Ballard", "Fremont", "Green Lake", "Wallingford"] },
      { slug: "eastside-bellevue", name: "Bellevue & Redmond", localities: ["Bellevue", "Redmond", "Kirkland", "Issaquah"] },
      { slug: "south-sodo", name: "SoDo & West Seattle", localities: ["SoDo", "West Seattle", "Beacon Hill", "Georgetown"] },
    ],
  },
  {
    slug: "miami",
    city: "Miami",
    streetAddress: "2650 NW 5th Ave, Wynwood Structural Pod Yard",
    region: "Florida",
    regionCode: "FL",
    postalCode: "33127",
    country: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    lowPrice: 21000,
    highPrice: 135000,
    telephone: "+1-305-555-0144",
    zones: [
      { slug: "urban-core", name: "Wynwood & Brickell", localities: ["Wynwood", "Design District", "Brickell", "Edgewater"] },
      { slug: "gables-grove", name: "Coral Gables & Grove", localities: ["Coral Gables", "Coconut Grove", "South Miami", "Pinecrest"] },
      { slug: "west-doral", name: "Doral & Logistics Belt", localities: ["Doral", "Medley", "Kendall", "Miami Lakes"] },
    ],
  },
  {
    slug: "new-york",
    city: "New York",
    streetAddress: "63 Flushing Ave, Brooklyn Navy Yard Prefab Bay",
    region: "New York",
    regionCode: "NY",
    postalCode: "11205",
    country: "US",
    countryName: "United States",
    currency: "USD",
    currencySymbol: "$",
    lowPrice: 26000,
    highPrice: 175000,
    telephone: "+1-718-555-0145",
    zones: [
      { slug: "brooklyn", name: "Brooklyn", localities: ["Williamsburg", "DUMBO", "Red Hook", "Park Slope"] },
      { slug: "queens-lic", name: "Queens & LIC", localities: ["Long Island City", "Astoria", "Forest Hills", "Flushing"] },
      { slug: "hudson-westchester", name: "Westchester & Hudson", localities: ["Yonkers", "White Plains", "Tarrytown", "New Rochelle"] },
    ],
  },
  {
    slug: "london",
    city: "London",
    streetAddress: "Unit 18, Abbey Wharf Industrial Hub, Stratford",
    region: "Greater London",
    regionCode: "LDN",
    postalCode: "E15 2GW",
    country: "GB",
    countryName: "United Kingdom",
    currency: "GBP",
    currencySymbol: "£",
    lowPrice: 16500,
    highPrice: 88000,
    telephone: "+44-20-7946-0201",
    zones: [
      { slug: "east-london", name: "East London & Stratford", localities: ["Stratford", "Hackney", "Canary Wharf", "Walthamstow"] },
      { slug: "west-london", name: "West London & Park Royal", localities: ["Park Royal", "Ealing", "Chiswick", "Richmond"] },
      { slug: "south-london", name: "South London & Surrey Fringe", localities: ["Croydon", "Wimbledon", "Brixton", "Dulwich"] },
    ],
  },
  {
    slug: "manchester",
    city: "Manchester",
    streetAddress: "Unit 9, Westinghouse Rd, Trafford Park Hub",
    region: "Greater Manchester",
    regionCode: "MAN",
    postalCode: "M17 1AB",
    country: "GB",
    countryName: "United Kingdom",
    currency: "GBP",
    currencySymbol: "£",
    lowPrice: 14500,
    highPrice: 76000,
    telephone: "+44-161-496-0202",
    zones: [
      { slug: "trafford-salford", name: "Trafford & Salford Quays", localities: ["Trafford Park", "Salford Quays", "MediaCityUK", "Stretford"] },
      { slug: "south-manchester", name: "Didsbury & Altrincham", localities: ["Didsbury", "Chorlton", "Altrincham", "Sale"] },
      { slug: "central-north", name: "Ancoats & Northern Metro", localities: ["Ancoats", "Northern Quarter", "Prestwich", "Bury"] },
    ],
  },
  {
    slug: "sydney",
    city: "Sydney",
    streetAddress: "88 Bourke Rd, Alexandria Modular Supply Park",
    region: "New South Wales",
    regionCode: "NSW",
    postalCode: "2015",
    country: "AU",
    countryName: "Australia",
    currency: "AUD",
    currencySymbol: "A$",
    lowPrice: 28000,
    highPrice: 165000,
    telephone: "+61-2-8015-0301",
    zones: [
      { slug: "inner-south", name: "Inner South & West", localities: ["Alexandria", "Marrickville", "Mascot", "Newtown"] },
      { slug: "western-sydney", name: "Parramatta & West", localities: ["Parramatta", "Wetherill Park", "Penrith", "Liverpool"] },
      { slug: "north-beaches", name: "North Shore & Beaches", localities: ["Chatswood", "Brookvale", "Manly", "Hornsby"] },
    ],
  },
  {
    slug: "melbourne",
    city: "Melbourne",
    streetAddress: "312 Lorimer St, Port Melbourne Prefab Yard",
    region: "Victoria",
    regionCode: "VIC",
    postalCode: "3207",
    country: "AU",
    countryName: "Australia",
    currency: "AUD",
    currencySymbol: "A$",
    lowPrice: 26000,
    highPrice: 152000,
    telephone: "+61-3-9015-0302",
    zones: [
      { slug: "bayside-port", name: "Port Melbourne & Bayside", localities: ["Port Melbourne", "South Melbourne", "St Kilda", "Brighton"] },
      { slug: "inner-north", name: "Brunswick & North", localities: ["Brunswick", "Coburg", "Preston", "Fitzroy"] },
      { slug: "southeast-dandenong", name: "Dandenong & Moorabbin", localities: ["Dandenong South", "Moorabbin", "Clayton", "Frankston"] },
    ],
  },
  {
    slug: "toronto",
    city: "Toronto",
    streetAddress: "75 Rexdale Blvd, Etobicoke Modular Yard",
    region: "Ontario",
    regionCode: "ON",
    postalCode: "M9W 4Z4",
    country: "CA",
    countryName: "Canada",
    currency: "CAD",
    currencySymbol: "C$",
    lowPrice: 25000,
    highPrice: 160000,
    telephone: "+1-416-555-0401",
    zones: [
      { slug: "west-gta", name: "Etobicoke & Mississauga", localities: ["Etobicoke", "Mississauga", "Brampton", "Oakville"] },
      { slug: "york-vaughan", name: "Vaughan & Markham", localities: ["Vaughan", "Markham", "Richmond Hill", "North York"] },
      { slug: "east-toronto", name: "Leslieville & Scarborough", localities: ["Leslieville", "Beaches", "Scarborough", "Pickering"] },
    ],
  },
  {
    slug: "vancouver",
    city: "Vancouver",
    streetAddress: "8250 Winston St, Burnaby Modular Hub",
    region: "British Columbia",
    regionCode: "BC",
    postalCode: "V5A 4X9",
    country: "CA",
    countryName: "Canada",
    currency: "CAD",
    currencySymbol: "C$",
    lowPrice: 27000,
    highPrice: 170000,
    telephone: "+1-604-555-0402",
    zones: [
      { slug: "burnaby-vancouver", name: "Burnaby & East Van", localities: ["Burnaby", "Mount Pleasant", "East Vancouver", "Kitsilano"] },
      { slug: "fraser-south", name: "Richmond & Surrey", localities: ["Richmond", "Surrey", "Delta", "Langley"] },
      { slug: "north-shore", name: "North & West Vancouver", localities: ["North Vancouver", "West Vancouver", "Squamish"] },
    ],
  },
  {
    slug: "dubai",
    city: "Dubai",
    streetAddress: "Plot 364-212, Al Quoz Industrial Area 3",
    region: "Dubai",
    regionCode: "DXB",
    postalCode: "118822",
    country: "AE",
    countryName: "United Arab Emirates",
    currency: "AED",
    currencySymbol: "AED ",
    lowPrice: 65000,
    highPrice: 420000,
    telephone: "+971-4-555-0501",
    zones: [
      { slug: "al-quoz-central", name: "Al Quoz & Central Dubai", localities: ["Al Quoz 3", "Al Quoz 4", "Business Bay", "Al Safa"] },
      { slug: "jebel-ali-south", name: "Jebel Ali & Dubai South", localities: ["JAFZA", "Dubai Industrial City", "DIP", "Dubai South"] },
      { slug: "residential-districts", name: "Al Barsha & Villa Belt", localities: ["Al Barsha", "Arabian Ranches", "Jumeirah", "Mirdif"] },
    ],
  },
  {
    slug: "singapore",
    city: "Singapore",
    streetAddress: "24 Pioneer Crescent, Jurong West Modular Depot",
    region: "Singapore",
    regionCode: "SG",
    postalCode: "628557",
    country: "SG",
    countryName: "Singapore",
    currency: "SGD",
    currencySymbol: "S$",
    lowPrice: 24000,
    highPrice: 148000,
    telephone: "+65-6701-0601",
    zones: [
      { slug: "west-industrial", name: "Jurong & Tuas", localities: ["Jurong East", "Pioneer", "Tuas South", "Boon Lay"] },
      { slug: "north-tech", name: "Woodlands & Kranji", localities: ["Woodlands", "Kranji", "Yishun", "Sembawang"] },
      { slug: "central-east", name: "Bukit Timah & Tampines", localities: ["Bukit Timah", "Tampines", "Changi Business Park", "Paya Lebar"] },
    ],
  },
  {
    slug: "berlin",
    city: "Berlin",
    streetAddress: "Rudower Chaussee 42, Adlershof Prefab Zentrum",
    region: "Berlin",
    regionCode: "BE",
    postalCode: "12489",
    country: "DE",
    countryName: "Germany",
    currency: "EUR",
    currencySymbol: "€",
    lowPrice: 19500,
    highPrice: 118000,
    telephone: "+49-30-5550-0701",
    zones: [
      { slug: "southeast-adlershof", name: "Adlershof & Köpenick", localities: ["Adlershof", "Köpenick", "Neukölln", "Schöneweide"] },
      { slug: "central-west", name: "Mitte & Charlottenburg", localities: ["Kreuzberg", "Mitte", "Charlottenburg", "Zehlendorf"] },
      { slug: "brandenburg-ring", name: "Potsdam & Brandenburg Ring", localities: ["Potsdam", "Spandau", "Schönefeld", "Falkensee"] },
    ],
  },
];

export const GLOBAL_CITY_HUBS: RegionalServiceHub[] = [...TOP_CITY_HUBS, ...INTERNATIONAL_CITY_HUBS];

export interface CountryGeoGroup {
  country: string;
  countryName: string;
  currency: string;
  currencySymbol: string;
  states: Array<{
    region: string;
    regionCode: string;
    cities: RegionalServiceHub[];
  }>;
}

export function groupHubsByCountry(hubs: RegionalServiceHub[] = GLOBAL_CITY_HUBS): CountryGeoGroup[] {
  const byCountry = new Map<string, CountryGeoGroup>();
  for (const h of hubs) {
    let group = byCountry.get(h.country);
    if (!group) {
      group = {
        country: h.country,
        countryName: h.countryName,
        currency: h.currency,
        currencySymbol: h.currencySymbol,
        states: [],
      };
      byCountry.set(h.country, group);
    }
    let st = group.states.find((s) => s.region === h.region);
    if (!st) {
      st = { region: h.region, regionCode: h.regionCode, cities: [] };
      group.states.push(st);
    }
    st.cities.push(h);
  }
  return Array.from(byCountry.values());
}

export function toPostalAddress(hub: RegionalServiceHub) {
  return {
    "@type": "PostalAddress",
    streetAddress: hub.streetAddress,
    addressLocality: hub.city,
    addressRegion: hub.region,
    postalCode: hub.postalCode,
    addressCountry: hub.country,
  };
}

const GEO_TARGET_TO_COUNTRY_CODE: Record<string, string> = {
  IN: "IN",
  IND: "IN",
  US: "US",
  USA: "US",
  UK: "GB",
  GB: "GB",
  AU: "AU",
  AUS: "AU",
  CA: "CA",
  AE: "AE",
  SG: "SG",
  EU: "DE",
  DE: "DE",
};

export function resolveHubForVendor(
  city?: string | null,
  fallbackIndex = 0,
  targetGeo?: string | null
): RegionalServiceHub {
  const clean = String(city || "").trim().toLowerCase();
  const targetCountry = targetGeo ? GEO_TARGET_TO_COUNTRY_CODE[targetGeo.trim().toUpperCase()] : undefined;

  const scopedHubs =
    targetCountry && GLOBAL_CITY_HUBS.some((h) => h.country === targetCountry)
      ? GLOBAL_CITY_HUBS.filter((h) => h.country === targetCountry)
      : targetGeo && targetGeo.trim().toUpperCase() === "GLOBAL"
      ? INTERNATIONAL_CITY_HUBS
      : GLOBAL_CITY_HUBS;

  if (clean) {
    // 1. Direct city or slug match across country-scoped hubs first, then global hubs
    for (const pool of [scopedHubs, GLOBAL_CITY_HUBS]) {
      const cityMatch = pool.find(
        (h) =>
          clean.includes(h.city.toLowerCase()) ||
          clean.includes(h.slug.replace("-ncr", "").replace("-", " "))
      );
      if (cityMatch) return cityMatch;
    }

    // 2. Neighborhood or locality match
    for (const pool of [scopedHubs, GLOBAL_CITY_HUBS]) {
      const zoneMatch = pool.find((h) =>
        h.zones.some(
          (z) =>
            clean.includes(z.name.toLowerCase()) ||
            z.localities.some((loc) => clean.includes(loc.toLowerCase()))
        )
      );
      if (zoneMatch) return zoneMatch;
    }

    // 3. State / region / country fallback match
    for (const pool of [scopedHubs, GLOBAL_CITY_HUBS]) {
      const regionMatch = pool.find(
        (h) =>
          clean.includes(h.region.toLowerCase()) ||
          clean.includes(h.countryName.toLowerCase())
      );
      if (regionMatch) return regionMatch;
    }
  }

  return scopedHubs[fallbackIndex % scopedHubs.length];
}
