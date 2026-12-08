import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import {
  findCityInState,
  findCountry,
  findState,
  toGeoSlug,
  type WorldCity,
  type WorldCountry,
  type WorldState,
} from "./worldGeo";

export type ResolvedGeoPath =
  | {
      kind: "curated-city";
      country: WorldCountry;
      state: WorldState;
      cityName: string;
      citySlug: string;
      postalCode: string;
      streetAddress: string;
      telephone: string;
      currency: string;
      lowPrice: number;
      highPrice: number;
      lat: number;
      lng: number;
      neighborhoodSeg?: string;
      localitySeg?: string;
      canonicalPath: string;
    }
  | {
      kind: "country";
      country: WorldCountry;
      canonicalPath: string;
    }
  | {
      kind: "state";
      country: WorldCountry;
      state: WorldState;
      canonicalPath: string;
    }
  | {
      kind: "city";
      country: WorldCountry;
      state: WorldState;
      cityName: string;
      citySlug: string;
      postalCode: string;
      streetAddress: string;
      telephone: string;
      currency: string;
      lowPrice: number;
      highPrice: number;
      lat: number;
      lng: number;
      neighborhoodSeg?: string;
      localitySeg?: string;
      canonicalPath: string;
    };

export function estimateDefaultRangeByCurrency(currency: string): { lowPrice: number; highPrice: number } {
  const map: Record<string, { lowPrice: number; highPrice: number }> = {
    INR: { lowPrice: 245000, highPrice: 1450000 },
    USD: { lowPrice: 18500, highPrice: 145000 },
    GBP: { lowPrice: 15500, highPrice: 85000 },
    EUR: { lowPrice: 17500, highPrice: 110000 },
    AUD: { lowPrice: 26000, highPrice: 160000 },
    CAD: { lowPrice: 25000, highPrice: 160000 },
    AED: { lowPrice: 65000, highPrice: 420000 },
    SGD: { lowPrice: 24000, highPrice: 148000 },
  };
  return map[currency.toUpperCase()] || { lowPrice: 18500, highPrice: 145000 };
}

function resolveCuratedCoords(countryCode: string, stateName: string, cityName: string): { lat: number; lng: number } {
  const state = findState(countryCode, stateName);
  const needle = cityName.replace(" NCR", "").trim();
  const matchedCity: WorldCity | null = state
    ? findCityInState(countryCode, state.code, toGeoSlug(needle)) ||
      (needle.toLowerCase() === "delhi" ? findCityInState(countryCode, state.code, "new-delhi") : null)
    : null;
  if (matchedCity && (matchedCity.lat !== 0 || matchedCity.lng !== 0)) {
    return { lat: matchedCity.lat, lng: matchedCity.lng };
  }
  if (state && (state.lat !== 0 || state.lng !== 0)) {
    return { lat: state.lat, lng: state.lng };
  }
  const c = findCountry(countryCode);
  return { lat: c?.lat || 0, lng: c?.lng || 0 };
}

export function resolveGeoPathSegments(rawSegments: string[]): ResolvedGeoPath | null {
  const segs = (rawSegments || []).map((s) => decodeURIComponent(s).toLowerCase()).filter(Boolean);
  if (segs.length === 0) return null;

  const buildCuratedCityResult = (
    curated: (typeof GLOBAL_CITY_HUBS)[number],
    neighborhoodSeg?: string,
    localitySeg?: string
  ): ResolvedGeoPath => {
    const country = findCountry(curated.country) || {
      code: curated.country,
      slug: toGeoSlug(curated.countryName),
      name: curated.countryName,
      flag: "",
      currency: curated.currency,
      phonecode: "1",
      lat: 0,
      lng: 0,
    };
    const state = findState(curated.country, curated.region) || {
      code: curated.regionCode,
      slug: toGeoSlug(curated.region),
      name: curated.region,
      countryCode: curated.country,
      lat: country.lat,
      lng: country.lng,
    };
    const coords = resolveCuratedCoords(curated.country, curated.region, curated.city);
    return {
      kind: "curated-city",
      country,
      state,
      cityName: curated.city,
      citySlug: curated.slug,
      postalCode: curated.postalCode,
      streetAddress: curated.streetAddress,
      telephone: curated.telephone,
      currency: curated.currency,
      lowPrice: curated.lowPrice,
      highPrice: curated.highPrice,
      lat: coords.lat,
      lng: coords.lng,
      neighborhoodSeg,
      localitySeg,
      canonicalPath: `/prefab-rooms/${curated.slug}`,
    };
  };

  if (segs.length === 1) {
    const curated = GLOBAL_CITY_HUBS.find((h) => h.slug === segs[0]);
    if (curated) {
      return buildCuratedCityResult(curated);
    }

    const country = findCountry(segs[0]);
    if (!country) return null;
    return {
      kind: "country",
      country,
      canonicalPath: `/prefab-rooms/${country.code.toLowerCase()}`,
    };
  }

  const country = findCountry(segs[0]);
  const state = country ? findState(country.code, segs[1]) : null;
  if (!country || !state) {
    // Support /prefab-rooms/<curated-city>/<neighborhood> and /<curated-city>/<neighborhood>/<locality>
    if (segs.length >= 2 && segs.length <= 3) {
      const curated = GLOBAL_CITY_HUBS.find((h) => h.slug === segs[0]);
      if (curated && !state) {
        return buildCuratedCityResult(curated, segs[1], segs[2]);
      }
    }
    return null;
  }

  if (segs.length === 2) {
    return {
      kind: "state",
      country,
      state,
      canonicalPath: `/prefab-rooms/${country.code.toLowerCase()}/${state.slug}`,
    };
  }

  const city = findCityInState(country.code, state.code, segs[2]);
  const curatedMatch = GLOBAL_CITY_HUBS.find(
    (h) => h.country === country.code && (h.slug === segs[2] || toGeoSlug(h.city) === segs[2])
  );
  if (!city && !curatedMatch) return null;

  const resolvedName = curatedMatch?.city || city?.name || segs[2];
  const resolvedSlug = curatedMatch?.slug || city?.slug || segs[2];
  const pricing = curatedMatch
    ? { lowPrice: curatedMatch.lowPrice, highPrice: curatedMatch.highPrice }
    : estimateDefaultRangeByCurrency(country.currency);
  const coords =
    city && (city.lat !== 0 || city.lng !== 0)
      ? { lat: city.lat, lng: city.lng }
      : resolveCuratedCoords(country.code, state.name, resolvedName);

  return {
    kind: "city",
    country,
    state,
    cityName: resolvedName,
    citySlug: resolvedSlug,
    postalCode: curatedMatch?.postalCode || `${country.code}-${state.code}`,
    streetAddress:
      curatedMatch?.streetAddress || `${resolvedName} Regional Modular Hub, ${state.name}`,
    telephone: curatedMatch?.telephone || `+${country.phonecode || "1"}-800-PREFAB`,
    currency: curatedMatch?.currency || country.currency || "USD",
    lowPrice: pricing.lowPrice,
    highPrice: pricing.highPrice,
    lat: coords.lat,
    lng: coords.lng,
    neighborhoodSeg: segs[3],
    localitySeg: segs[4],
    canonicalPath: `/prefab-rooms/${country.code.toLowerCase()}/${state.slug}/${resolvedSlug}`,
  };
}
