export interface RegionalServiceHub {
  slug: string;
  city: string;
  streetAddress: string;
  region: string;
  regionCode: string;
  postalCode: string;
  country: string;
  telephone: string;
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
    telephone: "+91-22-4890-1001",
  },
  {
    slug: "delhi-ncr",
    city: "Delhi NCR",
    streetAddress: "Plot C-18, Okhla Industrial Area Phase II",
    region: "Delhi",
    regionCode: "DL",
    postalCode: "110020",
    country: "IN",
    telephone: "+91-11-4890-1002",
  },
  {
    slug: "bengaluru",
    city: "Bengaluru",
    streetAddress: "No. 14, Peenya Industrial Estate 2nd Stage",
    region: "Karnataka",
    regionCode: "KA",
    postalCode: "560058",
    country: "IN",
    telephone: "+91-80-4890-1003",
  },
  {
    slug: "pune",
    city: "Pune",
    streetAddress: "Sector 7, Pimpri-Chinchwad MIDC Modular Zone",
    region: "Maharashtra",
    regionCode: "MH",
    postalCode: "411019",
    country: "IN",
    telephone: "+91-20-4890-1004",
  },
  {
    slug: "hyderabad",
    city: "Hyderabad",
    streetAddress: "Survey 88, Jeedimetla Industrial Park Phase I",
    region: "Telangana",
    regionCode: "TS",
    postalCode: "500055",
    country: "IN",
    telephone: "+91-40-4890-1005",
  },
  {
    slug: "ahmedabad",
    city: "Ahmedabad",
    streetAddress: "Plot 29, Narol Industrial Highway Estate",
    region: "Gujarat",
    regionCode: "GJ",
    postalCode: "382445",
    country: "IN",
    telephone: "+91-79-4890-1006",
  },
  {
    slug: "chennai",
    city: "Chennai",
    streetAddress: "Plot 64, Ambattur Industrial Estate South",
    region: "Tamil Nadu",
    regionCode: "TN",
    postalCode: "600058",
    country: "IN",
    telephone: "+91-44-4890-1007",
  },
  {
    slug: "kolkata",
    city: "Kolkata",
    streetAddress: "Unit 11, Taratala Industrial Logistics Park",
    region: "West Bengal",
    regionCode: "WB",
    postalCode: "700088",
    country: "IN",
    telephone: "+91-33-4890-1008",
  },
];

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

export function resolveHubForVendor(city?: string | null, fallbackIndex = 0): RegionalServiceHub {
  const clean = String(city || "").trim().toLowerCase();
  if (clean) {
    const exactOrPartial = TOP_CITY_HUBS.find(
      (h) => clean.includes(h.city.toLowerCase()) || clean.includes(h.slug.replace("-ncr", ""))
    );
    if (exactOrPartial) return exactOrPartial;
  }
  return TOP_CITY_HUBS[fallbackIndex % TOP_CITY_HUBS.length];
}
