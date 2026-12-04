import { prisma } from "@/lib/prisma";
import { GLOBAL_CITY_HUBS, type NeighborhoodZone } from "@/lib/seoEngine/regionalHubs";
import { toGeoSlug } from "./worldGeo";

const OSM_UA = "MyPrefabRoom/1.0 (https://myprefabroom.com; support@myprefabroom.com)";
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const FALLBACK_TTL_MS = 24 * 60 * 60 * 1000;
const ZONE_MEM_TTL_MS = 300_000;

const _zoneMemCache = new Map<
  string,
  { expiresAt: number; value: { zones: NeighborhoodZone[]; source: "curated" | "osm" | "baseline" } }
>();
const _osmWarmingSet = new Set<string>();

let lastOsmRequestAt = 0;

async function waitOsmRateSlot(): Promise<void> {
  const now = Date.now();
  const waitMs = Math.max(0, 1100 - (now - lastOsmRequestAt));
  if (waitMs > 0) {
    await new Promise((r) => setTimeout(r, waitMs));
  }
  lastOsmRequestAt = Date.now();
}

function buildBaselineZones(cityName: string): NeighborhoodZone[] {
  return [
    {
      slug: "central-metro",
      name: `Central ${cityName}`,
      localities: [`Downtown ${cityName}`, `${cityName} Business District`, `${cityName} Central`],
    },
    {
      slug: "industrial-logistics",
      name: `${cityName} Industrial & Logistics Belt`,
      localities: [`${cityName} Industrial Park`, `${cityName} Freight Corridor`, `Modular Dispatch Zone`],
    },
    {
      slug: "suburban-residential",
      name: `${cityName} Suburbs & Residential`,
      localities: [`North ${cityName}`, `South ${cityName}`, `Outer Metro Ring`],
    },
  ];
}

async function fetchOsmSubdivisions(cityName: string, lat: number, lng: number): Promise<NeighborhoodZone[] | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
    return null;
  }

  try {
    await waitOsmRateSlot();
    const radiusM = 14000;
    const query = `[out:json][timeout:6];(node["place"~"^(suburb|neighbourhood|quarter|borough|locality)$"](around:${radiusM},${lat},${lng}););out body 45;`;
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": OSM_UA,
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      elements?: Array<{ tags?: { name?: string; place?: string } }>;
    };
    const elements = json.elements || [];
    if (elements.length === 0) return null;

    const neighborhoods: string[] = [];
    const localities: string[] = [];
    const seen = new Set<string>();

    for (const el of elements) {
      const rawName = el.tags?.name?.trim();
      if (!rawName || seen.has(rawName.toLowerCase())) continue;
      seen.add(rawName.toLowerCase());
      const kind = el.tags?.place;
      if (kind === "suburb" || kind === "borough" || kind === "quarter") {
        neighborhoods.push(rawName);
      } else {
        localities.push(rawName);
      }
    }

    const allNames = [...neighborhoods, ...localities];
    if (allNames.length === 0) return null;

    // Group into up to 6 neighborhood buckets cleanly
    const primaries = (neighborhoods.length > 0 ? neighborhoods : [
      `Central ${cityName}`,
      `North & East ${cityName}`,
      `South & West ${cityName}`,
    ]).slice(0, 6);

    const zones: NeighborhoodZone[] = primaries.map((p) => ({
      slug: toGeoSlug(p),
      name: p,
      localities: [],
    }));

    const pool = localities.length > 0 ? localities : allNames;
    pool.slice(0, 30).forEach((loc, i) => {
      zones[i % zones.length].localities.push(loc);
    });

    return zones.map((z) => ({
      ...z,
      localities: z.localities.length > 0 ? z.localities : [z.name],
    }));
  } catch {
    return null;
  }
}

