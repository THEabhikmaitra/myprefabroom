"use client";

import React, { useEffect, useId, useState } from "react";
import { Crosshair, Globe2, Loader2, MapPin, Search } from "lucide-react";

export interface SelectedGlobalLocation {
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string;
  cityName: string;
  neighborhood?: string;
  locality?: string;
  streetAddress?: string;
  postalCode?: string;
  lat: number;
  lng: number;
  formattedCity: string;
}

interface CountryOpt {
  code: string;
  name: string;
  flag: string;
}

interface StateOpt {
  code: string;
  name: string;
}

interface CityOpt {
  slug: string;
  name: string;
  lat: number;
  lng: number;
}

interface ZoneOpt {
  slug: string;
  name: string;
  localities: string[];
}

interface AutocompleteItem {
  label: string;
  countryCode: string;
  countryName?: string;
  stateCode?: string;
  stateName?: string;
  state?: string;
  cityName?: string;
  city?: string;
  neighborhood?: string;
  locality?: string;
  lat: number;
  lng: number;
}

export function GlobalLocationSelect({
  onSelect,
  compact = false,
  enableGps = false,
  label = "Global Country, State, City & Locality",
}: {
  onSelect: (loc: SelectedGlobalLocation) => void;
  compact?: boolean;
  enableGps?: boolean;
  label?: string;
}) {
  const uid = useId();
  const [open, setOpen] = useState(!compact);
  const [countries, setCountries] = useState<CountryOpt[]>([]);
  const [countryCode, setCountryCode] = useState("");
  const [states, setStates] = useState<StateOpt[]>([]);
  const [stateCode, setStateCode] = useState("");
  const [cities, setCities] = useState<CityOpt[]>([]);
  const [citySlug, setCitySlug] = useState("");
  const [zones, setZones] = useState<ZoneOpt[]>([]);
  const [neighborhoodSlug, setNeighborhoodSlug] = useState("");
  const [locality, setLocality] = useState("");

  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [hits, setHits] = useState<AutocompleteItem[]>([]);

  useEffect(() => {
    if (!open || countries.length > 0) return;
    fetch("/api/locations/hierarchy")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.countries) setCountries(d.countries);
      })
      .catch(() => {});
  }, [open, countries.length]);

  useEffect(() => {
    if (!countryCode) {
      setStates([]);
      setStateCode("");
      return;
    }
    setStates([]);
    setStateCode("");
    setCities([]);
    setCitySlug("");
    setZones([]);
    fetch(`/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.states) setStates(d.states);
      })
      .catch(() => {});
  }, [countryCode]);

  useEffect(() => {
    if (!countryCode || !stateCode) {
      setCities([]);
      setCitySlug("");
      return;
    }
    setCities([]);
    setCitySlug("");
    setZones([]);
    fetch(
      `/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.cities) setCities(d.cities);
      })
      .catch(() => {});
  }, [countryCode, stateCode]);

  useEffect(() => {
    if (!countryCode || !stateCode || !citySlug) {
      setZones([]);
      return;
    }
    const cName = countries.find((c) => c.code === countryCode)?.name || countryCode;
    const sName = states.find((s) => s.code === stateCode)?.name || stateCode;
    const ct = cities.find((x) => x.slug === citySlug);
    if (!ct) return;

    fetch(
      `/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}&city=${encodeURIComponent(citySlug)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.zones) setZones(d.zones);
      })
      .catch(() => {});

    onSelect({
      countryCode,
      countryName: cName,
      stateCode,
      stateName: sName,
      cityName: ct.name,
      lat: ct.lat,
      lng: ct.lng,
      formattedCity: `${ct.name}, ${sName}, ${countryCode}`,
    });
  }, [citySlug]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/locations/autocomplete?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setHits([...(data.results || []), ...(data.osmResults || [])].slice(0, 8));
        }
      } catch {
      } finally {
        setSearching(false);
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [query]);

  const activeZone = zones.find((z) => z.slug === neighborhoodSlug);

  const handleDetectGps = () => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setGpsNotice("Location permission unavailable on this browser — search or pick your city below.");
      return;
    }
    setDetectingGps(true);
    setGpsNotice(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locations/autocomplete?lat=${encodeURIComponent(String(pos.coords.latitude))}&lng=${encodeURIComponent(String(pos.coords.longitude))}`
          );
          const data = await res.json().catch(() => ({}));
          const rev = data?.reverse;
          if (!rev?.cityName) {
            throw new Error("Could not resolve nearby city from GPS.");
          }
          const parts = [rev.locality, rev.neighborhood, rev.cityName, rev.stateName, rev.countryCode].filter(Boolean);
          onSelect({
            countryCode: rev.countryCode,
            countryName: rev.countryName || rev.countryCode,
            stateCode: rev.stateCode || rev.stateName || "",
            stateName: rev.stateName || rev.stateCode || "",
            cityName: rev.cityName,
            neighborhood: rev.neighborhood,
            locality: rev.locality,
            streetAddress: rev.streetAddress,
            postalCode: rev.postalCode,
            lat: rev.lat,
            lng: rev.lng,
            formattedCity: Array.from(new Set(parts)).join(", "),
          });
          setGpsNotice(null);
        } catch {
          setGpsNotice("GPS detected, but city lookup timed out — type your city name in the box below.");
        } finally {
          setDetectingGps(false);
        }
      },
      () => {
        setDetectingGps(false);
        setGpsNotice("GPS permission blocked or unavailable — search or choose your city below.");
      },
      { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 }
    );
  };

  if (compact && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full min-h-[48px] py-2.5 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-300 text-xs sm:text-sm font-semibold text-slate-800 flex items-center justify-center gap-2 transition"
      >
        <Globe2 className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>Select Country / State / City / Locality (Global)</span>
      </button>
    );
  }

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-300 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-slate-900 flex items-center gap-1.5">
          <Globe2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{label}</span>
        </span>
        <div className="flex items-center gap-2">
          {enableGps && (
            <button
              type="button"
              disabled={detectingGps}
              onClick={handleDetectGps}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition disabled:opacity-60"
            >
              {detectingGps ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Crosshair className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{detectingGps ? "Finding GPS..." : "Use My Current Location"}</span>
            </button>
          )}
          {compact && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[36px] px-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              Collapse
            </button>
          )}
        </div>
      </div>

      {gpsNotice && (
        <p role="status" aria-live="polite" className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {gpsNotice}
        </p>
      )}

      {/* Autocomplete Search */}
      <search>
        <label htmlFor={`${uid}-search`} className="block text-[11px] font-medium text-slate-700 mb-1">
          Fast Search (City, Neighborhood, or Town)
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={`${uid}-search`}
            name="locationSearch"
            type="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type city name (e.g. Pune, Austin, London)..."
            className="w-full min-h-[48px] sm:min-h-[42px] pl-9 pr-9 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-600"
          />
          {searching && (
            <Loader2 className="w-4 h-4 text-emerald-700 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          )}
        </div>
      </search>

      {hits.length > 0 && (
        <div className="rounded-xl bg-white border border-slate-300 divide-y divide-slate-200 max-h-52 overflow-y-auto shadow-sm">
          {hits.map((h, i) => (
            <button
              key={`${h.label}-${i}`}
              type="button"
              onClick={() => {
                const cName = h.cityName || h.city || h.stateName || h.state || h.countryCode;
                const sName = h.stateName || h.state || "";
                const parts = [h.locality, h.neighborhood, cName, sName, h.countryCode].filter(Boolean);
                onSelect({
                  countryCode: h.countryCode,
                  countryName: h.countryName || h.countryCode,
                  stateCode: h.stateCode || sName,
                  stateName: sName,
                  cityName: cName,
                  neighborhood: h.neighborhood,
                  locality: h.locality,
                  lat: h.lat,
                  lng: h.lng,
                  formattedCity: Array.from(new Set(parts)).join(", "),
                });
                setHits([]);
                setQuery("");
              }}
              className="w-full min-h-[44px] text-left px-3 py-2 hover:bg-emerald-50 text-slate-800 text-xs sm:text-sm font-medium flex items-center gap-2"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{h.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Cascading Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label htmlFor={`${uid}-country`} className="block text-[11px] font-medium text-slate-700 mb-1">
            1. Country
          </label>
          <select
            id={`${uid}-country`}
            name="locationCountry"
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value)}
            className="w-full min-h-[48px] sm:min-h-[40px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-base sm:text-xs"
          >
            <option value="">Country ({countries.length || "..."})</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag ? `${c.flag} ` : ""}{c.name} ({c.code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${uid}-state`} className="block text-[11px] font-medium text-slate-700 mb-1">
            2. State / Region
          </label>
          <select
            id={`${uid}-state`}
            name="locationState"
            value={stateCode}
            onChange={(e) => setStateCode(e.target.value)}
            disabled={states.length === 0}
            className="w-full min-h-[48px] sm:min-h-[40px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-base sm:text-xs disabled:bg-slate-100"
          >
            <option value="">State / Region ({states.length})</option>
            {states.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${uid}-city`} className="block text-[11px] font-medium text-slate-700 mb-1">
            3. City / Town
          </label>
          <select
            id={`${uid}-city`}
            name="locationCity"
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            disabled={cities.length === 0}
            className="w-full min-h-[48px] sm:min-h-[40px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-base sm:text-xs disabled:bg-slate-100"
          >
            <option value="">City / Town ({cities.length})</option>
            {cities.map((ct) => (
              <option key={ct.slug} value={ct.slug}>
                {ct.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {zones.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${uid}-zone`} className="block text-[11px] font-medium text-slate-700 mb-1">
              Neighborhood (Optional)
            </label>
            <select
              id={`${uid}-zone`}
              name="locationNeighborhood"
              value={neighborhoodSlug}
              onChange={(e) => {
                const slug = e.target.value;
                setNeighborhoodSlug(slug);
                setLocality("");
                const z = zones.find((x) => x.slug === slug);
                const cName = countries.find((c) => c.code === countryCode)?.name || countryCode;
                const sName = states.find((s) => s.code === stateCode)?.name || stateCode;
                const ct = cities.find((x) => x.slug === citySlug);
                if (ct) {
                  onSelect({
                    countryCode,
                    countryName: cName,
                    stateCode,
                    stateName: sName,
                    cityName: ct.name,
                    neighborhood: z?.name,
                    lat: ct.lat,
                    lng: ct.lng,
                    formattedCity: z ? `${z.name}, ${ct.name}, ${countryCode}` : `${ct.name}, ${sName}, ${countryCode}`,
                  });
                }
              }}
              className="w-full min-h-[48px] sm:min-h-[40px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-base sm:text-xs"
            >
              <option value="">Neighborhood / District</option>
              {zones.map((z) => (
                <option key={z.slug} value={z.slug}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${uid}-locality`} className="block text-[11px] font-medium text-slate-700 mb-1">
              Area / Street Zone (Optional)
            </label>
            <select
              id={`${uid}-locality`}
              name="locationLocality"
              value={locality}
              disabled={!activeZone}
              onChange={(e) => {
                const loc = e.target.value;
                setLocality(loc);
                const cName = countries.find((c) => c.code === countryCode)?.name || countryCode;
                const sName = states.find((s) => s.code === stateCode)?.name || stateCode;
                const ct = cities.find((x) => x.slug === citySlug);
                if (ct) {
                  onSelect({
                    countryCode,
                    countryName: cName,
                    stateCode,
                    stateName: sName,
                    cityName: ct.name,
                    neighborhood: activeZone?.name,
                    locality: loc,
                    lat: ct.lat,
                    lng: ct.lng,
                    formattedCity: loc ? `${loc}, ${ct.name}, ${countryCode}` : `${ct.name}, ${sName}, ${countryCode}`,
                  });
                }
              }}
              className="w-full min-h-[48px] sm:min-h-[40px] px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 text-base sm:text-xs disabled:bg-slate-100"
            >
              <option value="">Locality / Street Area</option>
              {(activeZone?.localities || []).map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
    </div>
  );
}
