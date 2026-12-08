"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Globe2, Loader2, MapPin, Search } from "lucide-react";

export interface SimpleCountryOption {
  code: string;
  slug: string;
  name: string;
  flag: string;
  currency: string;
}

interface SimpleStateOption {
  code: string;
  slug: string;
  name: string;
}

interface SimpleCityOption {
  slug: string;
  name: string;
  lat: number;
  lng: number;
}

interface SimpleZoneOption {
  slug: string;
  name: string;
  localities: string[];
}

interface AutocompleteHit {
  label: string;
  href: string;
  kind?: string;
  source?: string;
}

export function GlobalLocationExplorer({
  initialCountries,
}: {
  initialCountries: SimpleCountryOption[];
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [offlineHits, setOfflineHits] = useState<AutocompleteHit[]>([]);
  const [osmHits, setOsmHits] = useState<AutocompleteHit[]>([]);

  const [countryCode, setCountryCode] = useState("IN");
  const [states, setStates] = useState<SimpleStateOption[]>([]);
  const [stateCode, setStateCode] = useState("");
  const [cities, setCities] = useState<SimpleCityOption[]>([]);
  const [citySlug, setCitySlug] = useState("");
  const [zones, setZones] = useState<SimpleZoneOption[]>([]);
  const [zoneSource, setZoneSource] = useState<string>("");
  const [loadingStep, setLoadingStep] = useState<string | null>(null);
  const [userSelected, setUserSelected] = useState(false);

  // Debounced global autocomplete (Countries, States, Cities, OSM Neighborhoods/Localities)
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setOfflineHits([]);
      setOsmHits([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/locations/autocomplete?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setOfflineHits(data.results || []);
          setOsmHits(data.osmResults || []);
        }
      } catch {
      } finally {
        setSearching(false);
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [query]);

  // Load states when country changes (defer initial non-interactive fetch cleanly so TBT stays near zero)
  useEffect(() => {
    if (!countryCode) return;
    let active = true;
    const runStatesFetch = () => {
      if (!active) return;
      setLoadingStep("states");
      setStates([]);
      setStateCode("");
      setCities([]);
      setCitySlug("");
      setZones([]);
      fetch(`/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!active || !d) return;
          const list: SimpleStateOption[] = d.states || [];
          setStates(list);
          if (list.length > 0) setStateCode(list[0].code);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingStep(null);
        });
    };

    if (userSelected) {
      runStatesFetch();
      return () => {
        active = false;
      };
    }

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(runStatesFetch, { timeout: 2500 });
      return () => {
        active = false;
        win.cancelIdleCallback?.(idleId);
      };
    }
    const timer = window.setTimeout(runStatesFetch, 900);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [countryCode, userSelected]);

  // Load cities when state changes
  useEffect(() => {
    if (!countryCode || !stateCode) return;
    let active = true;
    setLoadingStep("cities");
    setCities([]);
    setCitySlug("");
    setZones([]);
    fetch(
      `/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        const list: SimpleCityOption[] = d.cities || [];
        setCities(list);
        if (list.length > 0) setCitySlug(list[0].slug);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStep(null);
      });
    return () => {
      active = false;
    };
  }, [countryCode, stateCode]);

  // Load neighborhoods & localities when city changes
  useEffect(() => {
    if (!countryCode || !stateCode || !citySlug) return;
    let active = true;
    setLoadingStep("zones");
    setZones([]);
    fetch(
      `/api/locations/hierarchy?country=${encodeURIComponent(countryCode)}&state=${encodeURIComponent(stateCode)}&city=${encodeURIComponent(citySlug)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setZones(d.zones || []);
        setZoneSource(d.source || "");
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStep(null);
      });
    return () => {
      active = false;
    };
  }, [countryCode, stateCode, citySlug]);

  const selectedCountry = initialCountries.find((c) => c.code === countryCode);
  const selectedState = states.find((s) => s.code === stateCode);
  const selectedCity = cities.find((c) => c.slug === citySlug);
  const safePathSegment = (raw: string) => raw.toLowerCase().replace(/[^a-z0-9-]/g, "");
  const cleanCountrySeg = safePathSegment(countryCode);
  const cleanStateSeg = safePathSegment(selectedState?.slug || stateCode);
  const cleanCitySeg = safePathSegment(citySlug);
  const cityHubHref =
    cleanCountrySeg && cleanStateSeg && cleanCitySeg
      ? `/prefab-rooms/${cleanCountrySeg}/${cleanStateSeg}/${cleanCitySeg}`
      : "/prefab-rooms";

  return (
    <div className="space-y-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
      {/* Live Global Search */}
      <div className="space-y-2">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Search className="w-3.5 h-3.5 text-emerald-700" />
          <span>Instant Global Search (All Countries, States, Cities, Neighborhoods &amp; Localities)</span>
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type any country, state, city, neighborhood, or street locality (e.g. Koramangala, SoHo, Bondi, Jumeirah)..."
            className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
          />
          {searching && (
            <Loader2 className="w-4 h-4 text-emerald-700 animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {(offlineHits.length > 0 || osmHits.length > 0) && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 divide-y divide-slate-200 max-h-72 overflow-y-auto">
            {[...offlineHits, ...osmHits].slice(0, 12).map((hit, idx) => (
              <Link title={`Explore ${hit.label}`}
                key={`${hit.href}-${idx}`}
                href={hit.href}
                className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-emerald-50 text-slate-800 transition"
              >
                <span className="font-medium truncate pr-3">{hit.label}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-300 text-emerald-800 shrink-0 uppercase">
                  {hit.kind || hit.source || "zone"}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Cascading Country -> State -> City Drilldown */}
      <div className="pt-2 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2 min-h-[20px]">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 min-w-0 truncate">
            <Globe2 className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
            <span className="truncate">Hierarchy Drill-Down ({initialCountries.length} Countries)</span>
          </span>
          <span className="text-[11px] text-slate-600 inline-flex items-center justify-end gap-1 shrink-0 whitespace-nowrap w-24">
            {loadingStep ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>{loadingStep}...</span>
              </>
            ) : null}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="space-y-1">
            <label htmlFor="gle-country" className="font-semibold text-slate-700 block">1. Country</label>
            <select
              id="gle-country"
              aria-label="Country"
              value={countryCode}
              onChange={(e) => {
                setUserSelected(true);
                setCountryCode(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              {initialCountries.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag ? `${c.flag} ` : ""}{c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="gle-state" className="font-semibold text-slate-700 block">2. State / Province ({states.length})</label>
            <select
              id="gle-state"
              aria-label="State or Province"
              value={stateCode}
              onChange={(e) => {
                setUserSelected(true);
                setStateCode(e.target.value);
              }}
              disabled={states.length === 0}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:bg-slate-100"
            >
              {states.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="gle-city" className="font-semibold text-slate-700 block">3. City / Town ({cities.length})</label>
            <select
              id="gle-city"
              aria-label="City or Town"
              value={citySlug}
              onChange={(e) => {
                setUserSelected(true);
                setCitySlug(e.target.value);
              }}
              disabled={cities.length === 0}
              className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-700 disabled:bg-slate-100"
            >
              {cities.map((ct) => (
                <option key={ct.slug} value={ct.slug}>
                  {ct.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Link title="Open City Prefab Hub"
              href={cityHubHref}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-center inline-flex items-center justify-center gap-1.5 transition shadow-sm"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Open {userSelected ? (selectedCity?.name || selectedState?.name || selectedCountry?.name || "Zone") : "Location"} Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Live Neighborhoods & Localities for Selected City (only expands after user selects to avoid CLS) */}
        {userSelected && zones.length > 0 && (
          <div className="pt-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-cyan-700" />
                <span>
                  Neighborhoods &amp; Localities in {selectedCity?.name}, {selectedState?.name}
                </span>
              </span>
              {zoneSource && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700">
                  source: {zoneSource}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {zones.map((z) => (
                <div
                  key={z.slug}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2"
                >
                  <Link title={`Explore Prefab Options in ${z.name}`}
                    href={`${cityHubHref}/${encodeURIComponent(z.slug)}`}
                    className="block text-xs font-extrabold text-slate-900 hover:text-emerald-700 transition"
                  >
                    {z.name}
                  </Link>
                  <div className="flex flex-wrap gap-1.5">
                    {z.localities.map((loc) => {
                      const locSlug = loc
                        .normalize("NFD")
                        .replace(/[\u0300-\u036f]/g, "")
                        .toLowerCase()
                        .trim()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-+|-+$/g, "");
                      return (
                        <Link title={`Prefab Quotes in ${loc}`}
                          key={loc}
                          href={`${cityHubHref}/${encodeURIComponent(z.slug)}/${encodeURIComponent(locSlug)}`}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-800 hover:border-emerald-600 hover:text-emerald-800 transition"
                        >
                          {loc}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
