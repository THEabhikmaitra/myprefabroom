import { Country, State, City, type ICountry, type IState, type ICity } from "country-state-city";

export interface WorldCountry {
  code: string;
  slug: string;
  name: string;
  flag: string;
  currency: string;
  phonecode: string;
  lat: number;
  lng: number;
}

export interface WorldState {
  code: string;
  slug: string;
  name: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export interface WorldCity {
  slug: string;
  name: string;
  countryCode: string;
  stateCode: string;
  lat: number;
  lng: number;
}

export function toGeoSlug(raw: string): string {
  const dashed = String(raw || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
  let start = 0;
  let end = dashed.length;
  while (start < end && dashed[start] === "-") start++;
  while (end > start && dashed[end - 1] === "-") end--;
  return dashed.slice(start, end) || "loc";
}

function numCoord(v: string | null | undefined, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
  INR: "₹",
  USD: "$",
  GBP: "£",
  EUR: "€",
  AUD: "A$",
  CAD: "C$",
  SGD: "S$",
  AED: "AED ",
  JPY: "¥",
  CHF: "CHF ",
  NZD: "NZ$",
  ZAR: "R ",
  SAR: "SAR ",
};

export function currencySymbolFor(currencyCode?: string | null): string {
  const code = String(currencyCode || "USD").toUpperCase();
  return CURRENCY_SYMBOL_MAP[code] || `${code} `;
}

let cachedCountries: WorldCountry[] | null = null;

export function getAllCountries(): WorldCountry[] {
  if (cachedCountries) return cachedCountries;
  cachedCountries = (Country.getAllCountries() as ICountry[]).map((c) => ({
    code: c.isoCode,
    slug: toGeoSlug(c.name),
    name: c.name,
    flag: c.flag || "",
    currency: c.currency || "USD",
    phonecode: c.phonecode || "",
    lat: numCoord(c.latitude),
    lng: numCoord(c.longitude),
  }));
  return cachedCountries;
}

export function findCountry(codeOrSlug?: string | null): WorldCountry | null {
  const clean = String(codeOrSlug || "").trim().toLowerCase();
  if (!clean) return null;
  const alias = clean === "uk" ? "gb" : clean === "usa" ? "us" : clean === "uae" ? "ae" : clean;
  return (
    getAllCountries().find(
      (c) =>
        c.code.toLowerCase() === alias ||
        c.slug === alias ||
        c.name.toLowerCase() === alias
    ) || null
  );
}

export function getStatesForCountry(countryCode: string): WorldState[] {
  const cc = countryCode.toUpperCase();
  const raw = State.getStatesOfCountry(cc) as IState[];
  if (!raw || raw.length === 0) {
    const c = findCountry(cc);
    if (!c) return [];
    return [
      {
        code: cc,
        slug: toGeoSlug(c.name),
        name: c.name,
        countryCode: cc,
        lat: c.lat,
        lng: c.lng,
      },
    ];
  }
  return raw.map((s) => ({
    code: s.isoCode,
    slug: toGeoSlug(s.name),
    name: s.name,
    countryCode: s.countryCode,
    lat: numCoord(s.latitude),
    lng: numCoord(s.longitude),
  }));
}

export function findState(countryCode: string, stateCodeOrSlug?: string | null): WorldState | null {
  const clean = String(stateCodeOrSlug || "").trim().toLowerCase();
  if (!clean) return null;
  const states = getStatesForCountry(countryCode);
  return (
    states.find(
      (s) =>
        s.code.toLowerCase() === clean ||
        s.slug === clean ||
        s.name.toLowerCase() === clean
    ) || null
  );
}

export function getCitiesForState(countryCode: string, stateCode: string): WorldCity[] {
  const cc = countryCode.toUpperCase();
  const sc = stateCode.toUpperCase();
  const rawStates = State.getStatesOfCountry(cc) as IState[];
  const rawCities: ICity[] =
    rawStates.length === 0
      ? (City.getCitiesOfCountry(cc) as ICity[]) || []
      : (City.getCitiesOfState(cc, sc) as ICity[]) || [];

  if (rawCities.length === 0) {
    const st = findState(cc, sc);
    if (!st) return [];
    return [
      {
        slug: st.slug,
        name: st.name,
        countryCode: cc,
        stateCode: st.code,
        lat: st.lat,
        lng: st.lng,
      },
    ];
  }

  return rawCities.map((ct) => ({
    slug: toGeoSlug(ct.name),
    name: ct.name,
    countryCode: ct.countryCode,
    stateCode: ct.stateCode || sc,
    lat: numCoord(ct.latitude),
    lng: numCoord(ct.longitude),
  }));
}

export function findCityInState(countryCode: string, stateCode: string, citySlug: string): WorldCity | null {
  const target = toGeoSlug(citySlug);
  return (
    getCitiesForState(countryCode, stateCode).find(
      (c) => c.slug === target || c.name.toLowerCase() === citySlug.trim().toLowerCase()
    ) || null
  );
}

export interface WorldGeoSearchHit {
  kind: "country" | "state" | "city";
  label: string;
  countryCode: string;
  countryName: string;
  stateCode?: string;
  stateName?: string;
  citySlug?: string;
  cityName?: string;
  lat: number;
  lng: number;
  href: string;
}

export function searchWorldGeo(query: string, limit = 12): WorldGeoSearchHit[] {
  const q = String(query || "").trim().toLowerCase();
  if (q.length < 2) return [];
  const results: WorldGeoSearchHit[] = [];

  for (const c of getAllCountries()) {
    if (c.name.toLowerCase().includes(q) || c.code.toLowerCase() === q) {
      results.push({
        kind: "country",
        label: `${c.flag ? `${c.flag} ` : ""}${c.name} (${c.code})`,
        countryCode: c.code,
        countryName: c.name,
        lat: c.lat,
        lng: c.lng,
        href: `/prefab-rooms/${c.code.toLowerCase()}`,
      });
      if (results.length >= limit) return results;
    }
  }

  const countryNameByCode = new Map(getAllCountries().map((c) => [c.code, c.name]));

  for (const s of State.getAllStates() as IState[]) {
    if (s.name.toLowerCase().includes(q)) {
      const cname = countryNameByCode.get(s.countryCode) || s.countryCode;
      results.push({
        kind: "state",
        label: `${s.name}, ${cname}`,
        countryCode: s.countryCode,
        countryName: cname,
        stateCode: s.isoCode,
        stateName: s.name,
        lat: numCoord(s.latitude),
        lng: numCoord(s.longitude),
        href: `/prefab-rooms/${s.countryCode.toLowerCase()}/${toGeoSlug(s.name)}`,
      });
      if (results.length >= limit) return results;
    }
  }

  const stateNameByKey = new Map(
    (State.getAllStates() as IState[]).map((s) => [`${s.countryCode}:${s.isoCode}`, s.name])
  );

  for (const ct of City.getAllCities() as ICity[]) {
    if (ct.name.toLowerCase().includes(q)) {
      const cname = countryNameByCode.get(ct.countryCode) || ct.countryCode;
      const sname = stateNameByKey.get(`${ct.countryCode}:${ct.stateCode}`) || ct.stateCode;
      const cSlug = toGeoSlug(ct.name);
      const sSlug = toGeoSlug(sname);
      results.push({
        kind: "city",
        label: `${ct.name}, ${sname}, ${cname}`,
        countryCode: ct.countryCode,
        countryName: cname,
        stateCode: ct.stateCode,
        stateName: sname,
        citySlug: cSlug,
        cityName: ct.name,
        lat: numCoord(ct.latitude),
        lng: numCoord(ct.longitude),
        href: `/prefab-rooms/${ct.countryCode.toLowerCase()}/${sSlug}/${cSlug}`,
      });
      if (results.length >= limit) return results;
    }
  }

  return results;
}

export function haversineGlobalKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function estimateGlobalRoadDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const airKm = haversineGlobalKm(lat1, lng1, lat2, lng2);
  const roadKm = Math.round((airKm * 1.25) / 5) * 5;
  return Math.max(15, Math.min(8000, roadKm));
}

/** Locate the closest city in offline world gazetteer for GPS coordinates when reverse geocoding is offline. */
export function findNearestWorldCity(lat: number, lng: number): WorldGeoSearchHit | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  let bestCity: ICity | null = null;
  let bestSq = Infinity;

