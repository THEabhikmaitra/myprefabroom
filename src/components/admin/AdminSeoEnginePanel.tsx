"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  FileText,
  Loader2,
  MapPin,
  Play,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Zap,
} from "lucide-react";
import {
  LlmProviderType,
  SeoClusterRole,
  SeoGeoTarget,
  SeoGuideImage,
  SeoIntentType,
} from "@/lib/seoEngine/types";
import { SeoBatchConsole } from "./seo/SeoBatchConsole";
import { SeoPipelineSetupTab } from "./seo/SeoPipelineSetupTab";
import { SeoDiscoveryQueueTab } from "./seo/SeoDiscoveryQueueTab";
import { SeoLocationGapsTab } from "./seo/SeoLocationGapsTab";
import { SeoPostEditorTab } from "./seo/SeoPostEditorTab";

type EngineWorkspaceTab = "pipeline" | "queue" | "gaps" | "editor";

export const AdminSeoEnginePanel: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
  const [activeTab, setActiveTab] = useState<EngineWorkspaceTab>("queue");

  const [queue, setQueue] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [providers, setProviders] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [pushing, setPushing] = useState(false);
  const [humanizing, setHumanizing] = useState(false);
  const [auditingQuality, setAuditingQuality] = useState(false);
  const [localSingleRunning, setLocalSingleRunning] = useState(false);
  const [serverJob, setServerJob] = useState<any>(null);
  const [serverDisconnected, setServerDisconnected] = useState(false);
  const [turboCpuAuto, setTurboCpuAuto] = useState(true);
  const [pingGoogleBatch, setPingGoogleBatch] = useState(false);
  const [autoPipelineStatus, setAutoPipelineStatus] = useState<{
    activeTopicId?: string;
    queuePos?: number;
    queueTotal?: number;
    doneCount?: number;
    failedCount?: number;
    startedAtMs?: number;
    keyword: string;
    step: number;
    stepLabel: string;
  } | null>(null);
  const autoStopRequestedRef = useRef(false);
  const autoAbortsRef = useRef<Set<AbortController>>(new Set());
  const prevJobStatusRef = useRef<string>("IDLE");
  const pollFailuresRef = useRef<number>(0);

  const isBatchJobActive =
    serverJob?.status === "RUNNING" ||
    serverJob?.status === "PAUSING" ||
    serverJob?.status === "CANCELLING" ||
    serverJob?.status === "STOPPING";
  const autoPipelineRunning = localSingleRunning || isBatchJobActive;

  // CSV, Queue & Discovery Controls
  const [showCsvImporter, setShowCsvImporter] = useState(false);
  const [csvText, setCsvText] = useState("");
  const [csvConsolidateSynonyms, setCsvConsolidateSynonyms] = useState(true);
  const [csvRequeueDone, setCsvRequeueDone] = useState(false);
  const [csvPreview, setCsvPreview] = useState<any>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [queueSearch, setQueueSearch] = useState("");
  const [queueStatusFilter, setQueueStatusFilter] = useState<"ALL" | "QUEUED" | "DONE" | "FAILED">("ALL");
  const [queueVisibleLimit, setQueueVisibleLimit] = useState(80);
  const [postSearch, setPostSearch] = useState("");
  const [postStatusFilter, setPostStatusFilter] = useState<"ALL" | "PUBLISHED" | "HITL_REVIEW" | "APPROVED">("ALL");
  const [postsVisibleLimit, setPostsVisibleLimit] = useState(40);
  const [loadingPostBody, setLoadingPostBody] = useState(false);
  const [clearingQueue, setClearingQueue] = useState(false);
  const [discoveringGoogle, setDiscoveringGoogle] = useState(false);
  const [queueingBatch, setQueueingBatch] = useState(false);
  const [googleSeed, setGoogleSeed] = useState("");
  const [googleGeo, setGoogleGeo] = useState<SeoGeoTarget>("IN");
  const [discoveredTopics, setDiscoveredTopics] = useState<any[]>([]);
  const [selectedGoogleSlugs, setSelectedGoogleSlugs] = useState<Record<string, boolean>>({});
  const [liveQualityAudit, setLiveQualityAudit] = useState<{ postId: string; report: any } | null>(null);
  const [promotingHitl, setPromotingHitl] = useState(false);
  const [repairingExisting, setRepairingExisting] = useState(false);
  const [locationGaps, setLocationGaps] = useState<any[]>([]);
  const [locationGapSummary, setLocationGapSummary] = useState<{
    totalTracked: number;
    needingBlogs: number;
    indexedReady: number;
    curatedNeedingBlogs: number;
  } | null>(null);
  const [locGapFilter, setLocGapFilter] = useState<"NEEDS_BLOGS" | "ALL" | "INDEXED">("NEEDS_BLOGS");
  const [locGapSearch, setLocGapSearch] = useState("");
  const [queueingLocKey, setQueueingLocKey] = useState<string | null>(null);

  // LLM + Word Floor Config (Aligned with 1,500w Gate A floor, default 3,000w flagship depth)
  const [provider, setProvider] = useState<LlmProviderType>("auto");
  const [modelName, setModelName] = useState("");
  const [runtimeApiKey, setRuntimeApiKey] = useState("");
  const [minWords, setMinWords] = useState(3000);

  // Add Keyword Form
  const [newKeyword, setNewKeyword] = useState("");
  const [newGeo, setNewGeo] = useState<SeoGeoTarget>("GLOBAL");
  const [newIntent, setNewIntent] = useState<SeoIntentType>("COST");
  const [newClusterRole, setNewClusterRole] = useState<SeoClusterRole>("PILLAR");
  const [newParentPillar, setNewParentPillar] = useState("");
  const [newPublishTier, setNewPublishTier] = useState(1);
  const [newPreset] = useState("terrace-room");

  // Active HITL Post Editor State
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMetaTitle, setEditMetaTitle] = useState("");
  const [editMetaDesc, setEditMetaDesc] = useState("");
  const [editTldr, setEditTldr] = useState("");
  const [editYmyl, setEditYmyl] = useState("");
  const [editSponsorship, setEditSponsorship] = useState("");
  const [editClusterRole, setEditClusterRole] = useState<SeoClusterRole>("PILLAR");
  const [editParentPillar, setEditParentPillar] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editReviewer, setEditReviewer] = useState("");
  const [editReviewerCreds, setEditReviewerCreds] = useState("Licensed Modular Structural Consultant");
  const [editSections, setEditSections] = useState<any[]>([]);
  const [editImages, setEditImages] = useState<SeoGuideImage[]>([]);
  const [pendingImageUrl, setPendingImageUrl] = useState("");
  const [pendingImageCaption, setPendingImageCaption] = useState("");
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [gitPushEnabled, setGitPushEnabled] = useState(false);
  const [pingIndexersOnPush, setPingIndexersOnPush] = useState(true);
  const selectedPostIdRef = useRef<string | null>(null);

  const selectPostForHitl = useCallback(async (post: any) => {
    if (!post) return;
    selectedPostIdRef.current = post.id;
    setSelectedPostId(post.id);
    setEditTitle(post.title || "");
    setEditMetaTitle(post.metaTitle || "");
    setEditMetaDesc(post.metaDesc || "");
    setEditTldr(post.tldrAnswer || "");
    setEditYmyl(post.ymylDisclaimer || "");
    setEditSponsorship(post.sponsorshipDisclosure || "");
    setEditClusterRole(post.clusterRole || "PILLAR");
    setEditParentPillar(post.parentPillarSlug || "");
    setEditAuthor(post.authorName || "");
    setEditReviewer(post.reviewerName || "");
    setEditReviewerCreds(post.reviewerCreds || "Licensed Structural & Modular Engineer");
    setEditSections(Array.isArray(post.sections) ? post.sections : []);
    setEditImages(Array.isArray(post.guideImages) ? post.guideImages : []);
    setActiveSectionId(post.sections?.[0]?.id || null);

    if (post.isSummary || !Array.isArray(post.sections)) {
      setLoadingPostBody(true);
      try {
        const res = await fetch(`/api/admin/seo?postId=${encodeURIComponent(post.id)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (res.ok && data.post && selectedPostIdRef.current === post.id) {
          const full = data.post;
          setEditTitle(full.title || "");
          setEditMetaTitle(full.metaTitle || "");
          setEditMetaDesc(full.metaDesc || "");
          setEditTldr(full.tldrAnswer || "");
          setEditYmyl(full.ymylDisclaimer || "");
          setEditSponsorship(full.sponsorshipDisclosure || "");
          setEditClusterRole(full.clusterRole || "PILLAR");
          setEditParentPillar(full.parentPillarSlug || "");
          setEditAuthor(full.authorName || "");
          setEditReviewer(full.reviewerName || "");
          setEditReviewerCreds(full.reviewerCreds || "Licensed Structural & Modular Engineer");
          setEditSections(Array.isArray(full.sections) ? full.sections : []);
          setEditImages(Array.isArray(full.guideImages) ? full.guideImages : []);
          setActiveSectionId(full.sections?.[0]?.id || null);
          setPosts((prev) => prev.map((p) => (p.id === full.id ? full : p)));
          if (full.qualityAudit) {
            setLiveQualityAudit({ postId: full.id, report: full.qualityAudit });
          }
        }
      } catch {
        // Keep summary fields cleanly
      } finally {
        setLoadingPostBody(false);
      }
    }
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch("/api/admin/seo", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load SEO Engine");
        setQueue(data.queue || []);
        setPosts(data.posts || []);
        setProviders(data.providers || null);
        setLocationGaps(data.locationGaps || []);
        setLocationGapSummary(data.locationGapSummary || null);
        if (data.job) {
          setServerJob(data.job);
          prevJobStatusRef.current = data.job.status || "IDLE";
        }
        if (data.posts?.length > 0 && !selectedPostIdRef.current) {
          selectPostForHitl(data.posts[0]);
        }
      } catch (err: any) {
        onNotify(`SEO Engine Load Error: ${err.message}`);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [onNotify, selectPostForHitl]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Persistent background job polling
  useEffect(() => {
    const active =
      serverJob?.status === "RUNNING" ||
      serverJob?.status === "PAUSING" ||
      serverJob?.status === "CANCELLING" ||
      serverJob?.status === "STOPPING";
    if (!active && !serverDisconnected) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch("/api/admin/seo?jobStatus=1", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok || cancelled || !data?.job) {
          throw new Error("Server unreachable");
        }
        const wasDisconnected = pollFailuresRef.current >= 2;
        pollFailuresRef.current = 0;
        if (wasDisconnected) setServerDisconnected(false);

        const nextJob = data.job;
        setServerJob(nextJob);

        if (Array.isArray(nextJob.recentUpdates) && nextJob.recentUpdates.length > 0) {
          const updateMap = new Map<string, any>(nextJob.recentUpdates.map((u: any) => [u.topicId, u]));
          setQueue((prev) =>
            prev.map((q) => {
              const upd = updateMap.get(q.id);
              if (!upd) return q;
              return { ...q, status: upd.status, postId: upd.postId || q.postId, errorMsg: upd.errorMsg || null };
            })
          );
          const newSummaries = nextJob.recentUpdates.map((u: any) => u.postSummary).filter(Boolean);
          if (newSummaries.length > 0) {
            setPosts((prev) => {
              const byId = new Map<string, any>(prev.map((p) => [p.id, p]));
              for (const s of newSummaries) byId.set(s.id, s);
              return Array.from(byId.values());
            });
          }
        }

        const wasActive =
          prevJobStatusRef.current === "RUNNING" ||
          prevJobStatusRef.current === "PAUSING" ||
          prevJobStatusRef.current === "CANCELLING" ||
          prevJobStatusRef.current === "STOPPING";
        prevJobStatusRef.current = nextJob.status;
        if (wasActive && !["RUNNING", "PAUSING", "CANCELLING", "STOPPING"].includes(nextJob.status)) {
          onNotify(
            `Background Batch ${nextJob.status}: ${nextJob.doneCount}/${nextJob.totalTargets} Live (${nextJob.failedCount} failed).`
          );
          loadData(true);
        } else if (wasDisconnected) {
          onNotify(`Server reconnected — Batch status: ${nextJob.status}`);
          loadData(true);
        }
      } catch {
        if (cancelled) return;
        pollFailuresRef.current += 1;
        if (pollFailuresRef.current >= 2) {
          setServerDisconnected(true);
        }
      }
    };

    const timer = setInterval(poll, serverDisconnected ? 2000 : 1200);
    const onVis = () => {
      if (document.visibilityState === "visible") poll();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [serverJob?.status, serverDisconnected, loadData, onNotify]);

  const hasCloudProvider = Boolean(
    runtimeApiKey.trim() ||
      providers?.envKeys?.gemini ||
      providers?.envKeys?.nvidiaNim ||
      providers?.envKeys?.groq ||
      providers?.envKeys?.openrouter
  );

  const llmConfigPayload = {
    provider,
    model: modelName.trim() || undefined,
    apiKey: runtimeApiKey.trim() || undefined,
  };

  const autoLlmConfigPayload =
    turboCpuAuto && !hasCloudProvider && provider === "auto"
      ? { provider: "deterministic" as LlmProviderType }
      : llmConfigPayload;

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    const res = await fetch("/api/admin/seo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ENQUEUE",
        keyword: newKeyword,
        targetGeo: newGeo,
        intent: newIntent,
        clusterRole: newClusterRole,
        parentPillarSlug: newParentPillar.trim() || undefined,
        publishTier: newPublishTier,
        linkedPresetCode: newPreset,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      onNotify(`Error: ${data.error}`);
      return;
    }
    setNewKeyword("");
    onNotify(`Queued keyword "${data.topic.keyword}" (${data.topic.targetGeo}).`);
    loadData();
  };

  const handleClearQueue = async (scope: "DONE" | "FAILED" | "QUEUED" | "ALL") => {
    if (scope === "ALL" && !confirm("Clear ALL topics from the Topic Queue?")) return;
    setClearingQueue(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CLEAR_QUEUE", scope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Clear failed");
      onNotify(`Cleared ${data.deleted || 0} topic(s) (${scope}).`);
      await loadData();
    } catch (err: any) {
      onNotify(`Clear Error: ${err.message}`);
    } finally {
      setClearingQueue(false);
    }
  };

  const handleSeedDefaults = async () => {
    setClearingQueue(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEED_DEFAULTS" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Restore failed");
      onNotify(`Restored ${data.seeded || 0} default topic(s) to queue.`);
      await loadData();
    } catch (err: any) {
      onNotify(`Restore Error: ${err.message}`);
    } finally {
      setClearingQueue(false);
    }
  };

  const handleDiscoverGoogle = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setDiscoveringGoogle(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "DISCOVER_GOOGLE_TOPICS",
          seedQuery: googleSeed.trim() || undefined,
          targetGeo: googleGeo,
          maxResults: 15,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Google topic discovery failed");
      const items = Array.isArray(data.suggestions) ? data.suggestions : [];
      setDiscoveredTopics(items);
      const nextSelected: Record<string, boolean> = {};
      items.slice(0, 5).forEach((it: any) => {
        nextSelected[it.slug] = true;
      });
      setSelectedGoogleSlugs(nextSelected);
      onNotify(
        items.length > 0
          ? `Found ${items.length} fresh Google Search topic(s) for ${googleGeo}.`
          : `No net-new Google Search topics left for that query.`
      );
    } catch (err: any) {
      onNotify(`Google Discovery Error: ${err.message}`);
    } finally {
      setDiscoveringGoogle(false);
    }
  };

  const handleEnqueueDiscovered = async (topicsToAdd: any[]) => {
    if (topicsToAdd.length === 0) return;
    setQueueingBatch(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ENQUEUE_BATCH", topics: topicsToAdd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Enqueue failed");
      const addedSlugs = new Set(topicsToAdd.map((t) => t.slug));
      setDiscoveredTopics((prev) => prev.filter((t) => !addedSlugs.has(t.slug)));
      setSelectedGoogleSlugs((prev) => {
        const copy = { ...prev };
        addedSlugs.forEach((s) => delete copy[s]);
        return copy;
      });
      onNotify(`Queued ${data.count || topicsToAdd.length} Google Search topic(s).`);
      await loadData();
    } catch (err: any) {
      onNotify(`Queue Error: ${err.message}`);
    } finally {
      setQueueingBatch(false);
    }
  };

  const handleQueueLocationBlogs = async (gap: any) => {
    setQueueingLocKey(gap.key);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "QUEUE_LOCATION_BLOGS",
          countryCode: gap.countryCode,
          countryName: gap.countryName,
          stateName: gap.stateName,
          cityName: gap.cityName,
          citySlug: gap.citySlug,
          isCurated: gap.isCurated,
          needed: Math.max(1, gap.missingBlogsNeeded || 3),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to queue location blogs");
      onNotify(`Queued ${data.queuedCount || 0} localized blog(s) for ${gap.cityName}, ${gap.countryCode}.`);
      await loadData(true);
    } catch (err: any) {
      onNotify(`Location Queue Error: ${err.message}`);
    } finally {
      setQueueingLocKey(null);
    }
  };

  const handleQueueTopLocationGaps = async () => {
    setQueueingLocKey("__TOP_GAPS__");
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "QUEUE_TOP_LOCATION_GAPS", limit: 5 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to queue gap cities");
      onNotify(
        `Queued ${data.totalQueued || 0} localized blog topic(s) across ${data.citiesQueued || 0} location(s).`
      );
      await loadData(true);
    } catch (err: any) {
      onNotify(`Batch Location Queue Error: ${err.message}`);
    } finally {
      setQueueingLocKey(null);
    }
  };

  const handleSeedPrefabNicheClusters = async () => {
    setQueueingLocKey("__NICHE_SEED__");
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEED_PREFAB_NICHE_TOPICS", metroLimit: 12 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed seeding prefab topics");
      onNotify(
        `Seeded ${data.seededNiche || 0} prefab niche topics + ${data.seededMetros || 0} metro cluster topics across ${data.metrosTargeted || 0} cities.`
      );
      await loadData(true);
    } catch (err: any) {
      onNotify(`Niche Seed Error: ${err.message}`);
    } finally {
      setQueueingLocKey(null);
    }
  };

  const handleGenerate = async (topic?: any) => {
    setGenerating(true);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          action: topic ? "GENERATE" : "RUN_NEXT_QUEUED",
          topicId: topic?.id,
          minWords,
          llmConfig: autoLlmConfigPayload,
          reviewerName: editReviewer.trim() || undefined,
          reviewerCreds: editReviewerCreds.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      onNotify(
        `Generated ${data.wordCount.toLocaleString()}w (Score ${data.scoreTotal}/100${data.grade ? ` • Grade ${data.grade}` : ""}) — Ready for HITL Review!`
      );
      await loadData();
      const freshRes = await fetch("/api/admin/seo", { cache: "no-store" });
      const freshData = await freshRes.json();
      const found = (freshData.posts || []).find((p: any) => p.id === data.postId);
      if (found) {
        await selectPostForHitl(found);
        setActiveTab("editor");
      }
    } catch (err: any) {
      onNotify(
        `Generation Error: ${err?.name === "AbortError" ? "Request timed out after 3 minutes." : err.message}`
      );
    } finally {
      clearTimeout(timer);
      setGenerating(false);
    }
  };

  const handleSaveHitl = async (markApproved = false): Promise<boolean> => {
    if (!selectedPostId) return false;
    try {
      const res = await fetch("/api/admin/seo", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedPostId,
          title: editTitle,
          metaTitle: editMetaTitle,
          metaDesc: editMetaDesc,
          clusterRole: editClusterRole,
          parentPillarSlug: editParentPillar.trim() || null,
          tldrAnswer: editTldr,
          ymylDisclaimer: editYmyl,
          sponsorshipDisclosure: editSponsorship,
          authorName: editAuthor,
          reviewerName: editReviewer,
          reviewerCreds: editReviewerCreds,
          sections: editSections,
          guideImages: editImages,
          ...(markApproved ? { status: "APPROVED" } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(`Save Error: ${data.error}`);
        return false;
      }
      if (data.post) {
        setPosts((prev) => prev.map((p) => (p.id === data.post.id ? data.post : p)));
        selectPostForHitl(data.post);
      }
      onNotify(`HITL Updated (${data.post.wordCount.toLocaleString()} words • Score ${data.post.score.total}/100)`);
      await loadData(true);
      return true;
    } catch (err: any) {
      onNotify(`Save Error: ${err.message}`);
      return false;
    }
  };

  const handleAppendDeepSection = async () => {
    if (!selectedPostId) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPEND_SECTION",
          postId: selectedPostId,
          llmConfig: autoLlmConfigPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onNotify(`Expanded to ${data.wordCount.toLocaleString()} words! (Score ${data.scoreTotal}/100)`);
      const fresh = await (await fetch("/api/admin/seo", { cache: "no-store" })).json();
      setPosts(fresh.posts || []);
      const found = (fresh.posts || []).find((p: any) => p.id === selectedPostId);
      if (found) selectPostForHitl(found);
    } catch (err: any) {
      onNotify(`Expand Error: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenSection = async (sectionId: string) => {
    if (!selectedPostId) return;
    setGenerating(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REGEN_SECTION",
          postId: selectedPostId,
          sectionId,
          llmConfig: llmConfigPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onNotify(`Section regenerated! Total: ${data.wordCount.toLocaleString()} words.`);
      const fresh = await (await fetch("/api/admin/seo", { cache: "no-store" })).json();
      setPosts(fresh.posts || []);
      const found = (fresh.posts || []).find((p: any) => p.id === selectedPostId);
      if (found) selectPostForHitl(found);
    } catch (err: any) {
      onNotify(`Section Regen: ${err.message}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleAuditQualityNow = async () => {
    if (!selectedPostId) return;
    setAuditingQuality(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "AUDIT_QUALITY",
          postId: selectedPostId,
          title: editTitle,
          metaTitle: editMetaTitle,
          metaDesc: editMetaDesc,
          tldrAnswer: editTldr,
          sections: editSections,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Audit failed");
      setLiveQualityAudit({ postId: selectedPostId, report: data.qualityAudit });
      onNotify(
        `Quality Audit: Grade ${data.qualityAudit.grade} (${data.qualityAudit.pct}% • ${data.qualityAudit.totalScore}/${data.qualityAudit.maxScore})`
      );
    } catch (err: any) {
      onNotify(`Quality Audit Error: ${err.message}`);
    } finally {
      setAuditingQuality(false);
    }
  };

  const handleAiHumanizeAll = async () => {
    if (!selectedPostId) return;
    setHumanizing(true);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 180000);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          action: "AI_HUMANIZE_POST",
          postId: selectedPostId,
          title: editTitle,
          metaTitle: editMetaTitle,
          metaDesc: editMetaDesc,
          tldrAnswer: editTldr,
          sections: editSections,
          minWords,
          llmConfig: autoLlmConfigPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI Humanize failed");
      setPosts((prev) => prev.map((p) => (p.id === selectedPostId ? data.post : p)));
      selectPostForHitl(data.post);
      setLiveQualityAudit({ postId: selectedPostId, report: data.post.qualityAudit });
      onNotify(`AI Editorial Pass (${data.engineUsed}): Grade ${data.post.qualityAudit.grade} (${data.post.qualityAudit.pct}%)`);
    } catch (err: any) {
      onNotify(
        `AI Humanize Error: ${err?.name === "AbortError" ? "Request timed out after 3 minutes." : err.message}`
      );
    } finally {
      clearTimeout(timer);
      setHumanizing(false);
    }
  };

  const handlePushToLive = async () => {
    if (!selectedPostId) return;
    setPushing(true);
    try {
      const savedOk = await handleSaveHitl(true);
      if (!savedOk) return;

      const res = await fetch("/api/admin/seo/push-live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: selectedPostId,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Push failed");
      onNotify(data.message);
      loadData();
    } catch (err: any) {
      onNotify(`Push Blocked: ${err.message}`);
    } finally {
      setPushing(false);
    }
  };

  const handleAutoPromoteHitl = async () => {
    setPromotingHitl(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "AUTO_PROMOTE_HITL",
          llmConfig: autoLlmConfigPayload,
          reviewerName: editReviewer.trim() || undefined,
          reviewerCreds: editReviewerCreds.trim() || undefined,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
          pingGoogle: pingIndexersOnPush,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auto HITL promotion failed");
      onNotify(`Auto-HITL: ${data.promoted?.length || 0} promoted live, ${data.blocked?.length || 0} blocked.`);
      await loadData();
    } catch (err: any) {
      onNotify(`Auto-HITL Error: ${err.message}`);
    } finally {
      setPromotingHitl(false);
    }
  };

  const handleRepairExistingGuides = async () => {
    setRepairingExisting(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REPAIR_EXISTING_GUIDES" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Repair failed");
      onNotify(
        `Repaired ${data.repairedCount || 0}/${data.checked || 0} guides (${data.alreadyCleanCount || 0} already clean).`
      );
      selectedPostIdRef.current = null;
      await loadData();
    } catch (err: any) {
      onNotify(`Repair Error: ${err.message}`);
    } finally {
      setRepairingExisting(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Delete this generated guide from DB and local storage?")) return;
    try {
      const res = await fetch(`/api/admin/seo?id=${encodeURIComponent(postId)}&type=post`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed");
      if (selectedPostId === postId) {
        selectedPostIdRef.current = null;
        setSelectedPostId(null);
      }
      onNotify(`Deleted guide ${data.slug || postId}.`);
      await loadData(true);
    } catch (err: any) {
      onNotify(`Delete Error: ${err.message}`);
    }
  };

  const throwIfAutoStopped = () => {
    if (autoStopRequestedRef.current) {
      throw new Error("Auto pipeline stopped by user.");
    }
  };

  const runPostAuditHumanizeAndPush = async (
    postId: string,
    keywordLabel: string,
    opts?: {
      topicId?: string;
      queuePos?: number;
      queueTotal?: number;
      useDraftEdits?: boolean;
    }
  ) => {
    const updateStep = (step: number, stepLabel: string) =>
      setAutoPipelineStatus({
        activeTopicId: opts?.topicId,
        queuePos: opts?.queuePos,
        queueTotal: opts?.queueTotal,
        keyword: keywordLabel,
        step,
        stepLabel,
      });

    const prefix = opts?.queuePos && opts?.queueTotal ? `[${opts.queuePos}/${opts.queueTotal}] ` : "";

    const postJsonStep = async (url: string, body: Record<string, any>, timeoutMs: number) => {
      throwIfAutoStopped();
      const ctrl = new AbortController();
      autoAbortsRef.current.add(ctrl);
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
        return data;
      } finally {
        clearTimeout(timer);
        autoAbortsRef.current.delete(ctrl);
      }
    };

    updateStep(2, "Re-Check Quality");
    setAuditingQuality(true);
    try {
      const auditData = await postJsonStep(
        "/api/admin/seo",
        {
          action: "AUDIT_QUALITY",
          postId,
          ...(opts?.useDraftEdits
            ? {
                title: editTitle,
                metaTitle: editMetaTitle,
                metaDesc: editMetaDesc,
                tldrAnswer: editTldr,
                sections: editSections,
              }
            : {}),
        },
        45000
      );
      setLiveQualityAudit({ postId, report: auditData.qualityAudit });
    } finally {
      setAuditingQuality(false);
    }

    updateStep(3, "AI Humanize & Strip Tells");
    setHumanizing(true);
    let finalAudit: any = null;
    let humanizedPost: any = null;
    try {
      const humData = await postJsonStep(
        "/api/admin/seo",
        {
          action: "AI_HUMANIZE_POST",
          postId,
          ...(opts?.useDraftEdits
            ? {
                title: editTitle,
                metaTitle: editMetaTitle,
                metaDesc: editMetaDesc,
                tldrAnswer: editTldr,
                sections: editSections,
              }
            : {}),
          minWords,
          llmConfig: autoLlmConfigPayload,
        },
        180000
      );
      humanizedPost = humData.post;
      finalAudit = humData.post?.qualityAudit || null;
      if (humanizedPost) {
        setPosts((prev) =>
          prev.some((p) => p.id === postId)
            ? prev.map((p) => (p.id === postId ? humanizedPost : p))
            : [humanizedPost, ...prev]
        );
        selectPostForHitl(humanizedPost);
        if (finalAudit) setLiveQualityAudit({ postId, report: finalAudit });
      }
    } finally {
      setHumanizing(false);
    }

    updateStep(4, "Approve & Push to Live");
    setPushing(true);
    try {
      if (!humanizedPost?.reviewerName?.trim()) {
        throwIfAutoStopped();
        let fallbackReviewer = editReviewer.trim();
        let fallbackCreds = editReviewerCreds.trim();
        let fallbackAuthor = editAuthor.trim();
        if (!fallbackReviewer) {
          const pairRes = await fetch("/api/admin/seo/profiles", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "RESOLVE_COUNTRY_PAIR",
              targetGeo: humanizedPost?.targetGeo || "GLOBAL",
            }),
          });
          const pairData = await pairRes.json().catch(() => ({}));
          if (pairRes.ok && pairData?.reviewer?.name) {
            fallbackReviewer = pairData.reviewer.name;
            fallbackCreds = pairData.reviewer.credentials || fallbackCreds;
            fallbackAuthor = pairData.author?.name || fallbackAuthor;
          }
        }
        await fetch("/api/admin/seo", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: postId,
            ...(fallbackAuthor ? { authorName: fallbackAuthor } : {}),
            ...(fallbackReviewer ? { reviewerName: fallbackReviewer } : {}),
            ...(fallbackCreds ? { reviewerCreds: fallbackCreds } : {}),
            status: "APPROVED",
          }),
        });
      }

      const pushData = await postJsonStep(
        "/api/admin/seo/push-live",
        {
          postId,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
        },
        90000
      );
      onNotify(
        `${prefix}Live /guides/${pushData.slug}${
          finalAudit ? ` (Grade ${finalAudit.grade} • ${finalAudit.pct}%)` : ""
        }`
      );
    } finally {
      setPushing(false);
    }
  };

  const executeAutoPipelineOne = async (topic: any, options?: { pingGoogle?: boolean }) => {
    throwIfAutoStopped();
    const ctrl = new AbortController();
    autoAbortsRef.current.add(ctrl);
    const timer = setTimeout(() => ctrl.abort(), 300000);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({
          action: "AUTO_PIPELINE_ONE",
          topicId: topic.id,
          minWords,
          llmConfig: autoLlmConfigPayload,
          reviewerName: editReviewer.trim() || undefined,
          reviewerCreds: editReviewerCreds.trim() || undefined,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
          pingGoogle: Boolean(options?.pingGoogle),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return data;
    } finally {
      clearTimeout(timer);
      autoAbortsRef.current.delete(ctrl);
    }
  };

  const handleResetStuckTopics = async () => {
    setClearingQueue(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESET_STUCK" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Reset failed");
      onNotify(`Re-queued ${data.resetCount || 0} stuck/failed topic(s).`);
      await loadData(true);
    } catch (err: any) {
      onNotify(`Reset Error: ${err.message}`);
    } finally {
      setClearingQueue(false);
    }
  };

  const handlePurgeOffTopic = async () => {
    setClearingQueue(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PURGE_OFFTOPIC" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Clean failed");
      onNotify(`Removed ${data.deleted || 0} non-prefab off-topic row(s).`);
      await loadData(true);
    } catch (err: any) {
      onNotify(`Clean Error: ${err.message}`);
    } finally {
      setClearingQueue(false);
    }
  };

  const handleRunFullAutoForTopic = async (topic: any) => {
    if (autoPipelineRunning) return;
    autoStopRequestedRef.current = false;
    setLocalSingleRunning(true);
    setAutoPipelineStatus({
      activeTopicId: topic.id,
      queuePos: 1,
      queueTotal: 1,
      doneCount: 0,
      failedCount: 0,
      startedAtMs: Date.now(),
      keyword: topic.keyword,
      step: 1,
      stepLabel: "Generating + Quality Check + Humanize + Live Push",
    });
    setGenerating(true);
    try {
      const resData = await executeAutoPipelineOne(topic, { pingGoogle: pingIndexersOnPush });
      if (resData?.postSummary) {
        setPosts((prev) => [resData.postSummary, ...prev.filter((p) => p.id !== resData.postSummary.id)]);
        selectPostForHitl(resData.postSummary);
      }
      onNotify(
        `Live /guides/${resData.slug} (${resData.wordCount.toLocaleString()}w • Grade ${resData.grade} ${resData.scoreTotal}/100)`
      );
      await loadData(true);
    } catch (err: any) {
      onNotify(
        err?.name === "AbortError" || autoStopRequestedRef.current
          ? "Auto pipeline stopped."
          : `Auto Pipeline Error (${topic.keyword}): ${err.message}`
      );
      await loadData(true);
    } finally {
      setGenerating(false);
      setLocalSingleRunning(false);
      setAutoPipelineStatus(null);
    }
  };

  const handleRunAllQueuedFullAuto = async () => {
    if (autoPipelineRunning) return;
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "START_BATCH",
          minWords,
          llmConfig: autoLlmConfigPayload,
          reviewerName: editReviewer.trim() || undefined,
          reviewerCreds: editReviewerCreds.trim() || undefined,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
          pingGoogle: pingGoogleBatch && pingIndexersOnPush,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to start background batch");
      prevJobStatusRef.current = data.job?.status || "RUNNING";
      setServerJob(data.job);
      onNotify(
        `Background Batch started (${data.job?.totalTargets || 0} topics • ${data.job?.workerCount || 1}x workers).`
      );
    } catch (err: any) {
      onNotify(`Auto-Run Error: ${err.message}`);
    }
  };

  const handlePauseBatch = async () => {
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PAUSE_BATCH" }),
      });
      const data = await res.json();
      if (data?.job) setServerJob(data.job);
      onNotify("Pausing batch safely — active guide finishes cleanly.");
    } catch (err: any) {
      onNotify(`Pause failed: ${err.message}`);
    }
  };

  const handleResumeBatch = async () => {
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESUME_BATCH", llmConfig: autoLlmConfigPayload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Failed to resume batch");
      prevJobStatusRef.current = data.job?.status || "RUNNING";
      setServerJob(data.job);
      onNotify(`Resumed held batch (${(data.job?.totalTargets || 0) - (data.job?.doneCount || 0)} remaining).`);
    } catch (err: any) {
      onNotify(`Resume failed: ${err.message}`);
    }
  };

  const handleCancelBatch = async (clearRemainingQueue = false) => {
    if (clearRemainingQueue && !confirm("Cancel batch AND remove all remaining QUEUED topics?")) {
      return;
    }
    autoStopRequestedRef.current = true;
    autoAbortsRef.current.forEach((c) => c.abort());
    autoAbortsRef.current.clear();
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCEL_BATCH", clearRemainingQueue }),
      });
      const data = await res.json();
      if (data?.job) setServerJob(data.job);
      await loadData(true);
      onNotify(
        clearRemainingQueue
          ? "Batch cancelled & remaining queued items cleared."
          : "Batch cancelled cleanly — completed guides kept live."
      );
    } catch (err: any) {
      onNotify(`Cancel error: ${err.message}`);
    }
  };

  const handleClearBatchConsole = async () => {
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CLEAR_BATCH_LOGS" }),
      });
      const data = await res.json();
      if (data?.job) setServerJob(data.job);
    } catch {
      // ignore clear errors
    }
  };

  const handlePreviewCsv = async (overrideText?: string) => {
    const targetText = overrideText !== undefined ? overrideText : csvText;
    if (!targetText.trim()) return;
    setImportingCsv(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "IMPORT_CSV",
          csvText: targetText,
          consolidateSynonyms: csvConsolidateSynonyms,
          previewOnly: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV parse failed");
      setCsvPreview(data);
    } catch (err: any) {
      onNotify(`CSV Preview Error: ${err.message}`);
    } finally {
      setImportingCsv(false);
    }
  };

  const handleCommitCsvImport = async () => {
    if (!csvText.trim()) return;
    setImportingCsv(true);
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "IMPORT_CSV",
          csvText,
          consolidateSynonyms: csvConsolidateSynonyms,
          requeueDone: csvRequeueDone,
          previewOnly: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "CSV import failed");
      onNotify(
        `CSV Imported: ${data.insertedCount} new + ${data.updatedCount} queued (${data.consolidatedCount} merged, ${data.rejectedCount} filtered).`
      );
      setCsvPreview(null);
      setCsvText("");
      setShowCsvImporter(false);
      await loadData(true);
    } catch (err: any) {
      onNotify(`CSV Import Error: ${err.message}`);
    } finally {
      setImportingCsv(false);
    }
  };

  const handleCsvFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setCsvPreview(null);
    await handlePreviewCsv(text);
  };

  const handleAutoFinishSelectedPost = async () => {
    if (!selectedPostId || autoPipelineRunning) return;
    autoStopRequestedRef.current = false;
    setLocalSingleRunning(true);
    try {
      await runPostAuditHumanizeAndPush(selectedPostId, editTitle || "Selected Guide", {
        useDraftEdits: true,
      });
      await loadData();
    } catch (err: any) {
      onNotify(
        err?.name === "AbortError" || autoStopRequestedRef.current
          ? "Auto pipeline stopped."
          : `Auto Finish Error: ${err.message}`
      );
    } finally {
      setLocalSingleRunning(false);
      setAutoPipelineStatus(null);
    }
  };

  const selectedPost = posts.find((p) => p.id === selectedPostId) || null;
  const queuedCount = queue.filter((t) => t.status === "QUEUED" || t.status === "GENERATING").length;
  const hitlCount = posts.filter((p) => p.status === "HITL_REVIEW" || p.status === "APPROVED").length;
  const publishedCount = posts.filter((p) => p.status === "PUBLISHED").length;

  return (
    <div className="space-y-4 text-xs">
      {/* Top Engine Header + Primary Batch Controls */}
      <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bot className="w-5 h-5 text-emerald-700" />
              <span>SEO / AEO / GEO Content Engine</span>
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Porta cabin &amp; prefab container authority writer ({minWords.toLocaleString()}w target • Gate A &ge;92% • Humanizer + GSC Intent AI).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full border text-[11px] font-mono ${
                providers?.ollama?.online
                  ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                  : "bg-slate-100 border-slate-300 text-slate-600"
              }`}
            >
              Ollama: {providers?.ollama?.online ? providers.ollama.installedModels.join(", ") || "online" : "offline (fallback ready)"}
            </span>

            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={generating || loading || autoPipelineRunning || queuedCount === 0}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-emerald-800 font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {generating && !autoPipelineRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{generating && !autoPipelineRunning ? "Writing Draft..." : "Generate Next Queued"}</span>
            </button>

            {isBatchJobActive ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={serverJob?.status === "PAUSING" || serverJob?.status === "CANCELLING"}
                  onClick={handlePauseBatch}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center gap-1.5 shadow disabled:opacity-50"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{serverJob?.status === "PAUSING" ? "Pausing..." : "Pause"}</span>
                </button>
                <button
                  type="button"
                  disabled={serverJob?.status === "CANCELLING"}
                  onClick={() => handleCancelBatch(false)}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold flex items-center gap-1.5 shadow disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{serverJob?.status === "CANCELLING" ? "Cancelling..." : "Cancel"}</span>
                </button>
              </div>
            ) : localSingleRunning ? (
              <button
                type="button"
                onClick={handlePauseBatch}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold flex items-center gap-1.5 shadow"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : serverJob?.status === "PAUSED" && queuedCount > 0 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResumeBatch}
                  disabled={generating || loading}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center gap-1.5 shadow disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume ({queuedCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCancelBatch(false)}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRunAllQueuedFullAuto}
                disabled={generating || loading || queuedCount === 0}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold flex items-center gap-1.5 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50 shadow-sm"
              >
                <Zap className="w-4 h-4" />
                <span>Auto-Run All ({queuedCount})</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean 4-Section Workspace Navigation Bar */}
        <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-100 border border-slate-200">
          {(
            [
              { id: "queue", label: "Discover & Queue", badge: `${queuedCount}`, icon: Sparkles },
              {
                id: "editor",
                label: "Drafts, GSC & Publish",
                badge: hitlCount > 0 ? `${hitlCount} HITL • ${publishedCount} live` : `${posts.length}`,
                icon: FileText,
              },
              {
                id: "gaps",
                label: "GEO Location Gaps",
                badge: locationGapSummary ? `${locationGapSummary.needingBlogs} need blogs` : "0",
                icon: MapPin,
              },
              { id: "pipeline", label: "Pipeline & LLM Setup", badge: `${minWords.toLocaleString()}w`, icon: Sliders },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-[11px] font-bold inline-flex items-center gap-2 transition ${
                  active
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? "text-emerald-700" : "text-slate-500"}`} />
                <span>{t.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono ${
                    active ? "bg-emerald-50 text-emerald-800 border border-emerald-200" : "bg-slate-200 text-slate-700"
                  }`}
                >
                  {t.badge}
                </span>
              </button>
            );
          })}
        </div>

        <SeoBatchConsole
          autoPipelineStatus={autoPipelineStatus}
          serverJob={serverJob}
          isBatchJobActive={isBatchJobActive}
          serverDisconnected={serverDisconnected}
          onPauseBatch={handlePauseBatch}
          onResumeBatch={handleResumeBatch}
          onCancelBatch={handleCancelBatch}
          onClearBatchConsole={handleClearBatchConsole}
        />
      </div>

      {/* Active Workspace Tab Panel */}
      {activeTab === "pipeline" && (
        <SeoPipelineSetupTab
          provider={provider}
          setProvider={setProvider}
          modelName={modelName}
          setModelName={setModelName}
          runtimeApiKey={runtimeApiKey}
          setRuntimeApiKey={setRuntimeApiKey}
          minWords={minWords}
          setMinWords={setMinWords}
          providers={providers}
          hasCloudProvider={hasCloudProvider}
          turboCpuAuto={turboCpuAuto}
          setTurboCpuAuto={setTurboCpuAuto}
          pingGoogleBatch={pingGoogleBatch}
          setPingGoogleBatch={setPingGoogleBatch}
          webhookUrl={webhookUrl}
          setWebhookUrl={setWebhookUrl}
          gitPushEnabled={gitPushEnabled}
          setGitPushEnabled={setGitPushEnabled}
          pingIndexersOnPush={pingIndexersOnPush}
          setPingIndexersOnPush={setPingIndexersOnPush}
          queuedCount={queuedCount}
          publishedCount={publishedCount}
          hitlCount={hitlCount}
          onGoToQueue={() => setActiveTab("queue")}
          onGoToEditor={() => setActiveTab("editor")}
        />
      )}

      {activeTab === "queue" && (
        <SeoDiscoveryQueueTab
          queue={queue}
          newKeyword={newKeyword}
          setNewKeyword={setNewKeyword}
          newGeo={newGeo}
          setNewGeo={setNewGeo}
          newIntent={newIntent}
          setNewIntent={setNewIntent}
          newClusterRole={newClusterRole}
          setNewClusterRole={setNewClusterRole}
          newPublishTier={newPublishTier}
          setNewPublishTier={setNewPublishTier}
          newParentPillar={newParentPillar}
          setNewParentPillar={setNewParentPillar}
          onAddTopic={handleAddTopic}
          googleSeed={googleSeed}
          setGoogleSeed={setGoogleSeed}
          googleGeo={googleGeo}
          setGoogleGeo={setGoogleGeo}
          discoveringGoogle={discoveringGoogle}
          discoveredTopics={discoveredTopics}
          setDiscoveredTopics={setDiscoveredTopics}
          selectedGoogleSlugs={selectedGoogleSlugs}
          setSelectedGoogleSlugs={setSelectedGoogleSlugs}
          queueingBatch={queueingBatch}
          onDiscoverGoogle={handleDiscoverGoogle}
          onEnqueueDiscovered={handleEnqueueDiscovered}
          showCsvImporter={showCsvImporter}
          setShowCsvImporter={setShowCsvImporter}
          csvText={csvText}
          setCsvText={setCsvText}
          csvConsolidateSynonyms={csvConsolidateSynonyms}
          setCsvConsolidateSynonyms={setCsvConsolidateSynonyms}
          csvRequeueDone={csvRequeueDone}
          setCsvRequeueDone={setCsvRequeueDone}
          csvPreview={csvPreview}
          setCsvPreview={setCsvPreview}
          importingCsv={importingCsv}
          onCsvFileUpload={handleCsvFileUpload}
          onPreviewCsv={handlePreviewCsv}
          onCommitCsvImport={handleCommitCsvImport}
          queueSearch={queueSearch}
          setQueueSearch={setQueueSearch}
          queueStatusFilter={queueStatusFilter}
          setQueueStatusFilter={setQueueStatusFilter}
          queueVisibleLimit={queueVisibleLimit}
          setQueueVisibleLimit={setQueueVisibleLimit}
          clearingQueue={clearingQueue}
          queueingLocKey={queueingLocKey}
          generating={generating}
          autoPipelineRunning={autoPipelineRunning}
          autoPipelineStatus={autoPipelineStatus}
          onResetStuck={handleResetStuckTopics}
          onPurgeOffTopic={handlePurgeOffTopic}
          onClearQueue={handleClearQueue}
          onSeedDefaults={handleSeedDefaults}
          onSeedPrefabNiches={handleSeedPrefabNicheClusters}
          onRunFullAutoForTopic={handleRunFullAutoForTopic}
          onGenerateTopic={(t) => handleGenerate(t)}
          onDeleteTopic={async (topicId) => {
            await fetch(`/api/admin/seo?id=${encodeURIComponent(topicId)}&type=topic`, { method: "DELETE" });
            loadData(true);
          }}
        />
      )}

      {activeTab === "gaps" && (
        <SeoLocationGapsTab
          locationGaps={locationGaps}
          locationGapSummary={locationGapSummary}
          locGapFilter={locGapFilter}
          setLocGapFilter={setLocGapFilter}
          locGapSearch={locGapSearch}
          setLocGapSearch={setLocGapSearch}
          queueingLocKey={queueingLocKey}
          onQueueTopLocationGaps={handleQueueTopLocationGaps}
          onQueueLocationBlogs={handleQueueLocationBlogs}
        />
      )}

      {activeTab === "editor" && (
        <SeoPostEditorTab
          posts={posts}
          postSearch={postSearch}
          setPostSearch={setPostSearch}
          postStatusFilter={postStatusFilter}
          setPostStatusFilter={setPostStatusFilter}
          postsVisibleLimit={postsVisibleLimit}
          setPostsVisibleLimit={setPostsVisibleLimit}
          loadingPostBody={loadingPostBody}
          promotingHitl={promotingHitl}
          onAutoPromoteHitl={handleAutoPromoteHitl}
          repairingExisting={repairingExisting}
          onRepairExisting={handleRepairExistingGuides}
          selectedPostId={selectedPostId}
          selectedPost={selectedPost}
          onSelectPost={selectPostForHitl}
          onDeletePost={handleDeletePost}
          liveQualityAudit={liveQualityAudit}
          auditingQuality={auditingQuality}
          humanizing={humanizing}
          generating={generating}
          pushing={pushing}
          autoPipelineRunning={autoPipelineRunning}
          onAuditQualityNow={handleAuditQualityNow}
          onAiHumanizeAll={handleAiHumanizeAll}
          onAutoFinishSelectedPost={handleAutoFinishSelectedPost}
          llmConfigPayload={autoLlmConfigPayload}
          onPostUpdated={(updatedPost) => {
            setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
            selectPostForHitl(updatedPost);
            if (updatedPost.qualityAudit) {
              setLiveQualityAudit({ postId: updatedPost.id, report: updatedPost.qualityAudit });
            }
          }}
          onQueueUpdated={() => loadData(true)}
          onNotify={onNotify}
          editTitle={editTitle}
          setEditTitle={setEditTitle}
          editMetaTitle={editMetaTitle}
          setEditMetaTitle={setEditMetaTitle}
          editMetaDesc={editMetaDesc}
          setEditMetaDesc={setEditMetaDesc}
          editClusterRole={editClusterRole}
          setEditClusterRole={setEditClusterRole}
          editParentPillar={editParentPillar}
          setEditParentPillar={setEditParentPillar}
          editTldr={editTldr}
          setEditTldr={setEditTldr}
          editYmyl={editYmyl}
          setEditYmyl={setEditYmyl}
          editSponsorship={editSponsorship}
          setEditSponsorship={setEditSponsorship}
          editImages={editImages}
          setEditImages={setEditImages}
          pendingImageUrl={pendingImageUrl}
          setPendingImageUrl={setPendingImageUrl}
          pendingImageCaption={pendingImageCaption}
          setPendingImageCaption={setPendingImageCaption}
          editSections={editSections}
          setEditSections={setEditSections}
          activeSectionId={activeSectionId}
          setActiveSectionId={setActiveSectionId}
          onAppendDeepSection={handleAppendDeepSection}
          onRegenSection={handleRegenSection}
          editAuthor={editAuthor}
          setEditAuthor={setEditAuthor}
          editReviewer={editReviewer}
          setEditReviewer={setEditReviewer}
          editReviewerCreds={editReviewerCreds}
          setEditReviewerCreds={setEditReviewerCreds}
          webhookUrl={webhookUrl}
          setWebhookUrl={setWebhookUrl}
          gitPushEnabled={gitPushEnabled}
          setGitPushEnabled={setGitPushEnabled}
          pingIndexersOnPush={pingIndexersOnPush}
          setPingIndexersOnPush={setPingIndexersOnPush}
          onSaveHitl={handleSaveHitl}
          onPushToLive={handlePushToLive}
        />
      )}
    </div>
  );
};
