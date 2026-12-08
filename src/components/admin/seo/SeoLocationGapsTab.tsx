"use client";

import React from "react";
import Link from "next/link";
import { Loader2, MapPin, Plus } from "lucide-react";

interface SeoLocationGapsTabProps {
  locationGaps: any[];
  locationGapSummary: {
    totalTracked: number;
    needingBlogs: number;
    indexedReady: number;
    curatedNeedingBlogs: number;
  } | null;
  locGapFilter: "NEEDS_BLOGS" | "ALL" | "INDEXED";
  setLocGapFilter: (v: "NEEDS_BLOGS" | "ALL" | "INDEXED") => void;
  locGapSearch: string;
  setLocGapSearch: (v: string) => void;
  queueingLocKey: string | null;
  onQueueTopLocationGaps: () => void;
  onQueueLocationBlogs: (gap: any) => void;
}

export const SeoLocationGapsTab: React.FC<SeoLocationGapsTabProps> = ({
  locationGaps,
  locationGapSummary,
  locGapFilter,
  setLocGapFilter,
  locGapSearch,
  setLocGapSearch,
  queueingLocKey,
  onQueueTopLocationGaps,
  onQueueLocationBlogs,
}) => {
  const needle = locGapSearch.trim().toLowerCase();
  const filteredGaps = locationGaps.filter((g) => {
    if (locGapFilter === "NEEDS_BLOGS" && g.missingBlogsNeeded <= 0) return false;
    if (locGapFilter === "INDEXED" && !g.indexReady) return false;
    if (
      needle &&
      !`${g.cityName} ${g.stateName} ${g.countryName} ${g.countryCode} ${g.canonicalPath}`
        .toLowerCase()
        .includes(needle)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <span>Location Content Gaps (Min 3 Local Blogs Where Vendors = 0)</span>
          </h3>
          <p className="text-[11px] text-slate-600">
            Locations without approved local makers stay 200 OK (noindex until &ge;3 city blogs go live) so empty pages never trigger thin-page GSC drops.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {locationGapSummary && (
            <div className="flex items-center gap-1.5 font-mono text-[10px]">
              <span className="px-2 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold">
                Tracked: {locationGapSummary.totalTracked}
              </span>
              <span className="px-2 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold">
                Needs Blogs: {locationGapSummary.needingBlogs}
              </span>
              <span className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold">
                Index Ready: {locationGapSummary.indexedReady}
              </span>
            </div>
          )}
          <button
            type="button"
            disabled={queueingLocKey !== null || !locationGaps.some((g) => g.missingBlogsNeeded > 0)}
            onClick={onQueueTopLocationGaps}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            {queueingLocKey === "__TOP_GAPS__" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>Queue Top 5 Gap Cities (3 Blogs Each)</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <input
          type="search"
          placeholder="Filter cities/countries (e.g. Mumbai, Texas, Sydney, London)..."
          value={locGapSearch}
          onChange={(e) => setLocGapSearch(e.target.value)}
          className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-500"
        />
        {(
          [
            { id: "NEEDS_BLOGS", label: "Needs <3 Blogs" },
            { id: "INDEXED", label: "Index Ready" },
            { id: "ALL", label: "All Tracked" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLocGapFilter(tab.id)}
            className={`px-2.5 py-1.5 rounded-lg font-bold ${
              locGapFilter === tab.id
                ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                : "bg-slate-50 text-slate-600 border border-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
        {filteredGaps.slice(0, 60).map((gap) => (
          <div
            key={gap.key}
            className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2 text-[11px]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">
                  {gap.cityName}, {gap.stateName} ({gap.countryCode})
                </div>
                <Link
                  title={`Open ${gap.cityName}, ${gap.stateName} hub`}
                  href={gap.canonicalPath}
                  target="_blank"
                  className="text-[10px] font-mono text-cyan-800 hover:underline truncate block"
                >
                  {gap.canonicalPath}
                </Link>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                  gap.indexReady ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                }`}
              >
                {gap.indexReady ? "INDEX" : "NOINDEX"}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
              <div className="flex items-center gap-1.5 font-mono text-slate-700">
                <span>Makers: {gap.directVendorCount}</span>
                <span>•</span>
                <span className={gap.cityBlogCount >= 3 ? "text-emerald-700 font-bold" : "text-amber-700 font-bold"}>
                  Blogs: {gap.cityBlogCount}/3
                </span>
                {gap.queuedBlogCount > 0 && <span className="text-cyan-700">({gap.queuedBlogCount} queued)</span>}
              </div>

              {gap.missingBlogsNeeded > 0 ? (
                <button
                  type="button"
                  disabled={queueingLocKey !== null}
                  onClick={() => onQueueLocationBlogs(gap)}
                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-40"
                >
                  {queueingLocKey === gap.key
                    ? "Queueing..."
                    : gap.queuedBlogCount >= gap.missingBlogsNeeded
                    ? "Queued"
                    : `+ Queue ${gap.missingBlogsNeeded} Blogs`}
                </button>
              ) : (
                <span className="text-emerald-700 font-semibold">Covered</span>
              )}
            </div>
          </div>
        ))}
        {filteredGaps.length === 0 && (
          <div className="col-span-full text-center py-8 text-xs text-slate-500">
            No locations match this filter yet.
          </div>
        )}
      </div>
    </div>
  );
};
