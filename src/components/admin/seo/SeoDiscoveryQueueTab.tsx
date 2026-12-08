"use client";

import React from "react";
import { FileSpreadsheet, Loader2, Plus, Search, Trash2, Upload, Zap } from "lucide-react";
import { SeoClusterRole, SeoGeoTarget, SeoIntentType } from "@/lib/seoEngine/types";

interface SeoDiscoveryQueueTabProps {
  queue: any[];
  newKeyword: string;
  setNewKeyword: (v: string) => void;
  newGeo: SeoGeoTarget;
  setNewGeo: (v: SeoGeoTarget) => void;
  newIntent: SeoIntentType;
  setNewIntent: (v: SeoIntentType) => void;
  newClusterRole: SeoClusterRole;
  setNewClusterRole: (v: SeoClusterRole) => void;
  newPublishTier: number;
  setNewPublishTier: (v: number) => void;
  newParentPillar: string;
  setNewParentPillar: (v: string) => void;
  onAddTopic: (e: React.FormEvent) => void;
  googleSeed: string;
  setGoogleSeed: (v: string) => void;
  googleGeo: SeoGeoTarget;
  setGoogleGeo: (v: SeoGeoTarget) => void;
  discoveringGoogle: boolean;
  discoveredTopics: any[];
  setDiscoveredTopics: React.Dispatch<React.SetStateAction<any[]>>;
  selectedGoogleSlugs: Record<string, boolean>;
  setSelectedGoogleSlugs: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  queueingBatch: boolean;
  onDiscoverGoogle: (e?: React.FormEvent) => void;
  onEnqueueDiscovered: (topics: any[]) => void;
  showCsvImporter: boolean;
  setShowCsvImporter: React.Dispatch<React.SetStateAction<boolean>>;
  csvText: string;
  setCsvText: (v: string) => void;
  csvConsolidateSynonyms: boolean;
  setCsvConsolidateSynonyms: (v: boolean) => void;
  csvRequeueDone: boolean;
  setCsvRequeueDone: (v: boolean) => void;
  csvPreview: any;
  setCsvPreview: (v: any) => void;
  importingCsv: boolean;
  onCsvFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPreviewCsv: (overrideText?: string) => void;
  onCommitCsvImport: () => void;
  queueSearch: string;
  setQueueSearch: (v: string) => void;
  queueStatusFilter: "ALL" | "QUEUED" | "DONE" | "FAILED";
  setQueueStatusFilter: (v: "ALL" | "QUEUED" | "DONE" | "FAILED") => void;
  queueVisibleLimit: number;
  setQueueVisibleLimit: React.Dispatch<React.SetStateAction<number>>;
  clearingQueue: boolean;
  queueingLocKey: string | null;
  generating: boolean;
  autoPipelineRunning: boolean;
  autoPipelineStatus: { activeTopicId?: string; step?: number } | null;
  onResetStuck: () => void;
  onPurgeOffTopic: () => void;
  onClearQueue: (scope: "DONE" | "FAILED" | "QUEUED" | "ALL") => void;
  onSeedDefaults: () => void;
  onSeedPrefabNiches: () => void;
  onRunFullAutoForTopic: (t: any) => void;
  onGenerateTopic: (t: any) => void;
  onDeleteTopic: (topicId: string) => void;
}

