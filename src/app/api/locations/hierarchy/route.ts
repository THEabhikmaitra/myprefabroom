import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  findCountry,
  findState,
  findCityInState,
  getAllCountries,
  getCitiesForState,
  getStatesForCountry,
} from "@/lib/geo/worldGeo";
import { getNeighborhoodsForCity } from "@/lib/geo/zoneLookup";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`loc-hier:${getClientIp(req)}`, 120, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const sp = req.nextUrl.searchParams;
  const countryParam = sp.get("country");
  const stateParam = sp.get("state");
  const cityParam = sp.get("city");

  if (!countryParam) {
    return NextResponse.json(
      { countries: getAllCountries() },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  }

  const country = findCountry(countryParam);
  if (!country) {
    return NextResponse.json({ error: "Country not found" }, { status: 404 });
  }

  if (!stateParam) {
    return NextResponse.json(
      { country, states: getStatesForCountry(country.code) },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  }

  const state = findState(country.code, stateParam);
  if (!state) {
    return NextResponse.json({ error: "State/Region not found" }, { status: 404 });
  }

  if (!cityParam) {
    return NextResponse.json(
      { country, state, cities: getCitiesForState(country.code, state.code) },
      { headers: { "Cache-Control": "public, max-age=86400" } }
    );
  }

  const city = findCityInState(country.code, state.code, cityParam) || {
    slug: cityParam.toLowerCase(),
    name: cityParam,
    countryCode: country.code,
    stateCode: state.code,
    lat: state.lat,
    lng: state.lng,
  };

  const zoneData = await getNeighborhoodsForCity({
    countryCode: country.code,
    stateCode: state.code,
    citySlug: city.slug,
    cityName: city.name,
    lat: city.lat || state.lat || country.lat,
    lng: city.lng || state.lng || country.lng,
  });

  return NextResponse.json(
    { country, state, city, zones: zoneData.zones, source: zoneData.source },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
