"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Zap,
} from "lucide-react";
import { AdminAssetUploader } from "../AdminAssetUploader";
import { GscSinglePostOptimizerCard } from "../GscSinglePostOptimizerCard";
import { SeoClusterRole, SeoGuideImage } from "@/lib/seoEngine/types";

type EditorSubTab = "audit" | "gsc" | "meta" | "chapters" | "publish";

interface SeoPostEditorTabProps {
  posts: any[];
  postSearch: string;
  setPostSearch: (v: string) => void;
  postStatusFilter: "ALL" | "PUBLISHED" | "HITL_REVIEW" | "APPROVED";
  setPostStatusFilter: (v: "ALL" | "PUBLISHED" | "HITL_REVIEW" | "APPROVED") => void;
  postsVisibleLimit: number;
  setPostsVisibleLimit: React.Dispatch<React.SetStateAction<number>>;
  loadingPostBody: boolean;
  promotingHitl: boolean;
  onAutoPromoteHitl: () => void;
  repairingExisting?: boolean;
  onRepairExisting?: () => void;
  selectedPostId: string | null;
  selectedPost: any;
  onSelectPost: (post: any) => void;
  onDeletePost: (postId: string) => void;
  liveQualityAudit: { postId: string; report: any } | null;
  auditingQuality: boolean;
  humanizing: boolean;
  generating: boolean;
  pushing: boolean;
  autoPipelineRunning: boolean;
  onAuditQualityNow: () => void;
  onAiHumanizeAll: () => void;
  onAutoFinishSelectedPost: () => void;
  llmConfigPayload: Record<string, any>;
  onPostUpdated: (updatedPost: any) => void;
  onQueueUpdated: () => void;
  onNotify: (msg: string) => void;
  editTitle: string;
  setEditTitle: (v: string) => void;
  editMetaTitle: string;
  setEditMetaTitle: (v: string) => void;
  editMetaDesc: string;
  setEditMetaDesc: (v: string) => void;
  editClusterRole: SeoClusterRole;
  setEditClusterRole: (v: SeoClusterRole) => void;
  editParentPillar: string;
  setEditParentPillar: (v: string) => void;
  editTldr: string;
  setEditTldr: (v: string) => void;
  editYmyl: string;
  setEditYmyl: (v: string) => void;
  editSponsorship: string;
  setEditSponsorship: (v: string) => void;
  editImages: SeoGuideImage[];
  setEditImages: React.Dispatch<React.SetStateAction<SeoGuideImage[]>>;
  pendingImageUrl: string;
  setPendingImageUrl: (v: string) => void;
  pendingImageCaption: string;
  setPendingImageCaption: (v: string) => void;
  editSections: any[];
  setEditSections: React.Dispatch<React.SetStateAction<any[]>>;
  activeSectionId: string | null;
  setActiveSectionId: (id: string | null) => void;
  onAppendDeepSection: () => void;
  onRegenSection: (sectionId: string) => void;
  editAuthor: string;
  setEditAuthor: (v: string) => void;
  editReviewer: string;
  setEditReviewer: (v: string) => void;
  editReviewerCreds: string;
  setEditReviewerCreds: (v: string) => void;
  webhookUrl: string;
  setWebhookUrl: (v: string) => void;
  gitPushEnabled: boolean;
  setGitPushEnabled: (v: boolean) => void;
  pingIndexersOnPush: boolean;
  setPingIndexersOnPush: (v: boolean) => void;
  onSaveHitl: (markApproved?: boolean) => Promise<boolean>;
  onPushToLive: () => void;
}

const wordCountQuick = (s: string) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