export const SeoDiscoveryQueueTab: React.FC<SeoDiscoveryQueueTabProps> = ({
  queue,
  newKeyword,
  setNewKeyword,
  newGeo,
  setNewGeo,
  newIntent,
  setNewIntent,
  newClusterRole,
  setNewClusterRole,
  newPublishTier,
  setNewPublishTier,
  newParentPillar,
  setNewParentPillar,
  onAddTopic,
  googleSeed,
  setGoogleSeed,
  googleGeo,
  setGoogleGeo,
  discoveringGoogle,
  discoveredTopics,
  setDiscoveredTopics,
  selectedGoogleSlugs,
  setSelectedGoogleSlugs,
  queueingBatch,
  onDiscoverGoogle,
  onEnqueueDiscovered,
  showCsvImporter,
  setShowCsvImporter,
  csvText,
  setCsvText,
  csvConsolidateSynonyms,
  setCsvConsolidateSynonyms,
  csvRequeueDone,
  setCsvRequeueDone,
  csvPreview,
  setCsvPreview,
  importingCsv,
  onCsvFileUpload,
  onPreviewCsv,
  onCommitCsvImport,
  queueSearch,
  setQueueSearch,
  queueStatusFilter,
  setQueueStatusFilter,
  queueVisibleLimit,
  setQueueVisibleLimit,
  clearingQueue,
  queueingLocKey,
  generating,
  autoPipelineRunning,
  autoPipelineStatus,
  onResetStuck,
  onPurgeOffTopic,
  onClearQueue,
  onSeedDefaults,
  onSeedPrefabNiches,
  onRunFullAutoForTopic,
  onGenerateTopic,
  onDeleteTopic,
}) => {
  const doneCount = queue.filter((q) => q.status === "DONE").length;
  const failedCount = queue.filter((q) => q.status === "FAILED").length;
  const stuckCount = queue.filter((q) => q.status === "GENERATING").length;
  const queuedCount = queue.filter((q) => q.status === "QUEUED").length;
  const selectedCount = discoveredTopics.filter((t) => selectedGoogleSlugs[t.slug]).length;

  const qNeedle = queueSearch.trim().toLowerCase();
  const filteredQueue = queue.filter((t) => {
    if (queueStatusFilter !== "ALL" && t.status !== queueStatusFilter) return false;
    if (qNeedle && !`${t.keyword} ${t.targetGeo} ${t.intent}`.toLowerCase().includes(qNeedle)) {
      return false;
    }
    return true;
  });
  const visibleQueue = filteredQueue.slice(0, queueVisibleLimit);

  return (
    <div className="space-y-4">
      {showCsvImporter && (
        <div className="p-5 rounded-3xl bg-white border border-cyan-300 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-cyan-900 flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-cyan-700" />
                <span>Bulk CSV / 1,100+ Keywords Importer (SEMrush / Ahrefs / List)</span>
              </h3>
              <p className="text-[11px] text-slate-600">
                Parses Keyword, Intent, Volume, KD &amp; CPC columns, filters non-prefab noise, tags regional GEOs, and merges synonym duplicates into flagship guides.
              </p>
            </div>
            <label className="px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-300 text-cyan-900 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload .CSV / .TXT</span>
              <input type="file" accept=".csv,.txt,.tsv" onChange={onCsvFileUpload} className="hidden" />
            </label>
          </div>

          <textarea
            rows={4}
            value={csvText}
            onChange={(e) => {
              setCsvText(e.target.value);
              setCsvPreview(null);
            }}
            placeholder="Paste SEMrush CSV rows (Keyword,Intent,Volume,Keyword Difficulty,CPC) or 1 porta cabin / container keyword per line..."
            className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <label className="inline-flex items-center gap-1.5 text-emerald-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={csvConsolidateSynonyms}
                  onChange={(e) => {
                    setCsvConsolidateSynonyms(e.target.checked);
                    setCsvPreview(null);
                  }}
                  className="accent-emerald-600"
                />
                <span>Anti-Cannibalization Synonym Merge</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={csvRequeueDone}
                  onChange={(e) => setCsvRequeueDone(e.target.checked)}
                  className="accent-cyan-600"
                />
                <span>Re-queue existing DONE guides</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!csvText.trim() || importingCsv}
                onClick={() => onPreviewCsv()}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold disabled:opacity-40"
              >
                {importingCsv ? "Analyzing..." : "Analyze & Preview"}
              </button>
              <button
                type="button"
                disabled={!csvText.trim() || importingCsv}
                onClick={onCommitCsvImport}
                className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold disabled:opacity-40"
              >
                {importingCsv
                  ? "Importing..."
                  : csvPreview
                  ? `Import ${csvPreview.uniqueTopicsCount} Topics`
                  : "Parse & Import to Queue"}
              </button>
            </div>
          </div>

          {csvPreview && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-[11px]">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono">
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] text-slate-500">RAW ROWS</div>
                  <div className="text-slate-900 font-bold">{csvPreview.parsedRows}</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] text-slate-500">OFF-TOPIC SPAM</div>
                  <div className="text-amber-800 font-bold">{csvPreview.offTopicRejected?.length || 0}</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] text-slate-500">SYNONYMS MERGED</div>
                  <div className="text-cyan-800 font-bold">{csvPreview.consolidatedCount}</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] text-slate-500">UNIQUE FLAGSHIPS</div>
                  <div className="text-emerald-800 font-black">{csvPreview.uniqueTopicsCount}</div>
                </div>
                <div className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="text-[9px] text-slate-500">ALREADY IN QUEUE</div>
                  <div className="text-slate-700 font-bold">{csvPreview.existingInQueueCount || 0}</div>
                </div>
              </div>
              {csvPreview.offTopicRejected?.length > 0 && (
                <div className="text-[10px] text-amber-800">
                  Filtered Noise: {csvPreview.offTopicRejected.slice(0, 8).map((x: any) => x.keyword).join(", ")}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Enqueue Custom Keyword</h3>
              <button
                type="button"
                onClick={() => setShowCsvImporter((v) => !v)}
                className="px-2.5 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-300 text-cyan-900 font-bold text-[10px] inline-flex items-center gap-1"
              >
                <FileSpreadsheet className="w-3 h-3" />
                <span>{showCsvImporter ? "Hide CSV" : "Bulk CSV (1,100+)"}</span>
              </button>
            </div>

            <form onSubmit={onAddTopic} className="space-y-2">
              <input
                type="text"
                required
                placeholder="e.g. porta cabin site office price per sq ft india"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              />
              <div className="grid grid-cols-3 gap-1.5">
                <select
                  value={newGeo}
                  onChange={(e) => setNewGeo(e.target.value as SeoGeoTarget)}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                >
                  {["GLOBAL", "IN", "US", "UK", "AU"].map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
                <select
                  value={newIntent}
                  onChange={(e) => setNewIntent(e.target.value as SeoIntentType)}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                >
                  {["COST", "PERMIT", "FINANCE", "GUIDE", "COMPARISON"].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-2 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Queue</span>
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <select
                  value={newClusterRole}
                  onChange={(e) => setNewClusterRole(e.target.value as SeoClusterRole)}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800"
                >
                  <option value="PILLAR">PILLAR</option>
                  <option value="SPOKE_COST">SPOKE_COST</option>
                  <option value="SPOKE_VS">SPOKE_VS</option>
                  <option value="SPOKE_LOCAL">SPOKE_LOCAL</option>
                  <option value="SPOKE_GUIDE">SPOKE_GUIDE</option>
                </select>
                <select
                  value={newPublishTier}
                  onChange={(e) => setNewPublishTier(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800"
                >
                  <option value={1}>Priority Tier 1</option>
                  <option value={2}>Priority Tier 2</option>
                  <option value={3}>Priority Tier 3</option>
                </select>
                <input
                  type="text"
                  placeholder="Parent Pillar Slug"
                  value={newParentPillar}
                  onChange={(e) => setNewParentPillar(e.target.value)}
                  className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono"
                />
              </div>
            </form>
          </div>

          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5" />
                <span>Google Search Topic Finder</span>
              </span>
              <span className="text-[10px] text-slate-500">Porta Cabin &amp; Container Focus</span>
            </div>
            <form onSubmit={onDiscoverGoogle} className="flex gap-1.5">
              <input
                type="text"
                placeholder="Seed (e.g. porta cabin office price)"
                value={googleSeed}
                onChange={(e) => setGoogleSeed(e.target.value)}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-900 placeholder-slate-500"
              />
              <select
                value={googleGeo}
                onChange={(e) => setGoogleGeo(e.target.value as SeoGeoTarget)}
                className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-900"
              >
                {["GLOBAL", "IN", "US", "UK", "AU"].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={discoveringGoogle}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
              >
                {discoveringGoogle ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                <span>Find</span>
              </button>
            </form>

            {discoveredTopics.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-600 font-semibold">
                    {discoveredTopics.length} new Google queries
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={selectedCount === 0 || queueingBatch}
                      onClick={() =>
                        onEnqueueDiscovered(discoveredTopics.filter((t) => selectedGoogleSlugs[t.slug]))
                      }
                      className="px-2 py-0.5 rounded bg-cyan-600 text-white font-bold disabled:opacity-40"
                    >
                      {queueingBatch ? "Queueing..." : `Queue Selected (${selectedCount})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscoveredTopics([])}
                      className="text-slate-600 hover:text-slate-900 font-medium"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-1">
                  {discoveredTopics.map((item) => (
                    <div
                      key={item.slug}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 text-[10px]"
                    >
                      <label className="flex items-start gap-1.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedGoogleSlugs[item.slug])}
                          onChange={(e) =>
                            setSelectedGoogleSlugs((prev) => ({
                              ...prev,
                              [item.slug]: e.target.checked,
                            }))
                          }
                          className="mt-0.5 shrink-0 accent-emerald-600"
                        />
                        <div className="min-w-0">
                          <div className="text-slate-900 font-semibold leading-tight truncate">
                            {item.keyword}
                          </div>
                          <div className="text-[9px] text-slate-600">
                            {item.intent} • {item.clusterRole} • T{item.publishTier}
                          </div>
                        </div>
                      </label>
                      <button
                        type="button"
                        disabled={queueingBatch}
                        onClick={() => onEnqueueDiscovered([item])}
                        className="px-2 py-1 rounded bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold shrink-0"
                      >
                        + Queue
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Topic Queue ({queue.length} total • {queuedCount} ready)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-1 text-[10px]">
              {(stuckCount > 0 || failedCount > 0) && (
                <button
                  type="button"
                  disabled={clearingQueue || autoPipelineRunning}
                  onClick={onResetStuck}
                  className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 font-semibold disabled:opacity-40"
                >
                  Reset Stuck ({stuckCount + failedCount})
                </button>
              )}
              {queue.length > 0 && (
                <button
                  type="button"
                  disabled={clearingQueue || autoPipelineRunning}
                  onClick={onPurgeOffTopic}
                  className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold disabled:opacity-40"
                >
                  Clean Off-Topic
                </button>
              )}
              {doneCount > 0 && (
                <button
                  type="button"
                  disabled={clearingQueue}
                  onClick={() => onClearQueue("DONE")}
                  className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold disabled:opacity-40"
                >
                  Clear Done ({doneCount})
                </button>
              )}
              {failedCount > 0 && (
                <button
                  type="button"
                  disabled={clearingQueue}
                  onClick={() => onClearQueue("FAILED")}
                  className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold disabled:opacity-40"
                >
                  Clear Failed ({failedCount})
                </button>
              )}
              {queue.length > 0 ? (
                <button
                  type="button"
                  disabled={clearingQueue}
                  onClick={() => onClearQueue("ALL")}
                  className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold disabled:opacity-40"
                >
                  Clear All
                </button>
              ) : (
                <button
                  type="button"
                  disabled={clearingQueue}
                  onClick={onSeedDefaults}
                  className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 font-semibold disabled:opacity-40"
                >
                  Restore Defaults
                </button>
              )}
              <button
                type="button"
                disabled={queueingLocKey !== null}
                onClick={onSeedPrefabNiches}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold disabled:opacity-40"
              >
                + Seed Niches &amp; Metros
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 items-center text-[10px]">
            <input
              type="search"
              placeholder="Filter queue keywords..."
              value={queueSearch}
              onChange={(e) => {
                setQueueSearch(e.target.value);
                setQueueVisibleLimit(80);
              }}
              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-500"
            />
            {(["ALL", "QUEUED", "DONE", "FAILED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setQueueStatusFilter(st);
                  setQueueVisibleLimit(80);
                }}
                className={`px-2.5 py-1 rounded-lg font-bold ${
                  queueStatusFilter === st
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                    : "bg-slate-50 text-slate-600 border border-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {visibleQueue.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-600">
                No topics match this queue filter. Add a keyword, run Google Topic Finder, upload CSV, or click &ldquo;Restore Defaults&rdquo;.
              </div>
            ) : (
              visibleQueue.map((t) => (
                <div key={t.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-slate-900 leading-snug">{t.keyword}</div>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                        t.status === "DONE"
                          ? "bg-emerald-100 text-emerald-800"
                          : t.status === "FAILED"
                          ? "bg-red-100 text-red-800"
                          : t.status === "GENERATING"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-600">
                    <span>T{t.publishTier || 1} • {t.clusterRole || "PILLAR"} • {t.targetGeo} • {t.intent}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={generating || autoPipelineRunning}
                        onClick={() => onRunFullAutoForTopic(t)}
                        className="px-2 py-1 rounded bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1 disabled:opacity-40"
                        title="Generate -> Humanize -> Quality Gate A -> Approve & Push Live"
                      >
                        <Zap className="w-3 h-3" />
                        <span>
                          {autoPipelineStatus?.activeTopicId === t.id
                            ? `Step ${autoPipelineStatus?.step ?? 1}/4`
                            : "Auto→Live"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={generating || autoPipelineRunning}
                        onClick={() => onGenerateTopic(t)}
                        className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold disabled:opacity-40"
                      >
                        {t.status === "DONE" ? "Regen Draft" : "Generate Draft"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTopic(t.id)}
                        className="p-1 rounded bg-red-50 hover:bg-red-100 border border-red-200 text-red-700"
                        title="Remove topic"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  {t.errorMsg && <div className="text-[10px] text-red-700 font-medium">{t.errorMsg}</div>}
                </div>
              ))
            )}
            {filteredQueue.length > visibleQueue.length && (
              <button
                type="button"
                onClick={() => setQueueVisibleLimit((n) => n + 100)}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-800 font-bold text-[11px]"
              >
                Show +100 more ({filteredQueue.length - visibleQueue.length} remaining)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
