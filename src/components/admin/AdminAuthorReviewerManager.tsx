"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Users,
  ShieldCheck,
  Search,
  Sparkles,
  Loader2,
  Database,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Globe,
  RotateCcw,
} from "lucide-react";

interface ProfileRow {
  id?: string;
  slug: string;
  profileType: "AUTHOR" | "REVIEWER";
  countryCode: string;
  countryName: string;
  name: string;
  role: string;
  credentials: string;
  licenseNumber: string | null;
  bio: string;
  climateCodeFocus: string;
  specialties: string[];
  localCodes: string[];
  verificationScope: string;
  avatarUrl: string;
  sameAs: string[];
  isVerifiedHuman: boolean;
  isActive: boolean;
  inDatabase: boolean;
  guideCount: number;
  countryGuideCount: number;
}

export const AdminAuthorReviewerManager: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [stats, setStats] = useState<{
    totalProfiles: number;
    totalCountries: number;
    dbStoredCount: number;
    totalPublishedGuides: number;
  }>({ totalProfiles: 502, totalCountries: 251, dbStoredCount: 0, totalPublishedGuides: 0 });
  const [pagination, setPagination] = useState({ page: 1, pageSize: 24, totalFiltered: 0, totalPages: 1 });

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "AUTHOR" | "REVIEWER">("ALL");
  const [onlyWithGuides, setOnlyWithGuides] = useState(false);

  const [seeding, setSeeding] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [editing, setEditing] = useState<ProfileRow | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [enrichingBio, setEnrichingBio] = useState(false);

  const [formState, setFormState] = useState({
    name: "",
    role: "",
    credentials: "",
    licenseNumber: "",
    climateCodeFocus: "",
    bio: "",
    specialtiesText: "",
    localCodesText: "",
    verificationScope: "",
    avatarUrl: "",
    sameAsText: "",
    isVerifiedHuman: false,
  });

  const loadProfiles = useCallback(
    async (targetPage = 1) => {
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          page: String(targetPage),
          pageSize: "24",
          profileType: roleFilter,
          onlyWithGuides: String(onlyWithGuides),
        });
        if (query.trim()) sp.set("q", query.trim());

        const res = await fetch(`/api/admin/seo/profiles?${sp.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load profiles");
        setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
        if (data.stats) setStats(data.stats);
        if (data.pagination) setPagination(data.pagination);
      } catch (err: any) {
        onNotify(`Profiles error: ${err.message}`);
      } finally {
        setLoading(false);
      }
    },
    [query, roleFilter, onlyWithGuides, onNotify]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      void loadProfiles(1);
    }, 180);
    return () => clearTimeout(t);
  }, [loadProfiles]);

  const openEditor = (p: ProfileRow) => {
    setEditing(p);
    setFormState({
      name: p.name,
      role: p.role,
      credentials: p.credentials,
      licenseNumber: p.licenseNumber || "",
      climateCodeFocus: p.climateCodeFocus || "",
      bio: p.bio,
      specialtiesText: (p.specialties || []).join("\n"),
      localCodesText: (p.localCodes || []).join("\n"),
      verificationScope: p.verificationScope || "",
      avatarUrl: p.avatarUrl || "",
      sameAsText: (p.sameAs || []).join("\n"),
      isVerifiedHuman: Boolean(p.isVerifiedHuman),
    });
  };

  const handleSeedAllCountries = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/admin/seo/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEED_ALL_COUNTRIES", overwrite: false }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Seed failed");
      onNotify(
        `Seeded ${data.totalDefaults} country profiles (${data.insertedCount} new inserted, ${data.updatedCount} updated).`
      );
      await loadProfiles(pagination.page);
    } catch (err: any) {
      onNotify(`Seed failed: ${err.message}`);
    } finally {
      setSeeding(false);
    }
  };

  const handleBackfillByGeo = async () => {
    setBackfilling(true);
    try {
      const res = await fetch("/api/admin/seo/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "BACKFILL_POSTS_BY_GEO" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Backfill failed");
      onNotify(
        `Backfilled ${data.updatedDbCount} DB posts & ${data.updatedFileCount} guide JSONs with country-specific Authors & Reviewers.`
      );
      await loadProfiles(pagination.page);
    } catch (err: any) {
      onNotify(`Backfill failed: ${err.message}`);
    } finally {
      setBackfilling(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/admin/seo/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "UPSERT_PROFILE",
          countryCode: editing.countryCode,
          countryName: editing.countryName,
          profileType: editing.profileType,
          slug: editing.slug,
          name: formState.name,
          role: formState.role,
          credentials: formState.credentials,
          licenseNumber: formState.licenseNumber || null,
          climateCodeFocus: formState.climateCodeFocus,
          bio: formState.bio,
          specialties: formState.specialtiesText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          localCodes: formState.localCodesText
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean),
          verificationScope: formState.verificationScope,
          avatarUrl: formState.avatarUrl,
          sameAs: formState.sameAsText
            .split(/[\n,]/)
            .map((s) => s.trim())
            .filter(Boolean),
          isVerifiedHuman: formState.isVerifiedHuman,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      onNotify(`Saved ${editing.countryCode} ${editing.profileType}: ${data.profile.name}`);
      setEditing(null);
      await loadProfiles(pagination.page);
    } catch (err: any) {
      onNotify(`Save error: ${err.message}`);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAiEnrich = async () => {
    if (!editing) return;
    setEnrichingBio(true);
    try {
      const res = await fetch("/api/admin/seo/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "AI_ENRICH_BIO",
          countryCode: editing.countryCode,
          profileType: editing.profileType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI enrich failed");
      const p: ProfileRow = data.profile;
      setFormState({
        ...formState,
        role: p.role,
        credentials: p.credentials,
        bio: p.bio,
        verificationScope: p.verificationScope,
        specialtiesText: (p.specialties || []).join("\n"),
        localCodesText: (p.localCodes || []).join("\n"),
      });
      onNotify(`AI enriched ${p.countryCode} ${p.profileType} via ${data.engineUsed}`);
      await loadProfiles(pagination.page);
    } catch (err: any) {
      onNotify(`AI Enrich failed: ${err.message}`);
    } finally {
      setEnrichingBio(false);
    }
  };

  const handleResetToDefault = async (p: ProfileRow) => {
    if (!p.id) return;
    try {
      const res = await fetch(`/api/admin/seo/profiles?id=${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to reset DB override");
      onNotify(`Reset ${p.countryCode} ${p.profileType} to regional default desk.`);
      await loadProfiles(pagination.page);
    } catch (err: any) {
      onNotify(`Reset failed: ${err.message}`);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Header + Stats + Global Actions */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-700" />
              <h2 className="text-lg font-extrabold text-slate-900">
                Country Authors &amp; Technical Reviewers (`250+` Countries)
              </h2>
            </div>
            <p className="text-slate-600 mt-0.5">
              `1` localized Author + `1` Technical Reviewer per country — indexed public archive pages with climate, building-code &amp; porta-cabin logistics E-E-A-T bios.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/authors"
              target="_blank"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold inline-flex items-center gap-1"
            >
              <span>/authors</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <Link
              href="/reviewers"
              target="_blank"
              className="px-3 py-1.5 rounded-xl bg-cyan-50 border border-cyan-200 hover:bg-cyan-100 text-cyan-900 font-bold inline-flex items-center gap-1"
            >
              <span>/reviewers</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedAllCountries}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {seeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              <span>Seed 250+ Countries to DB</span>
            </button>
            <button
              type="button"
              disabled={backfilling}
              onClick={handleBackfillByGeo}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {backfilling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Backfill All {stats.totalPublishedGuides} Guides by Country</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-600">Covered Countries + GLOBAL</div>
            <div className="text-xl font-black font-mono text-slate-900">{stats.totalCountries}</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-600">Total Indexed Profiles</div>
            <div className="text-xl font-black font-mono text-emerald-800">{stats.totalProfiles}</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-600">Persisted in DB</div>
            <div className="text-xl font-black font-mono text-cyan-800">{stats.dbStoredCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] text-slate-600">Published Guides</div>
            <div className="text-xl font-black font-mono text-slate-900">{stats.totalPublishedGuides}</div>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search country name, ISO code (US, GB, IN, AE...), or author/reviewer name..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900"
            />
          </div>
          {(["ALL", "AUTHOR", "REVIEWER"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-2 rounded-xl font-bold border ${
                roleFilter === r
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              {r === "ALL" ? "Authors & Reviewers" : r === "AUTHOR" ? "Authors Only" : "Reviewers Only"}
            </button>
          ))}
          <label className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWithGuides}
              onChange={(e) => setOnlyWithGuides(e.target.checked)}
              className="accent-emerald-600"
            />
            <span>Active Guides Only</span>
          </label>
        </div>
      </div>

      {/* Inline Editor Modal / Panel */}
      {editing && (
        <form
          onSubmit={handleSaveProfile}
          className="p-5 rounded-3xl bg-white border-2 border-emerald-400 shadow-lg space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-block px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-emerald-100 text-emerald-900 mr-2">
                {editing.countryCode} · {editing.countryName}
              </span>
              <span className="font-extrabold text-sm text-slate-900">
                Edit {editing.profileType === "REVIEWER" ? "Technical Reviewer" : "Regional Author"} (`/{editing.profileType === "REVIEWER" ? "reviewers" : "authors"}/{editing.slug}`)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={enrichingBio}
                onClick={handleAiEnrich}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
              >
                {enrichingBio ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>AI Tailor Country Bio</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
              >
                Close
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Role / Title *</label>
              <input
                type="text"
                required
                value={formState.role}
                onChange={(e) => setFormState({ ...formState, role: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Credentials</label>
              <input
                type="text"
                value={formState.credentials}
                onChange={(e) => setFormState({ ...formState, credentials: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">License / Desk Registry No.</label>
              <input
                type="text"
                value={formState.licenseNumber}
                onChange={(e) => setFormState({ ...formState, licenseNumber: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Climate &amp; Structural Focus</label>
              <input
                type="text"
                value={formState.climateCodeFocus}
                onChange={(e) => setFormState({ ...formState, climateCodeFocus: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Avatar URL</label>
              <input
                type="text"
                value={formState.avatarUrl}
                onChange={(e) => setFormState({ ...formState, avatarUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Country E-E-A-T Bio (multi-paragraph recommended for indexed page depth) *
            </label>
            <textarea
              rows={5}
              required
              value={formState.bio}
              onChange={(e) => setFormState({ ...formState, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Specialties (1 per line)</label>
              <textarea
                rows={3}
                value={formState.specialtiesText}
                onChange={(e) => setFormState({ ...formState, specialtiesText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Local Country Codes &amp; Permits (1 per line)</label>
              <textarea
                rows={3}
                value={formState.localCodesText}
                onChange={(e) => setFormState({ ...formState, localCodesText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">sameAs Links (LinkedIn/ORCID, 1 URL per line)</label>
              <textarea
                rows={3}
                value={formState.sameAsText}
                onChange={(e) => setFormState({ ...formState, sameAsText: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Editorial / Review Verification Scope</label>
            <textarea
              rows={2}
              value={formState.verificationScope}
              onChange={(e) => setFormState({ ...formState, verificationScope: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-slate-800 font-bold">
              <input
                type="checkbox"
                checked={formState.isVerifiedHuman}
                onChange={(e) => setFormState({ ...formState, isVerifiedHuman: e.target.checked })}
                className="accent-emerald-600"
              />
              <span>Verified Named Practitioner / Human Reviewer Sign-Off</span>
            </label>
            <button
              type="submit"
              disabled={savingEdit}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold inline-flex items-center gap-1.5"
            >
              {savingEdit ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Save Profile to Database</span>
            </button>
          </div>
        </form>
      )}

      {/* Grid of Country Author & Reviewer Cards */}
      {loading ? (
        <div className="p-8 rounded-3xl bg-white border border-slate-200 flex items-center justify-center gap-2 text-slate-600">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading country author &amp; reviewer directory...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((p) => {
            const isRev = p.profileType === "REVIEWER";
            const publicUrl = isRev ? `/reviewers/${p.slug}` : `/authors/${p.slug}`;
            return (
              <div
                key={`${p.countryCode}-${p.profileType}-${p.slug}`}
                className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-300 transition flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Image
                        src={p.avatarUrl}
                        alt={p.name}
                        width={40}
                        height={40}
                        unoptimized
                        className="w-10 h-10 rounded-full border border-slate-300 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 truncate">{p.name}</div>
                        <div className="text-[11px] font-semibold text-cyan-800 truncate">{p.role}</div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold shrink-0 ${
                        isRev
                          ? "bg-cyan-100 text-cyan-900 border border-cyan-200"
                          : "bg-emerald-100 text-emerald-900 border border-emerald-200"
                      }`}
                    >
                      {isRev ? <ShieldCheck className="w-3 h-3 inline mr-0.5" /> : <Users className="w-3 h-3 inline mr-0.5" />}
                      {p.countryCode} · {isRev ? "REV" : "AUT"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-semibold">
                      {p.countryName}
                    </span>
                    {p.inDatabase ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                        DB Saved
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        Seeded Default
                      </span>
                    )}
                    {p.guideCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-bold">
                        {p.guideCount} guides
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-slate-600 line-clamp-3 leading-relaxed">
                    {p.bio.replace(/\n+/g, " ")}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditor(p)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold text-[11px]"
                    >
                      Edit Bio / Creds
                    </button>
                    {p.inDatabase && (
                      <button
                        type="button"
                        onClick={() => handleResetToDefault(p)}
                        title="Remove DB override & revert to regional default"
                        className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <Link
                    href={publicUrl}
                    target="_blank"
                    className="text-[11px] font-bold text-emerald-800 hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>View</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between p-3 rounded-2xl bg-white border border-slate-200">
          <span className="text-slate-600">
            Showing page {pagination.page} of {pagination.totalPages} ({pagination.totalFiltered} matching profiles)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => void loadProfiles(pagination.page - 1)}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => void loadProfiles(pagination.page + 1)}
              className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 font-bold"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
