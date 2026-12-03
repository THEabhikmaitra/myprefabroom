import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { findCountry, findNearestWorldCity, findState, searchWorldGeo } from "@/lib/geo/worldGeo";
import { autocompleteOsmPlaces } from "@/lib/geo/zoneLookup";

const OSM_UA = "MyPrefabRoom/1.0 (https://myprefabroom.com; support@myprefabroom.com)";

async function reverseLookupLocation(lat: number, lng: number) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lng))}&format=jsonv2&addressdetails=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": OSM_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = (await res.json()) as { address?: Record<string, string> };
      const addr = data.address || {};
      const cc = String(addr.country_code || "").toUpperCase();
      if (cc) {
        const country = findCountry(cc);
        const stateRaw = addr.state || addr.region || addr.county || cc;
        const matchedState = findState(cc, stateRaw);
        const cityName = addr.city || addr.town || addr.village || addr.municipality || stateRaw;
        const neighborhood = addr.suburb || addr.city_district || addr.quarter || addr.borough || "";
        const locality = addr.neighbourhood || addr.locality || addr.hamlet || "";
        const streetAddress = [addr.house_number, addr.road, addr.industrial || locality]
          .filter(Boolean)
          .join(", ");
        const postalCode = addr.postcode || "";

        return {
          countryCode: cc,
          countryName: country?.name || addr.country || cc,
          stateCode: matchedState?.code || stateRaw,
          stateName: matchedState?.name || stateRaw,
          cityName,
          neighborhood: neighborhood || undefined,
          locality: locality || undefined,
          streetAddress: streetAddress || undefined,
          postalCode: postalCode || undefined,
          lat,
          lng,
          label: [locality, neighborhood, cityName, matchedState?.name || stateRaw, cc].filter(Boolean).join(", "),
        };
      }
    }
  } catch {
    // Graceful fallback to offline gazetteer below
  }

  const nearest = findNearestWorldCity(lat, lng);
  if (!nearest) return null;
  return {
    countryCode: nearest.countryCode,
    countryName: nearest.countryName,
    stateCode: nearest.stateCode || "",
    stateName: nearest.stateName || "",
    cityName: nearest.cityName || nearest.label,
    lat: nearest.lat || lat,
    lng: nearest.lng || lng,
    label: nearest.label,
  };
}

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`loc-auto:${getClientIp(req)}`, 45, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many location queries" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const latParam = req.nextUrl.searchParams.get("lat");
  const lngParam = req.nextUrl.searchParams.get("lng");
  if (latParam !== null && lngParam !== null) {
    const lat = Number(latParam);
    const lng = Number(lngParam);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ error: "Invalid GPS coordinates" }, { status: 400 });
    }
    const resolved = await reverseLookupLocation(lat, lng);
    return NextResponse.json({ reverse: resolved }, { headers: { "Cache-Control": "private, max-age=120" } });
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [], osmResults: [] });
  }

  const offlineHits = searchWorldGeo(q, 10);
  const osmHits = offlineHits.length < 6 && q.length >= 3 ? await autocompleteOsmPlaces(q) : [];

  return NextResponse.json(
    { results: offlineHits, osmResults: osmHits },
    { headers: { "Cache-Control": "public, max-age=300" } }
  );
}
