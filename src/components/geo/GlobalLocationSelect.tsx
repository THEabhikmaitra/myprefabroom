"use client";

import React, { useEffect, useState } from "react";
import { Globe2, Loader2, Search } from "lucide-react";

export interface SelectedGlobalLocation {
  countryCode: string;
  countryName: string;
  stateCode: string;
  stateName: string;
  cityName: string;
  neighborhood?: string;
  locality?: string;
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
  label = "Global Country, State, City & Locality",
}: {
  onSelect: (loc: SelectedGlobalLocation) => void;
  compact?: boolean;
  label?: string;
}) {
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

  if (compact && !open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full py-2 px-3 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 transition"
      >
        <Globe2 className="w-3.5 h-3.5 text-emerald-700" />
        <span>Select Country / State / City / Locality (Global)</span>
      </button>
    );
  }

  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-300 space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-slate-900 flex items-center gap-1.5">
          <Globe2 className="w-3.5 h-3.5 text-emerald-700" />
          <span>{label}</span>
        </span>
        {compact && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-[11px] font-semibold text-slate-600 hover:text-slate-900"
          >
            Collapse
          </button>
        )}
      </div>

      {/* Autocomplete Search */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any global city, neighborhood or locality..."
          className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 placeholder-slate-500 text-xs"
        />
        {searching && (
          <Loader2 className="w-3.5 h-3.5 text-emerald-700 animate-spin absolute right-2.5 top-1/2 -translate-y-1/2" />
        )}
      </div>

      {hits.length > 0 && (
        <div className="rounded-lg bg-white border border-slate-300 divide-y divide-slate-200 max-h-40 overflow-y-auto">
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
              className="w-full text-left px-2.5 py-1.5 hover:bg-emerald-50 text-slate-800 text-[11px] font-medium truncate"
            >
              {h.label}
            </button>
          ))}
        </div>
      )}

      {/* Cascading Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          aria-label="Select Country"
          value={countryCode}
          onChange={(e) => setCountryCode(e.target.value)}
          className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
        >
          <option value="">Country ({countries.length || "..."})</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag ? `${c.flag} ` : ""}{c.name} ({c.code})
            </option>
          ))}
        </select>

        <select
          aria-label="Select State or Region"
          value={stateCode}
          onChange={(e) => setStateCode(e.target.value)}
          disabled={states.length === 0}
          className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs disabled:bg-slate-100"
        >
          <option value="">State / Region ({states.length})</option>
          {states.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Select City or Town"
          value={citySlug}
          onChange={(e) => setCitySlug(e.target.value)}
          disabled={cities.length === 0}
          className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs disabled:bg-slate-100"
        >
          <option value="">City / Town ({cities.length})</option>
          {cities.map((ct) => (
            <option key={ct.slug} value={ct.slug}>
              {ct.name}
            </option>
          ))}
        </select>
      </div>

      {zones.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <select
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
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
          >
            <option value="">Neighborhood / District (optional)</option>
            {zones.map((z) => (
              <option key={z.slug} value={z.slug}>
                {z.name}
              </option>
            ))}
          </select>

          <select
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
            className="px-2 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs disabled:bg-slate-100"
          >
            <option value="">Locality / Street Area (optional)</option>
            {(activeZone?.localities || []).map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