export async function getNeighborhoodsForCity(input: {
  countryCode: string;
  stateCode: string;
  citySlug: string;
  cityName: string;
  lat: number;
  lng: number;
  allowLiveFetch?: boolean;
}): Promise<{ zones: NeighborhoodZone[]; source: "curated" | "osm" | "baseline" }> {
  const cc = input.countryCode.toUpperCase();
  const sc = input.stateCode.toUpperCase();
  const cSlug = toGeoSlug(input.citySlug || input.cityName);

  const memKey = `${cc}:${sc}:${cSlug}`;
  const memHit = _zoneMemCache.get(memKey);
  if (memHit && memHit.expiresAt > Date.now()) {
    return memHit.value;
  }

  const cacheResult = (value: { zones: NeighborhoodZone[]; source: "curated" | "osm" | "baseline" }) => {
    if (_zoneMemCache.size >= 1500) {
      const oldestKey = _zoneMemCache.keys().next().value;
      if (oldestKey) _zoneMemCache.delete(oldestKey);
    }
    _zoneMemCache.set(memKey, { expiresAt: Date.now() + ZONE_MEM_TTL_MS, value });
    return value;
  };

  // 1. Check curated 22 tier-1 hubs
  const curated = GLOBAL_CITY_HUBS.find(
    (h) =>
      h.country.toUpperCase() === cc &&
      (h.slug === cSlug || h.city.toLowerCase() === input.cityName.toLowerCase())
  );
  if (curated) {
    return cacheResult({ zones: curated.zones, source: "curated" });
  }

  // 2. Check Prisma GeoZoneCache
  const existing = await prisma.geoZoneCache
    .findUnique({
      where: { countryCode_stateCode_citySlug: { countryCode: cc, stateCode: sc, citySlug: cSlug } },
    })
    .catch(() => null);

  if (existing) {
    try {
      const parsed = JSON.parse(existing.neighborhoods) as NeighborhoodZone[];
      const ageMs = Date.now() - existing.updatedAt.getTime();
      const ttl = existing.source === "osm" ? CACHE_TTL_MS : FALLBACK_TTL_MS;
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (ageMs < ttl || input.allowLiveFetch !== true) {
          return cacheResult({ zones: parsed, source: existing.source === "osm" ? "osm" : "baseline" });
        }
      }
    } catch {}
  }

  // 3. Opt-in synchronous Overpass fetch (for interactive API callers), otherwise non-blocking background warm
  if (input.allowLiveFetch === true) {
    const osmZones = await fetchOsmSubdivisions(input.cityName, input.lat, input.lng);
    if (osmZones && osmZones.length > 0) {
      await prisma.geoZoneCache
        .upsert({
          where: { countryCode_stateCode_citySlug: { countryCode: cc, stateCode: sc, citySlug: cSlug } },
          update: { cityName: input.cityName, neighborhoods: JSON.stringify(osmZones), source: "osm" },
          create: {
            countryCode: cc,
            stateCode: sc,
            citySlug: cSlug,
            cityName: input.cityName,
            neighborhoods: JSON.stringify(osmZones),
            source: "osm",
          },
        })
        .catch(() => {});
      return cacheResult({ zones: osmZones, source: "osm" });
    }
  } else if (process.env.NODE_ENV !== "test" && !_osmWarmingSet.has(memKey) && _osmWarmingSet.size < 25) {
    _osmWarmingSet.add(memKey);
    void fetchOsmSubdivisions(input.cityName, input.lat, input.lng)
      .then((osmZones) => {
        if (!osmZones?.length) return;
        const val = { zones: osmZones, source: "osm" as const };
        _zoneMemCache.set(memKey, { expiresAt: Date.now() + ZONE_MEM_TTL_MS, value: val });
        return prisma.geoZoneCache.upsert({
          where: { countryCode_stateCode_citySlug: { countryCode: cc, stateCode: sc, citySlug: cSlug } },
          update: { cityName: input.cityName, neighborhoods: JSON.stringify(osmZones), source: "osm" },
          create: {
            countryCode: cc,
            stateCode: sc,
            citySlug: cSlug,
            cityName: input.cityName,
            neighborhoods: JSON.stringify(osmZones),
            source: "osm",
          },
        });
      })
      .catch(() => {})
      .finally(() => {
        _osmWarmingSet.delete(memKey);
      });
  }

  // 4. Clean deterministic baseline (non-blocking persistence so SSR never stalls)
  const baseline = buildBaselineZones(input.cityName);
  void prisma.geoZoneCache
    .upsert({
      where: { countryCode_stateCode_citySlug: { countryCode: cc, stateCode: sc, citySlug: cSlug } },
      update: { cityName: input.cityName, neighborhoods: JSON.stringify(baseline), source: "baseline" },
      create: {
        countryCode: cc,
        stateCode: sc,
        citySlug: cSlug,
        cityName: input.cityName,
        neighborhoods: JSON.stringify(baseline),
        source: "baseline",
      },
    })
    .catch(() => {});
  return cacheResult({ zones: baseline, source: "baseline" });
}

