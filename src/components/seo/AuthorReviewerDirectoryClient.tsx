"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, ShieldCheck, Users, Globe, ArrowRight } from "lucide-react";
import type { CountryAuthorReviewerRecord, SeoProfileRoleType } from "@/lib/seoEngine/countryDeskGenerator";

export interface DirectoryProfileItem extends CountryAuthorReviewerRecord {
  guideCount: number;
  countryGuideCount: number;
}

export const AuthorReviewerDirectoryClient: React.FC<{
  mode: SeoProfileRoleType;
  items: DirectoryProfileItem[];
}> = ({ mode, items }) => {
  const [query, setQuery] = useState("");
  const [onlyWithGuides, setOnlyWithGuides] = useState(false);
  const [climateFilter, setClimateFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);

  const isReviewer = mode === "REVIEWER";
  const basePath = isReviewer ? "/reviewers" : "/authors";
  const pageSize = 30;

  const climateBands = useMemo(() => {
    const set = new Set<string>();
    for (const p of items) {
      if (p.climateCodeFocus) set.add(p.climateCodeFocus);
    }
    return ["ALL", ...Array.from(set).slice(0, 6)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((p) => {
      if (onlyWithGuides && p.guideCount === 0 && p.countryGuideCount === 0) return false;
      if (climateFilter !== "ALL" && p.climateCodeFocus !== climateFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.countryName.toLowerCase().includes(q) ||
        p.countryCode.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.credentials.toLowerCase().includes(q) ||
        p.localCodes.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [items, query, onlyWithGuides, climateFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5">
      {/* Search & Filter Controls */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search country (India, USA, UK, Germany, UAE...), ISO code, person name, or building code (IRC, NCC, Eurocode)..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
            />
          </div>
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWithGuides}
              onChange={(e) => {
                setOnlyWithGuides(e.target.checked);
                setPage(1);
              }}
              className="accent-emerald-600"
            />
            <span>Active Published Guides Only</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {climateBands.map((band) => (
            <button
              key={band}
              type="button"
              onClick={() => {
                setClimateFilter(band);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                climateFilter === band
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {band === "ALL" ? `All Climate & Code Zones (${items.length})` : band}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {paged.map((p) => (
          <Link
            key={`${p.countryCode}-${p.slug}`}
            href={`${basePath}/${p.slug}`}
            prefetch={false}
            className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-emerald-400 transition flex items-start gap-4 shadow-sm group"
          >
            <Image
              src={p.avatarUrl}
              alt={p.name}
              width={56}
              height={56}
              unoptimized
              className={`w-14 h-14 rounded-full border-2 object-cover shrink-0 ${
                isReviewer ? "border-cyan-400" : "border-emerald-400"
              }`}
            />
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900 group-hover:text-emerald-800 transition truncate">
                  {p.name}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${
                    isReviewer
                      ? "bg-cyan-50 border-cyan-200 text-cyan-900"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}
                >
                  <Globe className="w-2.5 h-2.5" />
                  {p.countryCode} · {p.countryName}
                </span>
              </div>

              <div className="text-xs font-semibold text-cyan-800">{p.role}</div>
              <div className="text-[11px] font-mono text-slate-600">{p.credentials}</div>
              <p className="text-xs text-slate-700 leading-relaxed line-clamp-3">
                {p.bio.replace(/\n+/g, " ")}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-600">
                  {isReviewer ? <ShieldCheck className="w-3.5 h-3.5 text-cyan-700" /> : <Users className="w-3.5 h-3.5 text-emerald-700" />}
                  {p.guideCount > 0 ? `${p.guideCount} attributed guides` : p.climateCodeFocus || "Regional Standards Desk"}
                </span>
                <span className="font-bold text-emerald-800 inline-flex items-center gap-0.5">
                  Full Bio <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-slate-200 text-xs">
          <span className="text-slate-600">
            Page {safePage} of {totalPages} · Showing {paged.length} of {filtered.length} country profiles
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((cur) => Math.max(1, cur - 1))}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold text-slate-800"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((cur) => Math.min(totalPages, cur + 1))}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold text-slate-800"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