  for (const ct of City.getAllCities() as ICity[]) {
    const cLat = Number(ct.latitude);
    const cLng = Number(ct.longitude);
    if (!Number.isFinite(cLat) || !Number.isFinite(cLng) || (cLat === 0 && cLng === 0)) continue;
    const dLat = cLat - lat;
    const dLng = cLng - lng;
    const sq = dLat * dLat + dLng * dLng;
    if (sq < bestSq) {
      bestSq = sq;
      bestCity = ct;
    }
  }

  if (!bestCity) return null;
  const country = findCountry(bestCity.countryCode);
  const state = findState(bestCity.countryCode, bestCity.stateCode);
  const cname = country?.name || bestCity.countryCode;
  const sname = state?.name || bestCity.stateCode;
  const cSlug = toGeoSlug(bestCity.name);
  const sSlug = state?.slug || toGeoSlug(sname);

  return {
    kind: "city",
    label: `${bestCity.name}, ${sname}, ${cname}`,
    countryCode: bestCity.countryCode,
    countryName: cname,
    stateCode: bestCity.stateCode,
    stateName: sname,
    citySlug: cSlug,
    cityName: bestCity.name,
    lat: numCoord(bestCity.latitude),
    lng: numCoord(bestCity.longitude),
    href: `/prefab-rooms/${bestCity.countryCode.toLowerCase()}/${sSlug}/${cSlug}`,
  };
}