export interface NominatimAutocompleteHit {
  label: string;
  countryCode: string;
  state: string;
  city: string;
  neighborhood?: string;
  locality?: string;
  lat: number;
  lng: number;
  href: string;
  source: "osm" | "cache";
}

export async function autocompleteOsmPlaces(query: string): Promise<NominatimAutocompleteHit[]> {
  const clean = query.trim();
  if (clean.length < 3) return [];

  // Query cached DB neighborhoods first
  const cachedMatches = await prisma.geoZoneCache
    .findMany({
      where: {
        OR: [
          { cityName: { contains: clean } },
          { neighborhoods: { contains: clean } },
        ],
      },
      take: 6,
    })
    .catch(() => []);

  const hits: NominatimAutocompleteHit[] = [];
  for (const row of cachedMatches) {
    hits.push({
      label: `${row.cityName} (${row.stateCode}, ${row.countryCode}) — cached zones`,
      countryCode: row.countryCode,
      state: row.stateCode,
      city: row.cityName,
      lat: 0,
      lng: 0,
      href: `/prefab-rooms/${row.countryCode.toLowerCase()}/${toGeoSlug(row.stateCode)}/${row.citySlug}`,
      source: "cache",
    });
  }

  if (hits.length >= 4) return hits;

  try {
    await waitOsmRateSlot();
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(clean)}&format=jsonv2&addressdetails=1&limit=6`;
    const res = await fetch(url, {
      headers: { "User-Agent": OSM_UA, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return hits;
    const rows = (await res.json()) as Array<{
      display_name?: string;
      lat?: string;
      lon?: string;
      address?: Record<string, string>;
    }>;

    for (const r of rows) {
      const addr = r.address || {};
      const cc = (addr.country_code || "").toUpperCase();
      if (!cc) continue;
      const stateName = addr.state || addr.region || addr.county || cc;
      const cityName = addr.city || addr.town || addr.village || addr.municipality || stateName;
      const neighborhood = addr.suburb || addr.city_district || addr.quarter || addr.borough;
      const locality = addr.neighbourhood || addr.locality || addr.hamlet;
      const lat = Number(r.lat) || 0;
      const lng = Number(r.lon) || 0;
      const stateSlug = toGeoSlug(stateName);
      const citySlug = toGeoSlug(cityName);

      // Persist neighborhood/locality into GeoZoneCache opportunistically
      if (neighborhood || locality) {
        const sc = (stateName || cc).slice(0, 12).toUpperCase();
        const zName = neighborhood || locality || cityName;
        const zoneEntry: NeighborhoodZone = {
          slug: toGeoSlug(zName),
          name: zName,
          localities: [locality || zName],
        };
        await prisma.geoZoneCache
          .upsert({
            where: { countryCode_stateCode_citySlug: { countryCode: cc, stateCode: sc, citySlug } },
            update: { cityName },
            create: {
              countryCode: cc,
              stateCode: sc,
              citySlug,
              cityName,
              neighborhoods: JSON.stringify([zoneEntry]),
              source: "osm",
            },
          })
          .catch(() => {});
      }

      const qp = new URLSearchParams();
      if (neighborhood) qp.set("neighborhood", toGeoSlug(neighborhood));
      if (locality) qp.set("locality", locality);
      const qs = qp.toString();

      hits.push({
        label: r.display_name || `${cityName}, ${stateName}, ${cc}`,
        countryCode: cc,
        state: stateName,
        city: cityName,
        neighborhood,
        locality,
        lat,
        lng,
        href: `/prefab-rooms/${cc.toLowerCase()}/${stateSlug}/${citySlug}${qs ? `?${qs}` : ""}`,
        source: "osm",
      });
    }
  } catch {
    // Graceful degradation on Nominatim timeout
  }

  return hits;
}
