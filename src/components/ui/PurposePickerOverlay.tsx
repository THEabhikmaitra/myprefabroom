"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useStudioStore } from "@/store/useStudioStore";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { CatalogPresetItem } from "@/types";
import { trackDesignTelemetry } from "@/lib/browserShare";
import {
  Home,
  Trees,
  BedDouble,
  Store,
  Loader2,
  Image as ImageIcon,
  X,
  Search,
  Eye,
  Share2,
  GitFork,
  User as UserIcon,
} from "lucide-react";

const PRESET_ICONS: Record<string, any> = {
  "terrace-room": Home,
  "garden-studio": Trees,
  "guest-suite": BedDouble,
  "cafe-shop": Store,
};

interface PublicDesignRow {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  previewImage: string | null;
  viewCount: number;
  shareCount: number;
  remixCount: number;
  user?: { name?: string | null };
  versions?: Array<{ sceneJson: string; bomJson: string }>;
}

function parseApproxTotal(bomJson: string | undefined, formatFromInr: (amt: number) => string): string | null {
  try {
    const bom = bomJson ? JSON.parse(bomJson) : null;
    if (!bom?.totalCost) return null;
    return formatFromInr(Number(bom.totalCost));
  } catch {
    return null;
  }
}

export const PurposePickerOverlay: React.FC<{ initialPresets?: CatalogPresetItem[] }> = ({
  initialPresets = [],
}) => {
  const showPurposePicker = useStudioStore((state) => state.showPurposePicker);
  const setShowPurposePicker = useStudioStore((state) => state.setShowPurposePicker);
  const applyPreset = useStudioStore((state) => state.applyPreset);
  const loadScene = useStudioStore((state) => state.loadScene);
  const catalogPresets = useStudioStore((state) => state.catalogPresets);
  const catalogLoaded = useStudioStore((state) => state.catalogLoaded);
  const loadCatalog = useStudioStore((state) => state.loadCatalog);
  const { formatFromInr } = useCurrency();

  const [searchQuery, setSearchQuery] = useState("");
  const [publicDesigns, setPublicDesigns] = useState<PublicDesignRow[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(false);

  const effectivePresets = catalogPresets.length > 0 ? catalogPresets : initialPresets;
  const presetsReady = catalogLoaded || effectivePresets.length > 0;

  useEffect(() => {
    if (!showPurposePicker) return;
    let active = true;
    const fetchCommunity = () => {
      if (!active) return;
      setLoadingPublic(true);
      fetch("/api/designs?public=true", { cache: "default" })
        .then((r) => (r.ok ? r.json() : { designs: [] }))
        .then((d) => {
          if (active) setPublicDesigns(d.designs || []);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingPublic(false);
        });
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const idleId = win.requestIdleCallback(fetchCommunity, { timeout: 2800 });
      return () => {
        active = false;
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timer = window.setTimeout(fetchCommunity, 1500);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [showPurposePicker]);

  const [quickFilter, setQuickFilter] = useState<"ALL" | "BUDGET" | "HOT_ROOF" | "BUSINESS" | "STAY">("ALL");
  const q = searchQuery.trim().toLowerCase();

  const filteredPresets = useMemo(() => {
    return effectivePresets.filter((p) => {
      if (quickFilter === "BUDGET" && p.targetBudget > 450000) return false;
      if (
        quickFilter === "HOT_ROOF" &&
        !p.code.includes("terrace") &&
        !p.code.includes("rooftop") &&
        !p.code.includes("glamping")
      ) {
        return false;
      }
      if (
        quickFilter === "BUSINESS" &&
        !p.code.includes("cafe") &&
        !p.code.includes("office") &&
        !p.code.includes("kiosk") &&
        !p.code.includes("clinic")
      ) {
        return false;
      }
      if (
        quickFilter === "STAY" &&
        !p.code.includes("guest") &&
        !p.code.includes("glamping") &&
        !p.code.includes("terrace") &&
        !p.code.includes("garden")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (p.subtitle || "").toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [effectivePresets, q, quickFilter]);

  const filteredPublic = useMemo(() => {
    if (!q) return publicDesigns;
    return publicDesigns.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.description || "").toLowerCase().includes(q) ||
        (d.user?.name || "").toLowerCase().includes(q)
    );
  }, [publicDesigns, q]);

  if (!showPurposePicker) return null;

  const handleLoadPublicDesign = async (design: PublicDesignRow) => {
    const latest = design.versions?.[0];
    if (latest?.sceneJson) {
      try {
        const parsed = JSON.parse(latest.sceneJson);
        loadScene({ ...parsed, sourceDesignSlug: design.slug });
        setShowPurposePicker(false);
        trackDesignTelemetry(design.slug, "increment_view");
        return;
      } catch {
        // fallback to navigation if sceneJson malformed
      }
    }
    window.location.href = `/design/${design.slug}`;
  };

  return (
    <div className="fixed inset-0 w-full h-full z-30 flex items-center justify-center p-3 sm:p-6 bg-slate-950/60 backdrop-blur-sm">
      <div className="w-full max-w-2xl h-[min(640px,calc(100dvh-1.5rem))] bg-slate-50 border border-slate-200 rounded-2xl shadow-2xl p-4 sm:p-5 text-slate-900 overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
              Design Your Prefab Room in 3D — Pick a Starter Model
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Customize steel modules, glass, solar &amp; compare instant turnkey maker quotes in your currency.
            </p>
          </div>
          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              onClick={() => setShowPurposePicker(false)}
              className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-100 text-[11px] font-medium text-slate-700 hover:text-slate-900 transition"
            >
              Empty Plot
            </button>
            <button
              type="button"
              onClick={() => setShowPurposePicker(false)}
              aria-label="Close model picker"
              className="p-1 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Field + Quick Picked-For-You Chips */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search starter models, public designs, or creator name..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {(
              [
                { id: "ALL", label: "All Rooms" },
                { id: "BUDGET", label: "Budget Friendly" },
                { id: "HOT_ROOF", label: "Cool Hot Roofs" },
                { id: "BUSINESS", label: "Shop & Office" },
                { id: "STAY", label: "Guest & Stay" },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setQuickFilter(chip.id)}
                className={`px-2.5 py-1 rounded-full font-semibold border transition ${
                  quickFilter === chip.id
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "bg-white border-slate-300 text-slate-700 hover:border-emerald-500"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Section 1: Starter Models (from Admin) */}
        <section className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Starter Models ({filteredPresets.length})
          </div>
          {!presetsReady ? (
            <div className="py-8 flex items-center justify-center text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-800" />
            </div>
          ) : filteredPresets.length === 0 ? (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-100 text-center text-xs text-slate-600">
              No starter models match your search.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              {filteredPresets.map((preset) => {
                const Icon = PRESET_ICONS[preset.iconName || preset.code] || Home;
                return (
                  <button
                    key={preset.code}
                    type="button"
                    onClick={() => applyPreset(preset.code)}
                    className="group relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-500 bg-white text-left shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
                  >
                    {preset.thumbUrl ? (
                      <img title={preset.title} loading="lazy"
                        src={preset.thumbUrl}
                        alt={preset.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-emerald-50 via-slate-50 to-cyan-50 flex items-center justify-center">
                        <Icon className="w-8 h-8 text-emerald-600/80 group-hover:scale-110 transition" />
                        <ImageIcon className="w-3.5 h-3.5 text-slate-600 absolute top-2 right-2" />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 px-2.5 py-2 bg-white/90 backdrop-blur-sm border-t border-slate-200/80 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-700 transition">
                        {preset.title}
                      </span>
                      <span className="text-[11px] font-bold font-mono text-emerald-700 shrink-0">
                        ~{formatFromInr(preset.targetBudget > 0 ? preset.targetBudget : 360000, { compact: true })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Public Designs */}
        <section className="space-y-2 pt-2 border-t border-slate-200">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Public Community Designs ({filteredPublic.length})
          </div>
          {loadingPublic ? (
            <div className="py-6 flex items-center justify-center text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-800" />
            </div>
          ) : filteredPublic.length === 0 ? (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-100 text-center text-xs text-slate-600">
              No public designs found. Save a design as Public to share it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {filteredPublic.map((design) => {
                const price = parseApproxTotal(design.versions?.[0]?.bomJson, formatFromInr);
                return (
                  <button
                    key={design.id}
                    type="button"
                    onClick={() => handleLoadPublicDesign(design)}
                    className="group rounded-xl overflow-hidden border border-slate-200 hover:border-emerald-400 bg-white text-left transition-all flex flex-col"
                  >
                    <div className="relative h-28 w-full bg-slate-50 flex items-center justify-center overflow-hidden">
                      {design.previewImage ? (
                        <img title={design.title} loading="lazy"
                          src={design.previewImage}
                          alt={design.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      ) : (
                        <Home className="w-7 h-7 text-slate-700" />
                      )}
                      {price && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-slate-50 border border-emerald-300 text-[10px] font-mono font-bold text-emerald-800">
                          {price}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5 space-y-1.5">
                      <div className="text-xs font-bold text-slate-900 truncate group-hover:text-emerald-800">
                        {design.title}
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-600">
                        <span className="inline-flex items-center space-x-1 truncate">
                          <UserIcon className="w-3 h-3 text-slate-600 shrink-0" />
                          <span className="truncate">{design.user?.name || "Creator"}</span>
                        </span>
                        <div className="flex items-center space-x-2 font-mono shrink-0">
                          <span className="inline-flex items-center space-x-0.5" title="Views">
                            <Eye className="w-3 h-3 text-cyan-800" />
                            <span>{design.viewCount}</span>
                          </span>
                          <span className="inline-flex items-center space-x-0.5" title="Shares">
                            <Share2 className="w-3 h-3 text-emerald-800" />
                            <span>{design.shareCount}</span>
                          </span>
                          <span className="inline-flex items-center space-x-0.5" title="Remixes">
                            <GitFork className="w-3 h-3 text-amber-800" />
                            <span>{design.remixCount}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
