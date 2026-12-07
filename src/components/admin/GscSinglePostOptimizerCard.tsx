"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import type {
  GscClassifiedQuery,
  GscIntentFilterId,
  GscLengthFilterId,
  GscSinglePostAnalysis,
} from "@/lib/seoEngine/gscQueryIntelligence";

interface GscSinglePostOptimizerCardProps {
  postId: string;
  postSlug: string;
  postKeyword: string;
  targetGeo: string;
  llmConfig: Record<string, any>;
  disabled?: boolean;
  onPostUpdated: (updatedPost: any) => void;
  onQueueUpdated: () => void;
  onNotify: (msg: string) => void;
}

const INTENT_FILTERS: Array<{ id: GscIntentFilterId; label: string; regex: string }> = [
  { id: "QUESTION_STARTS", label: "Question (Starts)", regex: "^(who|what|...|did)\\b" },
  { id: "QUESTION_ANYWHERE", label: "Question (? / Any)", regex: "\\b(who|...|how)\\b|\\?" },
  { id: "HOWTO_TUTORIAL", label: "How-To & Guide", regex: "\\b(how to|guide|checklist...)\\b" },
  { id: "COMMERCIAL_COMPARISON", label: "Commercial / vs", regex: "\\b(vs|compare|best|pricing...)\\b" },
  { id: "TRANSACTIONAL_BUYING", label: "Buying / Quote", regex: "\\b(buy|price|cost|quote...)\\b" },
  { id: "LOCAL_INTENT", label: "Local / GEO", regex: "\\b(near me|nearby|in [a-z]+...)\\b" },
];

const LENGTH_FILTERS: Array<{ id: GscLengthFilterId; label: string; regex: string }> = [
  { id: "WORDS_3_PLUS", label: "3+ Words", regex: "^(\\S+\\s+){2,}\\S+$" },
  { id: "WORDS_5_PLUS", label: "5+ Words (Long-Tail)", regex: "^(\\S+\\s+){4,}\\S+$" },
  { id: "WORDS_8_PLUS", label: "8+ Words (AI Prompt)", regex: "^(\\S+\\s+){7,}\\S+$" },
  { id: "WORDS_10_PLUS", label: "10+ Words", regex: "^(\\S+\\s+){9,}\\S+$" },
  { id: "EXACT_1_WORD", label: "1-Word", regex: "^\\S+$" },
  { id: "EXACT_2_WORDS", label: "2-Words", regex: "^\\S+\\s+\\S+$" },
  { id: "CHARS_50_PLUS", label: "50+ Chars", regex: ".{50,}" },
];