export const SeoPostEditorTab: React.FC<SeoPostEditorTabProps> = ({
  posts,
  postSearch,
  setPostSearch,
  postStatusFilter,
  setPostStatusFilter,
  postsVisibleLimit,
  setPostsVisibleLimit,
  loadingPostBody,
  promotingHitl,
  onAutoPromoteHitl,
  repairingExisting = false,
  onRepairExisting,
  selectedPostId,
  selectedPost,
  onSelectPost,
  onDeletePost,
  liveQualityAudit,
  auditingQuality,
  humanizing,
  generating,
  pushing,
  autoPipelineRunning,
  onAuditQualityNow,
  onAiHumanizeAll,
  onAutoFinishSelectedPost,
  llmConfigPayload,
  onPostUpdated,
  onQueueUpdated,
  onNotify,
  editTitle,
  setEditTitle,
  editMetaTitle,
  setEditMetaTitle,
  editMetaDesc,
  setEditMetaDesc,
  editClusterRole,
  setEditClusterRole,
  editParentPillar,
  setEditParentPillar,
  editTldr,
  setEditTldr,
  editYmyl,
  setEditYmyl,
  editSponsorship,
  setEditSponsorship,
  editImages,
  setEditImages,
  pendingImageUrl,
  setPendingImageUrl,
  pendingImageCaption,
  setPendingImageCaption,
  editSections,
  setEditSections,
  activeSectionId,
  setActiveSectionId,
  onAppendDeepSection,
  onRegenSection,
  editAuthor,
  setEditAuthor,
  editReviewer,
  setEditReviewer,
  editReviewerCreds,
  setEditReviewerCreds,
  webhookUrl,
  setWebhookUrl,
  gitPushEnabled,
  setGitPushEnabled,
  pingIndexersOnPush,
  setPingIndexersOnPush,
  onSaveHitl,
  onPushToLive,
}) => {
  const [subTab, setSubTab] = useState<EditorSubTab>("audit");
  const [showAllChecks, setShowAllChecks] = useState(false);

  const pNeedle = postSearch.trim().toLowerCase();
  const filteredPosts = posts.filter((p) => {
    if (postStatusFilter !== "ALL" && p.status !== postStatusFilter) return false;
    if (pNeedle && !`${p.title} ${p.keyword} ${p.targetGeo} ${p.slug}`.toLowerCase().includes(pNeedle)) {
      return false;
    }
    return true;
  });
  const visiblePosts = filteredPosts.slice(0, postsVisibleLimit);
  const activeSection = editSections.find((s) => s.id === activeSectionId) || editSections[0] || null;
  const audit =
    liveQualityAudit?.postId === selectedPostId ? liveQualityAudit.report : selectedPost?.qualityAudit;

  const hitlPendingCount = posts.filter((p) => p.status === "HITL_REVIEW" || p.status === "APPROVED").length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Sidebar: Generated Guides Picker */}
      <div className="lg:col-span-4 p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-cyan-700" />
            <span>Guides ({posts.length})</span>
            {loadingPostBody && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-700" />}
          </h3>
          <Link
            href="/guides"
            target="_blank"
            className="text-[11px] text-emerald-800 hover:underline inline-flex items-center gap-1 font-semibold"
          >
            <span>Public /guides</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <input
          type="search"
          placeholder="Search title, keyword, geo..."
          value={postSearch}
          onChange={(e) => {
            setPostSearch(e.target.value);
            setPostsVisibleLimit(40);
          }}
          className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-500 text-[11px]"
        />

        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          {(["ALL", "PUBLISHED", "HITL_REVIEW", "APPROVED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setPostStatusFilter(st);
                setPostsVisibleLimit(40);
              }}
              className={`px-2 py-1 rounded-lg font-bold ${
                postStatusFilter === st
                  ? "bg-cyan-50 text-cyan-800 border border-cyan-300"
                  : "bg-slate-50 text-slate-600 border border-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {hitlPendingCount > 0 && (
          <button
            type="button"
            disabled={promotingHitl || pushing}
            onClick={onAutoPromoteHitl}
            className="w-full py-2 px-3 rounded-xl font-bold text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50"
          >
            {promotingHitl
              ? "Upgrading & Publishing HITL..."
              : `Auto-Publish ${hitlPendingCount} HITL Guide(s) → Live`}
          </button>
        )}

        {onRepairExisting && posts.length > 0 && (
          <button
            type="button"
            disabled={repairingExisting || promotingHitl || pushing}
            onClick={onRepairExisting}
            className="w-full py-1.5 px-3 rounded-xl font-bold text-[11px] bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 disabled:opacity-50"
            title="Fix legacy tables, contractions (>=12), internal links (>=3), and remove synthetic appendices across existing guides"
          >
            {repairingExisting
              ? "Repairing Existing Guides..."
              : "Repair Tables & Priority Fixes (All Existing)"}
          </button>
        )}

        {posts.length === 0 ? (
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-center">
            No articles generated yet. Enqueue a keyword and click &ldquo;Generate Next Queued&rdquo;.
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[620px] overflow-y-auto pr-1">
            {visiblePosts.map((p) => (
              <div
                key={p.id}
                className={`p-2.5 rounded-2xl border transition flex items-start justify-between gap-2 ${
                  selectedPostId === p.id
                    ? "bg-cyan-50 border-cyan-400"
                    : "bg-slate-50 border-slate-200 hover:border-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectPost(p)}
                  className="text-left min-w-0 flex-1 space-y-1"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-bold text-slate-900 truncate text-[11px]">{p.title}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                        p.status === "PUBLISHED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {p.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-600 flex items-center justify-between font-mono">
                    <span>{p.wordCount.toLocaleString()}w • {p.targetGeo}</span>
                    <span>Score {p.score?.total || 0}/100</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePost(p.id)}
                  title="Delete guide draft"
                  className="p-1 rounded-lg bg-white hover:bg-red-50 border border-slate-200 text-red-700 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {filteredPosts.length > visiblePosts.length && (
              <button
                type="button"
                onClick={() => setPostsVisibleLimit((n) => n + 60)}
                className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-cyan-800 font-bold text-[11px]"
              >
                Show +60 more ({filteredPosts.length - visiblePosts.length} remaining)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Right Workspace: Selected Post HITL & GSC AI Studio */}
      <div className="lg:col-span-8">
        {!selectedPost ? (
          <div className="p-10 rounded-3xl bg-white border border-slate-200 text-center text-slate-600">
            Select a generated guide from the left directory to inspect quality gates, optimize with GSC intents, edit chapters, or push live.
          </div>
        ) : (
          <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
            {/* Selected Guide Header & Global Quick Actions */}
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 font-mono text-[10px] font-bold text-slate-700">
                    {selectedPost.targetGeo || "GLOBAL"}
                  </span>
                  <span className="font-mono text-[10px] text-cyan-800 truncate">
                    /guides/{selectedPost.slug}
                  </span>
                </div>
                <h3 className="text-sm font-black text-slate-900 mt-1 truncate">
                  {editTitle || selectedPost.title}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSaveHitl(false)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold inline-flex items-center gap-1 text-[11px]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-700" />
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  onClick={onAutoFinishSelectedPost}
                  disabled={autoPipelineRunning || humanizing || auditingQuality || pushing}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold inline-flex items-center gap-1 text-[11px] disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Auto Finish→Live</span>
                </button>
              </div>
            </div>

            {/* Persistent Compact Compliance Scorecard Strip */}
            <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">WORDS (&ge;1.5k)</div>
                <div
                  className={`font-black font-mono ${
                    selectedPost.wordCount >= 1500 ? "text-emerald-800" : "text-red-700"
                  }`}
                >
                  {selectedPost.wordCount.toLocaleString()}
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">SCORE</div>
                <div className="font-black font-mono text-cyan-800">
                  {selectedPost.score?.total || 0}/100
                </div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">E-E-A-T</div>
                <div className="font-bold font-mono text-slate-900">{selectedPost.score?.eeat || 0}/25</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">YMYL</div>
                <div className="font-bold font-mono text-slate-900">{selectedPost.score?.ymyl || 0}/20</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">AEO</div>
                <div className="font-bold font-mono text-slate-900">{selectedPost.score?.aeo || 0}/20</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">GEO</div>
                <div className="font-bold font-mono text-slate-900">{selectedPost.score?.geo || 0}/20</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[9px] text-slate-600">SEO</div>
                <div className="font-bold font-mono text-slate-900">{selectedPost.score?.seo || 0}/15</div>
              </div>
            </div>

            {selectedPost.score?.flags?.length > 0 && (
              <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-300 space-y-1">
                {selectedPost.score.flags.map((f: string, idx: number) => (
                  <div key={idx} className="text-[11px] text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Clean Organized Workspace Sub-Tabs */}
            <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
              {(
                [
                  { id: "audit", label: "Quality Audit & Gate", icon: ShieldCheck },
                  { id: "gsc", label: "GSC Intent & AEO/GEO AI", icon: Search },
                  { id: "meta", label: "Meta, TL;DR & Visuals", icon: Sparkles },
                  { id: "chapters", label: `Chapters (${editSections.length})`, icon: BookOpen },
                  { id: "publish", label: "Author/Reviewer & Push Live", icon: Send },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = subTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSubTab(t.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                      active
                        ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sub-Tab 1: Quality Audit & Humanizer */}
            {subTab === "audit" && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {audit && (
                      <span
                        className={`px-2 py-0.5 rounded-lg text-xs font-black font-mono ${
                          audit.grade === "A"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                            : audit.grade === "B"
                            ? "bg-cyan-50 text-cyan-800 border border-cyan-300"
                            : "bg-amber-50 text-amber-800 border border-amber-300"
                        }`}
                      >
                        GRADE {audit.grade} • {audit.pct}%
                      </span>
                    )}
                    <span className="text-[11px] font-bold text-slate-800">
                      Real-Time Quality &amp; AI-Tell Audit{" "}
                      {audit ? `(${audit.totalScore}/${audit.maxScore})` : "(Click Re-Check Quality)"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={onAuditQualityNow}
                      disabled={auditingQuality || humanizing || autoPipelineRunning}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-bold disabled:opacity-50"
                    >
                      {auditingQuality ? "Checking..." : "Re-Check Quality"}
                    </button>
                    <button
                      type="button"
                      onClick={onAiHumanizeAll}
                      disabled={humanizing || auditingQuality || autoPipelineRunning}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold disabled:opacity-50"
                    >
                      {humanizing ? "AI Polishing..." : "AI Humanize & Strip Tells"}
                    </button>
                  </div>
                </div>

                {audit && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                      {(audit.categories || []).map((cat: any) => (
                        <div key={cat.category} className="p-2 rounded-xl bg-white border border-slate-200 text-center">
                          <div className="text-[9px] text-slate-600 uppercase truncate">{cat.category}</div>
                          <div
                            className={`text-xs font-black font-mono ${
                              cat.pct >= 90 ? "text-emerald-800" : cat.pct >= 75 ? "text-cyan-800" : "text-amber-800"
                            }`}
                          >
                            {cat.pct}%
                          </div>
                        </div>
                      ))}
                    </div>

                    {audit.topFixes?.length > 0 && (
                      <div className="space-y-1 p-2.5 rounded-xl bg-white border border-amber-200">
                        <div className="text-[10px] font-bold text-amber-800 uppercase">
                          Priority Fixes ({audit.topFixes.length})
                        </div>
                        {audit.topFixes.slice(0, 6).map((fix: any, idx: number) => (
                          <div key={idx} className="text-[11px] text-slate-700 flex items-center justify-between gap-2">
                            <span className="truncate">• [{fix.category}] {fix.check}</span>
                            <span className="text-amber-800 font-mono text-[10px] shrink-0">{fix.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAllChecks((v) => !v)}
                        className="text-[10px] font-bold text-cyan-800 hover:underline"
                      >
                        {showAllChecks ? "Hide full checklist" : `Show all ${audit.checks?.length || 0} quality checks`}
                      </button>
                      {showAllChecks && (
                        <div className="mt-2 max-h-64 overflow-y-auto space-y-1 pr-1">
                          {(audit.checks || []).map((c: any, idx: number) => (
                            <div
                              key={idx}
                              className="text-[10px] flex items-center justify-between gap-2 py-1 border-b border-slate-200"
                            >
                              <span
                                className={
                                  c.status === "PASS"
                                    ? "text-emerald-800 font-medium"
                                    : c.status === "WARN"
                                    ? "text-amber-800 font-medium"
                                    : "text-red-700 font-bold"
                                }
                              >
                                {c.status} • [{c.category}] {c.check}
                              </span>
                              <span className="text-slate-600 font-mono truncate max-w-[45%]">{c.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Sub-Tab 2: GSC Single Blog Intent AI Optimizer */}
            {subTab === "gsc" && (
              <GscSinglePostOptimizerCard
                postId={selectedPost.id}
                postSlug={selectedPost.slug}
                postKeyword={selectedPost.keyword}
                targetGeo={selectedPost.targetGeo || "GLOBAL"}
                llmConfig={llmConfigPayload}
                disabled={autoPipelineRunning || humanizing || pushing}
                onPostUpdated={onPostUpdated}
                onQueueUpdated={onQueueUpdated}
                onNotify={onNotify}
              />
            )}

            {/* Sub-Tab 3: Meta, TL;DR & Visuals */}
            {subTab === "meta" && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">Article H1 Title</label>
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Article H1 Title"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      SEO Meta Title ({editMetaTitle.length}/65)
                    </label>
                    <input
                      type="text"
                      value={editMetaTitle}
                      onChange={(e) => setEditMetaTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                      SEO Meta Description ({editMetaDesc.length}/160)
                    </label>
                    <input
                      type="text"
                      value={editMetaDesc}
                      onChange={(e) => setEditMetaDesc(e.target.value)}
                      className={`w-full px-3 py-2 rounded-xl bg-slate-50 border text-slate-800 ${
                        editMetaDesc.length > 160 ? "border-red-400" : "border-slate-200"
                      }`}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Cluster Role</label>
                    <select
                      value={editClusterRole}
                      onChange={(e) => setEditClusterRole(e.target.value as SeoClusterRole)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                    >
                      <option value="PILLAR">PILLAR</option>
                      <option value="SPOKE_COST">SPOKE_COST</option>
                      <option value="SPOKE_VS">SPOKE_VS</option>
                      <option value="SPOKE_LOCAL">SPOKE_LOCAL</option>
                      <option value="SPOKE_GUIDE">SPOKE_GUIDE</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Parent Pillar Slug</label>
                    <input
                      type="text"
                      value={editParentPillar}
                      onChange={(e) => setEditParentPillar(e.target.value)}
                      placeholder="optional-parent-pillar-slug"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                    AEO Direct Answer / TL;DR ({wordCountQuick(editTldr)} words • ideal 40–75)
                  </label>
                  <textarea
                    rows={3}
                    value={editTldr}
                    onChange={(e) => setEditTldr(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-cyan-800 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Original Guide Images &amp; Diagrams ({editImages.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                    <AdminAssetUploader
                      label="Upload Diagram / Real Asset"
                      bucket="photos"
                      value={pendingImageUrl}
                      onChange={setPendingImageUrl}
                    />
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        placeholder="Image Alt & Caption"
                        value={pendingImageCaption}
                        onChange={(e) => setPendingImageCaption(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-900 text-[11px]"
                      />
                      <button
                        type="button"
                        disabled={!pendingImageUrl.trim()}
                        onClick={() => {
                          if (!pendingImageUrl.trim()) return;
                          setEditImages((prev) => [
                            ...prev,
                            {
                              url: pendingImageUrl.trim(),
                              alt: pendingImageCaption.trim() || editTitle,
                              caption: pendingImageCaption.trim() || undefined,
                            },
                          ]);
                          setPendingImageUrl("");
                          setPendingImageCaption("");
                        }}
                        className="w-full py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold text-[11px] disabled:opacity-40"
                      >
                        + Attach Visual to Guide
                      </button>
                    </div>
                  </div>
                  {editImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {editImages.map((img, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 p-1.5 rounded-lg bg-white border border-slate-300 text-[10px]"
                        >
                          <img title={img.alt} loading="eager" src={img.url} alt={img.alt} className="w-10 h-8 rounded object-cover" />
                          <span className="max-w-[140px] truncate text-slate-700">{img.caption || img.alt}</span>
                          <button
                            type="button"
                            onClick={() => setEditImages((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-700 hover:bg-red-50 rounded px-1 font-bold"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">YMYL Safety Disclaimer</label>
                    <textarea
                      rows={2}
                      value={editYmyl}
                      onChange={(e) => setEditYmyl(e.target.value)}
                      className="w-full p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-600 mb-1">Sponsorship Disclosure</label>
                    <textarea
                      rows={2}
                      value={editSponsorship}
                      onChange={(e) => setEditSponsorship(e.target.value)}
                      className="w-full p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Sub-Tab 4: Chapter-by-Chapter Editor */}
            {subTab === "chapters" && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1 max-h-96 overflow-y-auto pr-1">
                  {editSections.map((sec, idx) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSectionId(sec.id)}
                      className={`w-full p-2 rounded-xl text-left text-[11px] border transition ${
                        activeSection?.id === sec.id
                          ? "bg-emerald-50 border-emerald-300 text-slate-900 font-semibold"
                          : "bg-slate-50 border-slate-200 text-slate-700"
                      }`}
                    >
                      <div className="truncate">{idx + 1}. {sec.heading}</div>
                      <div className="text-[9px] text-slate-600 font-mono">{sec.wordCount} words</div>
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={generating}
                    onClick={onAppendDeepSection}
                    className="w-full py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-300 text-cyan-800 font-bold text-[11px] flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Append Deep Chapter (+500w)</span>
                  </button>
                </div>

                {activeSection && (
                  <div className="md:col-span-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={activeSection.heading}
                        onChange={(e) => {
                          setEditSections((prev) =>
                            prev.map((s) => (s.id === activeSection.id ? { ...s, heading: e.target.value } : s))
                          );
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 font-semibold"
                      />
                      <button
                        type="button"
                        disabled={generating}
                        onClick={() => onRegenSection(activeSection.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-cyan-800 font-semibold flex items-center gap-1 shrink-0"
                      >
                        <RefreshCw className={`w-3 h-3 ${generating ? "animate-spin" : ""}`} />
                        <span>AI Rewrite H2</span>
                      </button>
                    </div>
                    <textarea
                      rows={13}
                      value={activeSection.markdown}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditSections((prev) =>
                          prev.map((s) =>
                            s.id === activeSection.id ? { ...s, markdown: val, wordCount: wordCountQuick(val) } : s
                          )
                        );
                      }}
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px]"
                    />
                    <div className="text-[10px] text-slate-500 font-mono text-right">
                      Section words: {wordCountQuick(activeSection.markdown).toLocaleString()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Sub-Tab 5: Author/Reviewer Sign-off & Push Live */}
            {subTab === "publish" && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-300 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Country Editorial Sign-Off &amp; Push to Live</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch("/api/admin/seo/profiles", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "RESOLVE_COUNTRY_PAIR",
                            targetGeo: selectedPost.targetGeo || "GLOBAL",
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || "Resolve failed");
                        if (data.author?.name) setEditAuthor(data.author.name);
                        if (data.reviewer?.name) setEditReviewer(data.reviewer.name);
                        if (data.reviewer?.credentials) setEditReviewerCreds(data.reviewer.credentials);
                        onNotify(`Applied ${data.countryCode} desk: ${data.author?.name} + Reviewer ${data.reviewer?.name}`);
                      } catch (err: any) {
                        onNotify(`Bind country desk error: ${err.message}`);
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold text-[11px]"
                  >
                    Bind {selectedPost.targetGeo || "GLOBAL"} Author &amp; Reviewer
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Country Author Name *"
                    value={editAuthor}
                    onChange={(e) => setEditAuthor(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500"
                  />
                  <input
                    type="text"
                    placeholder="Reviewer Full Name *"
                    value={editReviewer}
                    onChange={(e) => setEditReviewer(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500"
                  />
                  <input
                    type="text"
                    placeholder="Reviewer Credentials"
                    value={editReviewerCreds}
                    onChange={(e) => setEditReviewerCreds(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Optional Webhook URL (https://myprefabroom.com/api/guides/sync)"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-mono text-[11px]"
                  />
                  <label className="flex items-center gap-2 text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={gitPushEnabled}
                      onChange={(e) => setGitPushEnabled(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span>Commit &amp; push to git</span>
                  </label>
                  <label className="flex items-center gap-2 text-emerald-800 px-2">
                    <input
                      type="checkbox"
                      checked={pingIndexersOnPush}
                      onChange={(e) => setPingIndexersOnPush(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span>Ping IndexNow + Google</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-emerald-200/70">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSaveHitl(false)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-900 font-bold flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-700" />
                      <span>Save HITL Changes</span>
                    </button>
                    {selectedPost.status === "PUBLISHED" && (
                      <Link
                        title={`View live guide: ${selectedPost.title}`}
                        href={`/guides/${selectedPost.slug}`}
                        target="_blank"
                        className="px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-semibold inline-flex items-center gap-1"
                      >
                        <span>View Live /guides/{selectedPost.slug}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={pushing}
                    onClick={onPushToLive}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold flex items-center gap-2 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50"
                  >
                    {pushing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                    <span>Approve &amp; Push to Live</span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