export const GscSinglePostOptimizerCard: React.FC<GscSinglePostOptimizerCardProps> = ({
  postId,
  postSlug,
  targetGeo,
  llmConfig,
  disabled = false,
  onPostUpdated,
  onQueueUpdated,
  onNotify,
}) => {
  const [days, setDays] = useState<28 | 90>(28);
  const [inspecting, setInspecting] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [queueingSpinoffs, setQueueingSpinoffs] = useState(false);
  const [report, setReport] = useState<{
    connected: boolean;
    note: string;
    analysis: GscSinglePostAnalysis;
  } | null>(null);

  const [intentFilter, setIntentFilter] = useState<"ALL" | GscIntentFilterId>("ALL");
  const [lengthFilter, setLengthFilter] = useState<"ANY" | GscLengthFilterId>("ANY");
  const [onlyUncovered, setOnlyUncovered] = useState(false);
  const [selectedSet, setSelectedSet] = useState<Set<string>>(new Set());

  const [optimizeMeta, setOptimizeMeta] = useState(true);
  const [optimizeAeoFaqs, setOptimizeAeoFaqs] = useState(true);
  const [appendIntentSection, setAppendIntentSection] = useState(true);

  useEffect(() => {
    setReport(null);
    setSelectedSet(new Set());
  }, [postId]);

  const handleInspect = async (targetDays: 28 | 90 = days) => {
    setInspecting(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "INSPECT_POST_GSC_INTENTS",
          postId,
          days: targetDays,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to inspect GSC intents");
      setReport({
        connected: Boolean(data.connected),
        note: String(data.note || ""),
        analysis: data.analysis,
      });

      const autoSelect = new Set<string>(
        (data.analysis?.items || [])
          .filter((item: GscClassifiedQuery) => !item.coveredInPost || item.opportunityType === "STRIKING_DISTANCE")
          .slice(0, 6)
          .map((item: GscClassifiedQuery) => item.query)
      );
      setSelectedSet(autoSelect);
      onNotify(
        data.connected
          ? `GSC Loaded (${targetDays}d): ${data.analysis?.matchedRowsCount || 0} related queries for /guides/${postSlug}`
          : `GSC Status: ${data.note}`
      );
    } catch (err: any) {
      onNotify(`GSC Inspect Error: ${err.message}`);
    } finally {
      setInspecting(false);
    }
  };

  const filteredItems = useMemo(() => {
    const items = report?.analysis?.items || [];
    return items.filter((item) => {
      if (intentFilter !== "ALL" && !item.intents.includes(intentFilter)) return false;
      if (lengthFilter !== "ANY" && !item.lengthFilters.includes(lengthFilter)) return false;
      if (onlyUncovered && item.coveredInPost) return false;
      return true;
    });
  }, [report, intentFilter, lengthFilter, onlyUncovered]);

  const selectedItems = useMemo(() => {
    const all = report?.analysis?.items || [];
    return all.filter((i) => selectedSet.has(i.query));
  }, [report, selectedSet]);

  const toggleQuery = (query: string) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(query)) next.delete(query);
      else next.add(query);
      return next;
    });
  };

  const selectFilteredTop = () => {
    const next = new Set<string>();
    filteredItems.slice(0, 8).forEach((i) => next.add(i.query));
    setSelectedSet(next);
  };

  const handleApplyAiOptimize = async () => {
    if (selectedItems.length === 0) {
      onNotify("Select at least 1 GSC query first.");
      return;
    }
    setOptimizing(true);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          action: "APPLY_GSC_INTENT_AI",
          postId,
          selectedQueries: selectedItems,
          optimizeMeta,
          optimizeAeoFaqs,
          appendIntentSection,
          llmConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Single-blog GSC AI optimization failed");
      onPostUpdated(data.post);
      onNotify(
        `GSC+AI (${data.engineUsed}): +${data.addedFaqsCount} AEO FAQs${data.appendedHeading ? " + section added" : ""} · Ready for Push Live`
      );
      await handleInspect(days);
    } catch (err: any) {
      onNotify(
        `GSC Optimization Error: ${err?.name === "AbortError" ? "Timed out after 3m" : err.message}`
      );
    } finally {
      clearTimeout(timer);
      setOptimizing(false);
    }
  };

  const handleQueueAsNewBlogs = async () => {
    if (selectedItems.length === 0) {
      onNotify("Select uncovered spinoff queries to queue as new blogs.");
      return;
    }
    setQueueingSpinoffs(true);
    try {
      const topics = selectedItems.slice(0, 8).map((q) => ({
        keyword: q.query,
        targetGeo: q.inferredGeo !== "GLOBAL" ? q.inferredGeo : targetGeo,
        intent: q.intents.includes("COMMERCIAL_COMPARISON")
          ? "COMPARISON"
          : q.intents.includes("TRANSACTIONAL_BUYING")
          ? "COST"
          : "GUIDE",
        clusterRole: q.intents.includes("COMMERCIAL_COMPARISON")
          ? "SPOKE_VS"
          : q.isGeoCandidate
          ? "SPOKE_LOCAL"
          : "SPOKE_GUIDE",
        parentPillarSlug: postSlug,
        publishTier: 2,
        priority: Math.min(95, Math.max(70, q.opportunityScore)),
      }));

      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ENQUEUE_BATCH", topics }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to enqueue GSC queries");
      onNotify(`Queued ${data.queuedCount ?? topics.length} new blog topics from GSC queries.`);
      onQueueUpdated();
    } catch (err: any) {
      onNotify(`Queue Spinoff Error: ${err.message}`);
    } finally {
      setQueueingSpinoffs(false);
    }
  };

  return (
    <div className="p-3.5 rounded-2xl bg-gradient-to-br from-cyan-50/80 via-white to-emerald-50/70 border border-cyan-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <Search className="w-4 h-4 text-cyan-700 shrink-0" />
          <div>
            <div className="text-xs font-bold text-slate-900">
              Single-Blog GSC Intent, AEO &amp; GEO AI Optimizer
            </div>
            <div className="text-[10px] text-slate-600">
              Filters live Search Console queries by 6 Intent Regex + 7 Word/Length rules → AI upgrades this blog&apos;s Meta, TL;DR, FAQs &amp; Content Gaps
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="GSC date window"
            value={days}
            onChange={(e) => {
              const d = Number(e.target.value) === 90 ? 90 : 28;
              setDays(d);
              if (report) handleInspect(d);
            }}
            className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
          >
            <option value={28}>Last 28d</option>
            <option value={90}>Last 90d</option>
          </select>
          <button
            type="button"
            onClick={() => handleInspect(days)}
            disabled={inspecting || disabled}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white text-[11px] font-bold disabled:opacity-50"
          >
            {inspecting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{report ? "Refresh GSC Queries" : "Inspect GSC Intents"}</span>
          </button>
        </div>
      </div>

      {report && (
        <>
          {!report.connected && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] text-amber-800 flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{report.note}</span>
            </div>
          )}

          {/* 1. Search Intent Pattern Filter Pills */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-slate-600 uppercase">
              1. Search Intent Patterns ({report.analysis.matchedRowsCount} matched / {report.analysis.totalRowsScanned} GSC rows)
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setIntentFilter("ALL")}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                  intentFilter === "ALL"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                All ({report.analysis.matchedRowsCount})
              </button>
              {INTENT_FILTERS.map((f) => {
                const count = report.analysis.intentCounts[f.id] || 0;
                return (
                  <button
                    key={f.id}
                    type="button"
                    title={f.regex}
                    onClick={() => setIntentFilter(f.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                      intentFilter === f.id
                        ? "bg-cyan-700 text-white border-cyan-700"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {f.label} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Word Count & Query Length Filter Pills */}
          <div className="space-y-1">
            <div className="text-[10px] font-bold text-slate-600 uppercase">
              2. Word Count &amp; AI Query Length
            </div>
            <div className="flex flex-wrap gap-1">
              <button
                type="button"
                onClick={() => setLengthFilter("ANY")}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                  lengthFilter === "ANY"
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                Any Length
              </button>
              {LENGTH_FILTERS.map((f) => {
                const count = report.analysis.lengthCounts[f.id] || 0;
                return (
                  <button
                    key={f.id}
                    type="button"
                    title={f.regex}
                    onClick={() => setLengthFilter(f.id)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ${
                      lengthFilter === f.id
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {f.label} ({count})
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setOnlyUncovered((v) => !v)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition ml-auto ${
                  onlyUncovered
                    ? "bg-amber-600 text-white border-amber-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {onlyUncovered ? "Gaps Only ✓" : "Filter Uncovered Gaps"}
              </button>
            </div>
          </div>

          {/* Query Results Table */}
          <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white">
            {filteredItems.length === 0 ? (
              <div className="p-4 text-center text-[11px] text-slate-600">
                No GSC queries match this combination of Intent + Length filters.
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-2 w-7"></th>
                    <th className="p-2">Query (Words / Opportunity)</th>
                    <th className="p-2">Clk / Imp</th>
                    <th className="p-2">Pos</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.slice(0, 40).map((item) => {
                    const checked = selectedSet.has(item.query);
                    return (
                      <tr
                        key={item.query}
                        onClick={() => toggleQuery(item.query)}
                        className={`border-b border-slate-100 cursor-pointer transition ${
                          checked ? "bg-cyan-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {}}
                            aria-label={`Select ${item.query}`}
                            className="rounded border-slate-300"
                          />
                        </td>
                        <td className="p-2">
                          <div className="font-semibold text-slate-900">{item.query}</div>
                          <div className="flex flex-wrap gap-1 mt-0.5">
                            <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[9px] font-mono">
                              {item.wordCount}w · {item.charCount}ch
                            </span>
                            {item.matchedOnTargetUrl && (
                              <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                                Direct URL
                              </span>
                            )}
                            {item.isAeoCandidate && (
                              <span className="px-1.5 py-0.2 rounded bg-purple-100 text-purple-800 text-[9px] font-bold">
                                AEO
                              </span>
                            )}
                            {item.isGeoCandidate && (
                              <span className="px-1.5 py-0.2 rounded bg-sky-100 text-sky-800 text-[9px] font-bold">
                                GEO ({item.inferredGeo})
                              </span>
                            )}
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-semibold">
                              {item.opportunityType}
                            </span>
                          </div>
                        </td>
                        <td className="p-2 font-mono text-slate-800 whitespace-nowrap">
                          {item.clicks} / {item.impressions}
                        </td>
                        <td className="p-2 font-mono text-slate-800">{item.position}</td>
                        <td className="p-2 whitespace-nowrap">
                          {item.coveredInPost ? (
                            <span className="inline-flex items-center gap-0.5 text-emerald-700 text-[10px] font-bold">
                              <CheckCircle2 className="w-3 h-3" /> Covered
                            </span>
                          ) : (
                            <span className="text-amber-700 text-[10px] font-bold">Gap</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Selection & Single-Blog Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700">
              <button
                type="button"
                onClick={selectFilteredTop}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-semibold"
              >
                Select Top Filtered (8)
              </button>
              <button
                type="button"
                onClick={() => setSelectedSet(new Set())}
                className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100"
              >
                Clear ({selectedItems.length})
              </button>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={optimizeMeta}
                  onChange={(e) => setOptimizeMeta(e.target.checked)}
                />
                <span>Meta+TL;DR</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={optimizeAeoFaqs}
                  onChange={(e) => setOptimizeAeoFaqs(e.target.checked)}
                />
                <span>+AEO FAQs</span>
              </label>
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={appendIntentSection}
                  onChange={(e) => setAppendIntentSection(e.target.checked)}
                />
                <span>+Gap Section</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleQueueAsNewBlogs}
                disabled={queueingSpinoffs || optimizing || disabled || selectedItems.length === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-bold disabled:opacity-50"
              >
                {queueingSpinoffs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>Queue Selected as New Blogs</span>
              </button>
              <button
                type="button"
                onClick={handleApplyAiOptimize}
                disabled={optimizing || queueingSpinoffs || disabled || selectedItems.length === 0}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-[11px] font-extrabold disabled:opacity-50"
              >
                {optimizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>
                  {optimizing
                    ? "AI Optimizing Blog..."
                    : `AI Optimize Blog (${selectedItems.length} queries)`}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
