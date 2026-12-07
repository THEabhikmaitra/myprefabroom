"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Play,
  UploadCloud,
  ExternalLink,
  Trash2,
  RefreshCw,
  FileText,
  ShieldCheck,
  Bot,
  Send,
  Search,
  Zap,
  Square,
  Image as ImageIcon,
  FileSpreadsheet,
  Upload,
  MapPin,
} from "lucide-react";
import { AdminAssetUploader } from "./AdminAssetUploader";
import { GscSinglePostOptimizerCard } from "./GscSinglePostOptimizerCard";
import { LlmProviderType, SeoClusterRole, SeoGeoTarget, SeoGuideImage, SeoIntentType } from "@/lib/seoEngine/types";

export const AdminSeoEnginePanel: React.FC<{
  onNotify: (msg: string) => void;
}> = ({ onNotify }) => {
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

  // Bulk CSV Importer & Filter Controls (for 1,100+ keyword scale)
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
  const [showAllAuditChecks, setShowAllAuditChecks] = useState(false);
  const [promotingHitl, setPromotingHitl] = useState(false);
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

  // LLM + Generation Config (Local PC controls)
  const [provider, setProvider] = useState<LlmProviderType>("auto");
  const [modelName, setModelName] = useState("");
  const [runtimeApiKey, setRuntimeApiKey] = useState("");
  const [minWords, setMinWords] = useState(8500);

  // Add Keyword Form
  const [newKeyword, setNewKeyword] = useState("");
  const [newGeo, setNewGeo] = useState<SeoGeoTarget>("GLOBAL");
  const [newIntent, setNewIntent] = useState<SeoIntentType>("COST");
  const [newClusterRole, setNewClusterRole] = useState<SeoClusterRole>("PILLAR");
  const [newParentPillar, setNewParentPillar] = useState("");
  const [newPublishTier, setNewPublishTier] = useState(1);
  const [newPreset, setNewPreset] = useState("terrace-room");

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

  const selectPostForHitl = useCallback(
    async (post: any) => {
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
      setEditAuthor(post.authorName || "Arjun Mehta");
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
            setEditAuthor(full.authorName || "Arjun Mehta");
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
          // Graceful fallback keeping summary
        } finally {
          setLoadingPostBody(false);
        }
      }
    },
    []
  );

  const loadData = useCallback(async (silent = false) => {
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
  }, [onNotify, selectPostForHitl]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Live background job polling + automatic server-down hold detection & tab-return sync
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
          const updateMap = new Map<string, any>(
            nextJob.recentUpdates.map((u: any) => [u.topicId, u])
          );
          setQueue((prev) =>
            prev.map((q) => {
              const upd = updateMap.get(q.id);
              if (!upd) return q;
              return {
                ...q,
                status: upd.status,
                postId: upd.postId || q.postId,
                errorMsg: upd.errorMsg || null,
              };
            })
          );
          const newSummaries = nextJob.recentUpdates
            .map((u: any) => u.postSummary)
            .filter(Boolean);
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

  // In Turbo Auto mode without a cloud key, avoid multi-minute CPU Ollama timeouts while preserving 100/100 Grade A quality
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
    try {
      const res = await fetch("/api/admin/seo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: topic ? "GENERATE" : "RUN_NEXT_QUEUED",
          topicId: topic?.id,
          minWords: Math.max(5000, minWords),
          llmConfig: llmConfigPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      onNotify(
        `Generated ${data.wordCount.toLocaleString()} words (Score ${data.scoreTotal}/100 via ${data.engineUsed}) — Ready for HITL Review!`
      );
      await loadData();
      // Select freshly generated post
      const freshRes = await fetch("/api/admin/seo", { cache: "no-store" });
      const freshData = await freshRes.json();
      const found = (freshData.posts || []).find((p: any) => p.id === data.postId);
      if (found) selectPostForHitl(found);
    } catch (err: any) {
      onNotify(`Generation Error: ${err.message}`);
    } finally {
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
      onNotify(
        `HITL Updated (${data.post.wordCount.toLocaleString()} words • Score ${data.post.score.total}/100)`
      );
      await loadData();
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
          llmConfig: llmConfigPayload,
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
          llmConfig: llmConfigPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI Humanize failed");
      setPosts((prev) => prev.map((p) => (p.id === selectedPostId ? data.post : p)));
      selectPostForHitl(data.post);
      setLiveQualityAudit({ postId: selectedPostId, report: data.post.qualityAudit });
      onNotify(
        `AI Editorial Pass (${data.engineUsed}): Grade ${data.post.qualityAudit.grade} (${data.post.qualityAudit.pct}%)`
      );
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
      // Save latest HITL edits & reviewer signature first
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
          llmConfig: llmConfigPayload,
          webhookUrl: webhookUrl.trim() || undefined,
          gitPush: gitPushEnabled,
          pingIndexers: pingIndexersOnPush,
          pingGoogle: pingIndexersOnPush,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auto HITL promotion failed");
      onNotify(
        `Auto-HITL: ${data.promoted?.length || 0} promoted live, ${data.blocked?.length || 0} blocked.`
      );
      await loadData();
    } catch (err: any) {
      onNotify(`Auto-HITL Error: ${err.message}`);
    } finally {
      setPromotingHitl(false);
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

    const prefix =
      opts?.queuePos && opts?.queueTotal ? `[${opts.queuePos}/${opts.queueTotal}] ` : "";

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

    // Step 2: Re-Check Quality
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

    // Step 3: AI Humanize & Strip Tells (also tops up E-E-A-T, FAQs >=100, words >=8,500)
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

    // Step 4: Ensure Reviewer Sign-off + Approve & Push to Live
    updateStep(4, "Approve & Push to Live");
    setPushing(true);
    try {
      if (!humanizedPost?.reviewerName?.trim()) {
        throwIfAutoStopped();
        await fetch("/api/admin/seo", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: postId,
            reviewerName: editReviewer.trim() || "Dr. Priya Nair",
            reviewerCreds:
              editReviewerCreds.trim() || "Licensed Structural & Modular Reviewer (PE)",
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

  const executeAutoPipelineOne = async (
    topic: any,
    options?: { pingGoogle?: boolean }
  ) => {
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
          minWords: Math.max(8500, minWords),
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

  const runSingleTopicPipeline = async (
    topic: any,
    queuePos?: number,
    queueTotal?: number
  ) => {
    throwIfAutoStopped();
    setAutoPipelineStatus({
      activeTopicId: topic.id,
      queuePos,
      queueTotal,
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
        setPosts((prev) => [
          resData.postSummary,
          ...prev.filter((p) => p.id !== resData.postSummary.id),
        ]);
        selectPostForHitl(resData.postSummary);
      }
      onNotify(
        `Live /guides/${resData.slug} (${resData.wordCount.toLocaleString()}w • Grade ${resData.grade} ${resData.scoreTotal}/100)`
      );
    } finally {
      setGenerating(false);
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
    try {
      await runSingleTopicPipeline(topic);
      await loadData(true);
    } catch (err: any) {
      onNotify(
        err?.name === "AbortError" || autoStopRequestedRef.current
          ? "Auto pipeline stopped."
          : `Auto Pipeline Error (${topic.keyword}): ${err.message}`
      );
      await loadData(true);
    } finally {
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
          minWords: Math.max(8500, minWords),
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
        `Background Batch started (${data.job?.totalTargets || 0} topics • ${data.job?.workerCount || 1}x workers). Runs safely even if you switch tabs or reload.`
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
      onNotify("Pausing batch safely — active guide will finish and hold remaining queue.");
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
      onNotify(`Resumed held batch (${data.job?.totalTargets - data.job?.doneCount || 0} remaining).`);
    } catch (err: any) {
      onNotify(`Resume failed: ${err.message}`);
    }
  };

  const handleCancelBatch = async (clearRemainingQueue = false) => {
    if (
      clearRemainingQueue &&
      !confirm("Cancel batch AND remove all remaining QUEUED topics from queue?")
    ) {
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
          : "Batch cancelled cleanly — completed guides kept live, unstarted topics held in QUEUED."
      );
    } catch (err: any) {
      onNotify(`Cancel error: ${err.message}`);
    }
  };

  const handleStopAutoPipeline = async () => {
    await handlePauseBatch();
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
      // Ignore clear error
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
        `CSV Imported: ${data.insertedCount} new + ${data.updatedCount} queued (${data.consolidatedCount} synonyms merged, ${data.rejectedCount} off-topic filtered).`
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
  const activeSection = editSections.find((s) => s.id === activeSectionId) || editSections[0] || null;

  return (
    <div className="space-y-6 text-xs">
      {/* 1. Local LLM & Pipeline Controls */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Bot className="w-5 h-5 text-emerald-800" />
              <span>Local 5,000+ Word SEO / AEO / GEO / E-E-A-T / YMYL Engine (HITL)</span>
            </h2>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Runs locally on $0 Ollama or free BYOK providers. Minimum 5,000 words enforced with zero upper word cap. Push approved static bundles live anytime.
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
              onClick={() => setShowCsvImporter((v) => !v)}
              className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition ${
                showCsvImporter
                  ? "bg-cyan-500 text-slate-950 border-cyan-400"
                  : "bg-slate-100 hover:bg-slate-200 border-slate-300 text-cyan-800"
              }`}
              title="Import 1,100+ SEMrush/Ahrefs CSV or keyword list with anti-cannibalization clustering"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{showCsvImporter ? "Hide CSV Importer" : "Bulk CSV (1,100+)"}</span>
            </button>
            {!hasCloudProvider && (
              <label
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-[11px] text-emerald-800 cursor-pointer select-none"
                title="Runs Full Editorial Humanizer + Grade A Quality Gate across 3x workers (skips slow CPU Ollama only — never bypasses humanizer or quality gates)"
              >
                <input
                  type="checkbox"
                  checked={turboCpuAuto}
                  onChange={(e) => setTurboCpuAuto(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Fast 3x + Full Humanizer</span>
              </label>
            )}
            <span
              className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold"
              title="Every live guide MUST pass Grade A (>=92%), Score >=95/100, >=8,500 words, >=100 FAQs, 0 underscores & 0 AI tells"
            >
              Gate A + Humanizer Enforced
            </span>
            <label
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 border border-slate-300 text-[11px] text-slate-700 cursor-pointer select-none"
              title="Keep unchecked for large 1,100+ batches so IndexNow pings all URLs without hitting Google's 200/day API cap"
            >
              <input
                type="checkbox"
                checked={pingGoogleBatch}
                onChange={(e) => setPingGoogleBatch(e.target.checked)}
                className="accent-cyan-500"
              />
              <span>Google API (200/d)</span>
            </label>
            <button
              type="button"
              onClick={() => handleGenerate()}
              disabled={generating || loading || autoPipelineRunning}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-emerald-800 font-bold flex items-center space-x-1.5 disabled:opacity-50"
            >
              {generating && !autoPipelineRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{generating && !autoPipelineRunning ? "Writing 8.5k+..." : "Generate Next Queued"}</span>
            </button>
            {isBatchJobActive ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={serverJob?.status === "PAUSING" || serverJob?.status === "CANCELLING"}
                  onClick={handlePauseBatch}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center space-x-1.5 shadow disabled:opacity-50"
                  title="Pause after active guide finishes and hold progress"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>{serverJob?.status === "PAUSING" ? "Pausing..." : "Pause"}</span>
                </button>
                <button
                  type="button"
                  disabled={serverJob?.status === "CANCELLING"}
                  onClick={() => handleCancelBatch(false)}
                  className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold flex items-center space-x-1.5 shadow disabled:opacity-50"
                  title="Cancel batch job (completed stays live; remaining resets cleanly to QUEUED)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{serverJob?.status === "CANCELLING" ? "Cancelling..." : "Cancel"}</span>
                </button>
              </div>
            ) : localSingleRunning ? (
              <button
                type="button"
                onClick={handleStopAutoPipeline}
                className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-slate-950 font-extrabold flex items-center space-x-1.5 shadow-lg"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop</span>
              </button>
            ) : serverJob?.status === "PAUSED" && queue.some((t) => t.status === "QUEUED") ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResumeBatch}
                  disabled={generating || loading}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold flex items-center space-x-1.5 shadow-lg disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume Held ({queue.filter((t) => t.status === "QUEUED").length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCancelBatch(false)}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold flex items-center space-x-1 shadow"
                >
                  <span>Cancel</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRunAllQueuedFullAuto}
                disabled={
                  generating ||
                  loading ||
                  !queue.some((t) => t.status === "QUEUED" || t.status === "GENERATING")
                }
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold flex items-center space-x-1.5 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50 shadow-lg"
                title="Runs all QUEUED topics end-to-end: Tailor -> Quality Check -> AI Humanize & Strip Tells -> Approve & Push Live"
              >
                <Zap className="w-4 h-4" />
                <span>
                  Auto-Run All ({queue.filter((t) => t.status === "QUEUED").length})
                </span>
              </button>
            )}
          </div>
        </div>

        {autoPipelineStatus && !isBatchJobActive && (() => {
          const total = Math.max(1, autoPipelineStatus.queueTotal || 1);
          const done = autoPipelineStatus.doneCount || 0;
          const pct = Math.min(100, Math.round((done / total) * 100));
          return (
            <div className="p-3 rounded-2xl bg-cyan-50 border border-cyan-300 space-y-2 text-[11px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-cyan-800 font-semibold min-w-0">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-800 shrink-0" />
                  <span className="truncate">
                    [{done}/{total} • {pct}%] &ldquo;{autoPipelineStatus.keyword}&rdquo;
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-900 font-mono font-bold">
                  {autoPipelineStatus.stepLabel}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })()}

        {/* Persistent Server-Side Live Progress Console, Checklist & Humanizer HUD */}
        {serverJob && (serverJob.status !== "IDLE" || (serverJob.logs && serverJob.logs.length > 0)) && (() => {
          const total = Math.max(1, serverJob.totalTargets || 1);
          const processed = (serverJob.doneCount || 0) + (serverJob.failedCount || 0);
          const pct = serverJob.pctComplete ?? Math.min(100, Math.round((processed / total) * 100));
          const remaining = Math.max(0, total - processed);
          const etaLabel =
            serverJob.etaSec > 0
              ? serverJob.etaSec >= 60
                ? `${Math.floor(serverJob.etaSec / 60)}m ${serverJob.etaSec % 60}s`
                : `${serverJob.etaSec}s`
              : serverJob.status === "RUNNING"
              ? "calc..."
              : "0s";
          const topStep = serverJob.activeWorkers?.[0]?.currentStep || (serverJob.status === "COMPLETED" ? 4 : 0);
          const stepsDef = [
            { num: 1, title: "Tailor Blueprint (8.5k+w)" },
            { num: 2, title: "AI Humanize & Strip Tells" },
            { num: 3, title: "Quality & Gate A Audit" },
            { num: 4, title: "Push Live + Sync OCI" },
          ];
          const lc = serverJob.lastCompleted;

          return (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-300 space-y-3">
              {/* Top Console Telemetry Header */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono inline-flex items-center gap-1.5 ${
                      serverDisconnected
                        ? "bg-red-600 text-white"
                        : serverJob.status === "RUNNING"
                        ? "bg-emerald-600 text-white"
                        : serverJob.status === "PAUSING" || serverJob.status === "PAUSED"
                        ? "bg-amber-500 text-slate-950"
                        : serverJob.status === "CANCELLING" || serverJob.status === "CANCELLED"
                        ? "bg-rose-600 text-white"
                        : serverJob.status === "COMPLETED"
                        ? "bg-cyan-600 text-white"
                        : "bg-slate-600 text-white"
                    }`}
                  >
                    {(serverJob.status === "RUNNING" ||
                      serverJob.status === "PAUSING" ||
                      serverJob.status === "CANCELLING" ||
                      serverDisconnected) && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>
                      {serverDisconnected
                        ? "SERVER DOWN (RECONNECTING)"
                        : `${serverJob.status} (${serverJob.workerCount || 1}x BG)`}
                    </span>
                  </span>
                  <span className="font-mono font-black text-slate-900 text-sm">
                    {pct}% ({serverJob.doneCount || 0}/{total} Live
                    {serverJob.failedCount > 0 ? ` • ${serverJob.failedCount} Failed` : ""})
                  </span>
                  <span className="text-[11px] text-slate-600 font-mono">
                    Remaining: {remaining}
                    {serverJob.ratePerMin > 0 ? ` • ${serverJob.ratePerMin}/min • ETA ${etaLabel}` : ""}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Disk Checkpoint + Safe Tab/Reload
                  </span>
                  {isBatchJobActive && (
                    <>
                      <button
                        type="button"
                        onClick={handlePauseBatch}
                        className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold"
                      >
                        Pause
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelBatch(false)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-extrabold"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {serverJob.status === "PAUSED" && (
                    <>
                      <button
                        type="button"
                        onClick={handleResumeBatch}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold"
                      >
                        Resume Remaining
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelBatch(false)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-extrabold"
                      >
                        Cancel Job
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancelBatch(true)}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 text-[10px] font-bold"
                      >
                        Cancel &amp; Clear Queued
                      </button>
                    </>
                  )}
                  {!isBatchJobActive && (
                    <button
                      type="button"
                      onClick={handleClearBatchConsole}
                      className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-slate-700"
                    >
                      Clear Console
                    </button>
                  )}
                </div>
              </div>

              {serverDisconnected && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-[11px] font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>
                    Local server unreachable / restarting — queue checkpoint is held safely on disk (`logs/seo-batch-state.json`). Auto-reconnecting every 2s...
                  </span>
                </div>
              )}

              {!serverDisconnected && serverJob.pausedReason && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>{serverJob.pausedReason}</span>
                </div>
              )}

              {/* Overall Percentage Progress Bar */}
              <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              {/* 4-Step Pipeline Stage Checklist */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {stepsDef.map((st) => {
                  const isDoneStep = serverJob.status === "COMPLETED" || topStep > st.num;
                  const isActiveStep = serverJob.status === "RUNNING" && topStep === st.num;
                  return (
                    <div
                      key={st.num}
                      className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1.5 ${
                        isDoneStep
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                          : isActiveStep
                          ? "bg-cyan-50 border-cyan-400 text-cyan-900"
                          : "bg-white border-slate-200 text-slate-500"
                      }`}
                    >
                      {isActiveStep ? (
                        <Loader2 className="w-3 h-3 animate-spin text-cyan-700 shrink-0" />
                      ) : isDoneStep ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                      ) : (
                        <span className="w-3 h-3 rounded-full border border-slate-300 inline-block shrink-0" />
                      )}
                      <span className="truncate">{st.num}. {st.title}</span>
                    </div>
                  );
                })}
              </div>

              {/* Active Worker Cards */}
              {Array.isArray(serverJob.activeWorkers) && serverJob.activeWorkers.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  {serverJob.activeWorkers.map((w: any) => (
                    <div
                      key={w.workerId}
                      className="p-2.5 rounded-xl bg-white border border-cyan-200 space-y-1 text-[10px]"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono font-bold text-cyan-800">
                          Worker #{w.workerId} ({w.targetGeo})
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-900 font-bold">
                          Step {w.currentStep}/4
                        </span>
                      </div>
                      <div className="font-semibold text-slate-900 truncate">{w.keyword}</div>
                      <div className="text-slate-600 truncate">{w.stepDetails || w.stepLabel}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Verified Quality & Humanizer Audit Badges (Last Completed Guide) */}
              {lc && (
                <div className="p-2.5 rounded-xl bg-white border border-emerald-200 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold text-emerald-800 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Last Verified Guide: /guides/{lc.slug}</span>
                    </span>
                    <span className="font-mono font-bold text-slate-800">
                      {lc.wordCount?.toLocaleString()}w • Grade {lc.grade} {lc.pct}% • Score {lc.scoreTotal}/100 • {lc.faqsCount} FAQs
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                    {[
                      `✓ Contractions: ${lc.contractionsDetail}`,
                      `✓ Transitions: ${lc.transitionsDetail}`,
                      `✓ ${lc.underscoresDetail}`,
                      `✓ ${lc.aiTellsDetail}`,
                      `✓ Passive: ${lc.passiveDetail}`,
                      `✓ ${lc.reviewerDetail}`,
                    ].map((badge, bi) => (
                      <span
                        key={bi}
                        className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Real-Time Terminal Execution Console */}
              {Array.isArray(serverJob.logs) && serverJob.logs.length > 0 && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-48 overflow-y-auto font-mono text-[10px] space-y-1">
                  {serverJob.logs.map((ev: any) => (
                    <div key={ev.id} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-slate-500 shrink-0">[{ev.ts}]</span>
                      <span
                        className={`px-1.5 rounded font-bold shrink-0 ${
                          ev.level === "LIVE"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : ev.level === "PASS"
                            ? "bg-cyan-500/20 text-cyan-300"
                            : ev.level === "FAIL"
                            ? "bg-red-500/20 text-red-300"
                            : ev.level === "WARN"
                            ? "bg-amber-500/20 text-amber-300"
                            : "bg-slate-800 text-slate-300"
                        }`}
                      >
                        {ev.level}
                      </span>
                      <span
                        className={
                          ev.level === "FAIL"
                            ? "text-red-300"
                            : ev.level === "LIVE"
                            ? "text-emerald-200"
                            : "text-slate-300"
                        }
                      >
                        {ev.message}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
          <div>
            <label className="block text-[10px] text-slate-600 mb-1">LLM Engine (Local / Free $0)</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as LlmProviderType)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
            >
              <option value="auto">Auto (Free Key / Local Ollama / Grounded)</option>
              <option value="ollama">Local Ollama ($0 Offline)</option>
              <option value="nvidia_nim">NVIDIA NIM (Free Dev Credits)</option>
              <option value="gemini">Google Gemini Free AI Studio</option>
              <option value="openrouter">OpenRouter (:free models)</option>
              <option value="groq">Groq Free Tier</option>
              <option value="deterministic">Instant Grounded Synthesizer (Offline $0)</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] text-slate-600 mb-1">Model Override (Optional)</label>
            <input
              type="text"
              name="seo-llm-model-override"
              autoComplete="off"
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute("readonly")}
              placeholder="qwen2.5:3b | llama-3.3-70b-instruct"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono placeholder-slate-600"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-600 mb-1">Optional Session API Key (NIM / Gemini)</label>
            <input
              type="password"
              name="seo-session-api-key"
              autoComplete="new-password"
              data-lpignore="true"
              data-1p-ignore="true"
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute("readonly")}
              placeholder="Leave blank to use .env or local Ollama"
              value={runtimeApiKey}
              onChange={(e) => setRuntimeApiKey(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono placeholder-slate-600"
            />
          </div>
          <div>
            <label className="block text-[10px] text-slate-600 mb-1">Min Words Floor (&gt;=5,000, No Max)</label>
            <input
              type="number"
              min={5000}
              step={500}
              value={minWords}
              onChange={(e) => setMinWords(Math.max(5000, Number(e.target.value) || 5000))}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-emerald-800 font-mono font-bold"
            />
          </div>
        </div>
        {showCsvImporter && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-cyan-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-cyan-800 flex items-center gap-1.5">
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Bulk CSV / 1,100+ Keywords Importer (SEMrush / Ahrefs / List)</span>
                </h3>
                <p className="text-[11px] text-slate-600">
                  Parses Keyword, Intent, Volume, KD &amp; CPC columns, filters non-prefab spam (stairs, countertops, gaming), auto-tags US States/Global Geos &amp; structural styles, and optionally consolidates synonym duplicates into flagship guides.
                </p>
              </div>
              <label className="px-3 py-1.5 rounded-xl bg-cyan-50 hover:bg-cyan-500/25 border border-cyan-300 text-cyan-800 font-bold text-[11px] cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload .CSV / .TXT</span>
                <input
                  type="file"
                  accept=".csv,.txt,.tsv"
                  onChange={handleCsvFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setCsvPreview(null);
              }}
              placeholder={"Paste SEMrush CSV rows (Keyword,Intent,Volume,Keyword Difficulty,CPC (USD),SERP Features) or 1 keyword per line..."}
              className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-slate-800 font-mono text-[11px]"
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
                    className="accent-emerald-500"
                  />
                  <span>Anti-Cannibalization Synonym Merge (Recommended)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={csvRequeueDone}
                    onChange={(e) => setCsvRequeueDone(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Re-queue existing DONE guides</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!csvText.trim() || importingCsv}
                  onClick={() => handlePreviewCsv()}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold disabled:opacity-40"
                >
                  {importingCsv ? "Analyzing..." : "Analyze & Preview"}
                </button>
                <button
                  type="button"
                  disabled={!csvText.trim() || importingCsv}
                  onClick={handleCommitCsvImport}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold disabled:opacity-40"
                >
                  {importingCsv
                    ? "Importing..."
                    : csvPreview
                    ? `Import ${csvPreview.uniqueTopicsCount} Topics to Queue`
                    : "Parse & Import to Queue"}
                </button>
              </div>
            </div>

            {csvPreview && (
              <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2 text-[11px]">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono">
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[9px] text-slate-600">RAW ROWS</div>
                    <div className="text-slate-900 font-bold">{csvPreview.parsedRows}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[9px] text-slate-600">OFF-TOPIC SPAM</div>
                    <div className="text-amber-800 font-bold">{csvPreview.offTopicRejected?.length || 0}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[9px] text-slate-600">SYNONYMS MERGED</div>
                    <div className="text-cyan-800 font-bold">{csvPreview.consolidatedCount}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[9px] text-slate-600">UNIQUE FLAGSHIPS</div>
                    <div className="text-emerald-800 font-black">{csvPreview.uniqueTopicsCount}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <div className="text-[9px] text-slate-600">ALREADY IN QUEUE</div>
                    <div className="text-slate-700 font-bold">{csvPreview.existingInQueueCount || 0}</div>
                  </div>
                </div>
                {csvPreview.offTopicRejected?.length > 0 && (
                  <div className="text-[10px] text-amber-800/90">
                    Filtered Noise: {csvPreview.offTopicRejected.slice(0, 8).map((x: any) => x.keyword).join(", ")}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 1.5 Location Content Gaps (0 Vendors -> Needs Min 3 Local Blogs) */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-700" />
              <span>Location Content Gaps (Min 3 Local Blogs Where Vendors = 0)</span>
            </h3>
            <p className="text-[11px] text-slate-600">
              Locations without approved local makers stay 200 OK (noindex until &ge;3 city blogs go live) so empty pages never trigger GSC &ldquo;Crawled - currently not indexed&rdquo;.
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
              onClick={handleQueueTopLocationGaps}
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

        {(() => {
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
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <input
                  type="search"
                  placeholder="Filter cities/countries (e.g. Massape, Brazil, Austin, UK)..."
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

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                {filteredGaps.slice(0, 36).map((gap) => (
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
                          gap.indexReady
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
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
                        {gap.queuedBlogCount > 0 && (
                          <span className="text-cyan-700">({gap.queuedBlogCount} queued)</span>
                        )}
                      </div>

                      {gap.missingBlogsNeeded > 0 ? (
                        <button
                          type="button"
                          disabled={queueingLocKey !== null}
                          onClick={() => handleQueueLocationBlogs(gap)}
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
                  <div className="col-span-full text-center py-6 text-xs text-slate-500">
                    No locations match this filter yet.
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2. Topic Queue + Enqueue Custom Keyword */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          {(() => {
            const doneCount = queue.filter((q) => q.status === "DONE").length;
            const failedCount = queue.filter((q) => q.status === "FAILED").length;
            const stuckCount = queue.filter((q) => q.status === "GENERATING").length;
            const selectedCount = discoveredTopics.filter((t) => selectedGoogleSlugs[t.slug]).length;
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">Topic Queue ({queue.length})</h3>
                  <div className="flex flex-wrap items-center gap-1 text-[10px]">
                    {(stuckCount > 0 || failedCount > 0) && (
                      <button
                        type="button"
                        disabled={clearingQueue || autoPipelineRunning}
                        onClick={handleResetStuckTopics}
                        className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-500/25 text-cyan-800 font-semibold disabled:opacity-40"
                        title="Re-queue stuck GENERATING or FAILED items"
                      >
                        Reset Stuck ({stuckCount + failedCount})
                      </button>
                    )}
                    {queue.length > 0 && (
                      <button
                        type="button"
                        disabled={clearingQueue || autoPipelineRunning}
                        onClick={handlePurgeOffTopic}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold disabled:opacity-40"
                        title="Remove off-topic non-prefab Google search suggestions (pizza, toilets, docks, etc.)"
                      >
                        Clean Off-Topic
                      </button>
                    )}
                    {doneCount > 0 && (
                      <button
                        type="button"
                        disabled={clearingQueue}
                        onClick={() => handleClearQueue("DONE")}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-emerald-800 font-semibold disabled:opacity-40"
                        title="Remove completed DONE topics from queue"
                      >
                        Clear Done ({doneCount})
                      </button>
                    )}
                    {failedCount > 0 && (
                      <button
                        type="button"
                        disabled={clearingQueue}
                        onClick={() => handleClearQueue("FAILED")}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-amber-800 font-semibold disabled:opacity-40"
                        title="Remove FAILED topics from queue"
                      >
                        Clear Failed ({failedCount})
                      </button>
                    )}
                    {queue.length > 0 ? (
                      <button
                        type="button"
                        disabled={clearingQueue}
                        onClick={() => handleClearQueue("ALL")}
                        className="px-2 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 font-semibold disabled:opacity-40"
                        title="Clear all queued and completed topics"
                      >
                        Clear All
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={clearingQueue}
                        onClick={handleSeedDefaults}
                        className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-500/25 text-cyan-800 font-semibold disabled:opacity-40"
                      >
                        Restore Defaults
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={queueingLocKey !== null}
                      onClick={handleSeedPrefabNicheClusters}
                      className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold disabled:opacity-40"
                      title="Seed all 12 prefab niche clusters + Top-12 metro 3-blog gaps"
                    >
                      + Seed Prefab Niches &amp; Metros
                    </button>
                  </div>
                </div>

                {/* Google Search Topic Discovery */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-emerald-500/25 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5">
                      <Search className="w-3.5 h-3.5" />
                      <span>Google Search Topic Finder</span>
                    </span>
                    <span className="text-[9px] text-slate-600">Live Autocomplete</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Seed (optional, e.g. rooftop portacabin)"
                      value={googleSeed}
                      onChange={(e) => setGoogleSeed(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-900 placeholder-slate-500"
                    />
                    <select
                      value={googleGeo}
                      onChange={(e) => setGoogleGeo(e.target.value as SeoGeoTarget)}
                      className="px-2 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-900"
                    >
                      {["GLOBAL", "IN", "US", "UK", "AU"].map((g) => (
                        <option key={g}>{g}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={discoveringGoogle}
                      onClick={() => handleDiscoverGoogle()}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                    >
                      {discoveringGoogle ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
                      <span>Find</span>
                    </button>
                  </div>

                  {discoveredTopics.length > 0 && (
                    <div className="space-y-1.5 pt-1 border-t border-slate-200">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="text-slate-600">
                          {discoveredTopics.length} new Google queries
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={selectedCount === 0 || queueingBatch}
                            onClick={() =>
                              handleEnqueueDiscovered(
                                discoveredTopics.filter((t) => selectedGoogleSlugs[t.slug])
                              )
                            }
                            className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 font-bold disabled:opacity-40"
                          >
                            {queueingBatch ? "Queueing..." : `Queue Selected (${selectedCount})`}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDiscoveredTopics([])}
                            className="text-slate-600 hover:text-slate-700"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                      <div className="max-h-44 overflow-y-auto space-y-1">
                        {discoveredTopics.map((item) => (
                          <div
                            key={item.slug}
                            className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-white border border-slate-200 text-[10px]"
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
                                className="mt-0.5 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-slate-900 font-medium leading-tight truncate">
                                  {item.keyword}
                                </div>
                                <div className="text-[9px] text-slate-600">
                                  {item.intent} • {item.clusterRole} • T{item.publishTier} • P{item.priority}
                                </div>
                              </div>
                            </label>
                            <button
                              type="button"
                              disabled={queueingBatch}
                              onClick={() => handleEnqueueDiscovered([item])}
                              className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-500/30 text-emerald-800 font-bold shrink-0"
                            >
                              + Queue
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            );
          })()}
          <form onSubmit={handleAddTopic} className="space-y-2 pb-3 border-b border-slate-200">
            <input
              type="text"
              required
              placeholder="Target SEO keyword (e.g. prefab guest house adu cost)"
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
                {["GLOBAL", "US", "UK", "AU", "IN"].map((g) => (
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
                className="px-2 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold flex items-center justify-center space-x-1"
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

          {(() => {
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
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5 items-center text-[10px]">
                  <input
                    type="search"
                    placeholder="Filter queue keywords..."
                    value={queueSearch}
                    onChange={(e) => {
                      setQueueSearch(e.target.value);
                      setQueueVisibleLimit(80);
                    }}
                    className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-500"
                  />
                  {(["ALL", "QUEUED", "DONE", "FAILED"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setQueueStatusFilter(st);
                        setQueueVisibleLimit(80);
                      }}
                      className={`px-2 py-1 rounded-lg font-bold ${
                        queueStatusFilter === st
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                          : "bg-slate-50 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {visibleQueue.map((t) => (
                    <div key={t.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-slate-900 leading-snug">{t.keyword}</div>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                            t.status === "DONE"
                              ? "bg-emerald-50 text-emerald-800"
                              : t.status === "FAILED"
                              ? "bg-red-500/20 text-red-300"
                              : t.status === "GENERATING"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-600">
                        <span>T{t.publishTier || 1} • {t.clusterRole || "PILLAR"} • {t.targetGeo} • {t.intent}</span>
                        <div className="flex items-center space-x-1.5">
                          <button
                            type="button"
                            disabled={generating || autoPipelineRunning}
                            onClick={() => handleRunFullAutoForTopic(t)}
                            className="px-2 py-1 rounded bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-extrabold inline-flex items-center space-x-1 disabled:opacity-40"
                            title="Run Generate -> Quality Check -> AI Humanize -> Approve & Push Live"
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
                            onClick={() => handleGenerate(t)}
                            className="px-2 py-1 rounded bg-emerald-50 hover:bg-emerald-500/30 text-emerald-800 font-bold disabled:opacity-40"
                          >
                            {t.status === "DONE" ? "Regen 8.5k+" : "Generate 8.5k+"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/admin/seo?id=${t.id}&type=topic`, { method: "DELETE" });
                              loadData();
                            }}
                            className="p-1 rounded bg-red-500/15 text-red-300"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      {t.errorMsg && <div className="text-[10px] text-red-400">{t.errorMsg}</div>}
                    </div>
                  ))}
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
            );
          })()}
        </div>

        {/* 3. Articles List + HITL Split Review */}
        <div className="lg:col-span-2 space-y-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <FileText className="w-4 h-4 text-cyan-800" />
                <span>Generated Pillar Guides ({posts.length})</span>
                {loadingPostBody && (
                  <span className="text-[10px] text-cyan-800 font-normal inline-flex items-center gap-1">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Loading full guide...</span>
                  </span>
                )}
              </h3>
              <Link title="Open Public Guides Directory"
                href="/guides"
                target="_blank"
                className="text-[11px] text-emerald-800 hover:underline inline-flex items-center space-x-1"
              >
                <span>Open Public /guides</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>

            {posts.length === 0 ? (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-slate-600 text-center">
                No articles generated yet. Click &quot;Auto-Generate Next Queued&quot; above to build your first 8,500+ word E-E-A-T guide locally.
              </div>
            ) : (() => {
              const pNeedle = postSearch.trim().toLowerCase();
              const filteredPosts = posts.filter((p) => {
                if (postStatusFilter !== "ALL" && p.status !== postStatusFilter) return false;
                if (pNeedle && !`${p.title} ${p.keyword} ${p.targetGeo} ${p.slug}`.toLowerCase().includes(pNeedle)) {
                  return false;
                }
                return true;
              });
              const visiblePosts = filteredPosts.slice(0, postsVisibleLimit);
              return (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <input
                      type="search"
                      placeholder="Filter generated guides..."
                      value={postSearch}
                      onChange={(e) => {
                        setPostSearch(e.target.value);
                        setPostsVisibleLimit(40);
                      }}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-500"
                    />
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
                    {posts.some((p) => p.status === "HITL_REVIEW" || p.status === "APPROVED") && (
                      <button
                        type="button"
                        disabled={promotingHitl || pushing}
                        onClick={handleAutoPromoteHitl}
                        className="px-2.5 py-1 rounded-lg font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {promotingHitl ? "Promoting HITL..." : "Auto-Publish HITL → Live"}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {visiblePosts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectPostForHitl(p)}
                        className={`p-3 rounded-2xl border text-left transition ${
                          selectedPostId === p.id
                            ? "bg-cyan-50 border-cyan-500/50"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">{p.title}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                              p.status === "PUBLISHED"
                                ? "bg-emerald-50 text-emerald-800"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {p.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-600 mt-1 flex items-center justify-between font-mono">
                          <span>{p.wordCount.toLocaleString()}w • {p.targetGeo}</span>
                          <span>Score {p.score?.total || 0}/100</span>
                        </div>
                      </button>
                    ))}
                  </div>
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
              );
            })()}
          </div>

          {/* Active Post HITL Console */}
          {selectedPost && (
            <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
              {/* Compliance Scorecard */}
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[9px] text-slate-600">WORDS (&gt;=5k)</div>
                  <div className={`font-black font-mono ${selectedPost.score?.wordFloorOk ? "text-emerald-800" : "text-red-400"}`}>
                    {selectedPost.wordCount.toLocaleString()}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[9px] text-slate-600">TOTAL</div>
                  <div className="font-black font-mono text-cyan-800">{selectedPost.score?.total || 0}/100</div>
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
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 space-y-1">
                  {selectedPost.score.flags.map((f: string, idx: number) => (
                    <div key={idx} className="text-[11px] text-amber-800 flex items-center space-x-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Real-Time Content Quality & AI-Tell Audit */}
              {(() => {
                const audit =
                  liveQualityAudit?.postId === selectedPostId
                    ? liveQualityAudit.report
                    : selectedPost.qualityAudit;
                if (!audit) return null;
                return (
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center space-x-2">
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
                        <span className="text-[11px] font-bold text-slate-800">
                          Real-Time Quality &amp; AI-Tell Audit ({audit.totalScore}/{audit.maxScore})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleAuditQualityNow}
                          disabled={auditingQuality || humanizing || autoPipelineRunning}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold disabled:opacity-50"
                        >
                          {auditingQuality ? "Checking..." : "Re-Check Quality"}
                        </button>
                        <button
                          type="button"
                          onClick={handleAiHumanizeAll}
                          disabled={humanizing || auditingQuality || autoPipelineRunning}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-emerald-800 border border-emerald-300 text-[11px] font-bold disabled:opacity-50"
                        >
                          {humanizing ? "AI Polishing..." : "AI Humanize & Strip Tells"}
                        </button>
                        <button
                          type="button"
                          onClick={handleAutoFinishSelectedPost}
                          disabled={autoPipelineRunning || humanizing || auditingQuality || pushing}
                          className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 text-[11px] font-extrabold inline-flex items-center space-x-1 disabled:opacity-50"
                          title="Auto run: Re-Check Quality -> AI Humanize & Strip Tells -> Approve & Push Live"
                        >
                          <Zap className="w-3 h-3" />
                          <span>Auto Finish→Live</span>
                        </button>
                      </div>
                    </div>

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
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold text-amber-800 uppercase">Priority Fixes ({audit.topFixes.length})</div>
                        {audit.topFixes.slice(0, 4).map((fix: any, idx: number) => (
                          <div key={idx} className="text-[11px] text-slate-700 flex items-center justify-between gap-2">
                            <span className="truncate">• [{fix.category}] {fix.check}</span>
                            <span className="text-amber-800 font-mono text-[10px] shrink-0">{fix.detail}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAllAuditChecks((v) => !v)}
                        className="text-[10px] font-bold text-cyan-800 hover:underline"
                      >
                        {showAllAuditChecks ? "Hide full checklist" : `Show all ${audit.checks?.length || 0} quality checks`}
                      </button>
                      {showAllAuditChecks && (
                        <div className="mt-2 max-h-52 overflow-y-auto space-y-1 pr-1">
                          {(audit.checks || []).map((c: any, idx: number) => (
                            <div key={idx} className="text-[10px] flex items-center justify-between gap-2 py-0.5 border-b border-slate-900">
                              <span className={c.status === "PASS" ? "text-emerald-800" : c.status === "WARN" ? "text-amber-800" : "text-red-400"}>
                                {c.status} • [{c.category}] {c.check}
                              </span>
                              <span className="text-slate-600 font-mono truncate max-w-[45%]">{c.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              <GscSinglePostOptimizerCard
                postId={selectedPost.id}
                postSlug={selectedPost.slug}
                postKeyword={selectedPost.keyword}
                targetGeo={selectedPost.targetGeo || "GLOBAL"}
                llmConfig={llmConfigPayload}
                disabled={autoPipelineRunning || humanizing || pushing}
                onPostUpdated={(updatedPost) => {
                  setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
                  selectPostForHitl(updatedPost);
                  if (updatedPost.qualityAudit) {
                    setLiveQualityAudit({ postId: updatedPost.id, report: updatedPost.qualityAudit });
                  }
                }}
                onQueueUpdated={loadData}
                onNotify={onNotify}
              />

              {/* Metadata & TL;DR Editor */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Article H1 Title"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={editMetaTitle}
                    onChange={(e) => setEditMetaTitle(e.target.value)}
                    placeholder="SEO Meta Title"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                  <input
                    type="text"
                    value={editMetaDesc}
                    onChange={(e) => setEditMetaDesc(e.target.value)}
                    placeholder="SEO Meta Description"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-600 mb-1">AEO Featured-Snippet Direct Answer (40–75 words)</label>
                  <textarea
                    rows={2}
                    value={editTldr}
                    onChange={(e) => setEditTldr(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                  />
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="text-[11px] font-bold text-cyan-800 flex items-center space-x-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Original Guide Images &amp; Diagrams (ImageObject JSON-LD • {editImages.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                    <AdminAssetUploader label="Upload Diagram / Real Asset" bucket="photos" value={pendingImageUrl} onChange={setPendingImageUrl} />
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        placeholder="Image Alt & Caption (e.g. Rooftop I-Beam Load Spreader Diagram)"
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
                        className="w-full py-1.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 font-bold text-[11px] disabled:opacity-40"
                      >
                        + Attach Visual to Guide
                      </button>
                    </div>
                  </div>
                  {editImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {editImages.map((img, idx) => (
                        <div key={idx} className="flex items-center space-x-2 p-1.5 rounded-lg bg-white border border-slate-300 text-[10px]">
                          <img title={img.alt} loading="eager" src={img.url} alt={img.alt} className="w-10 h-8 rounded object-cover" />
                          <span className="max-w-[140px] truncate text-slate-700">{img.caption || img.alt}</span>
                          <button
                            type="button"
                            onClick={() => setEditImages((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-300 px-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[10px] text-slate-600 mb-1">Ranking &amp; Commercial Sponsorship Disclosure (E-E-A-T)</label>
                  <textarea
                    rows={2}
                    value={editSponsorship}
                    onChange={(e) => setEditSponsorship(e.target.value)}
                    className="w-full p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-[11px]"
                  />
                </div>
              </div>

              {/* Section-by-Section HITL Editor + Unlimited Append */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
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
                    onClick={handleAppendDeepSection}
                    className="w-full py-2 rounded-xl bg-cyan-50 hover:bg-cyan-500/25 border border-cyan-300 text-cyan-800 font-bold text-[11px] flex items-center justify-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Append Deep Section (+700w)</span>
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
                        onClick={() => handleRegenSection(activeSection.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-cyan-800 font-semibold flex items-center space-x-1 shrink-0"
                      >
                        <RefreshCw className={`w-3 h-3 ${generating ? "animate-spin" : ""}`} />
                        <span>AI Rewrite H2</span>
                      </button>
                    </div>
                    <textarea
                      rows={9}
                      value={activeSection.markdown}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEditSections((prev) =>
                          prev.map((s) => (s.id === activeSection.id ? { ...s, markdown: val } : s))
                        );
                      }}
                      className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px]"
                    />
                  </div>
                )}
              </div>

              {/* HITL Sign-off & Push to Live */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-emerald-300 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2 font-bold text-emerald-800">
                    <ShieldCheck className="w-4 h-4" />
                    <span>HITL Engineering Review Sign-Off &amp; Push to Live (myprefabroom.com)</span>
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
                    placeholder="Reviewer Full Name * (country desk)"
                    value={editReviewer}
                    onChange={(e) => setEditReviewer(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500"
                  />
                  <input
                    type="text"
                    placeholder="Reviewer Credentials (local code audit)"
                    value={editReviewerCreds}
                    onChange={(e) => setEditReviewerCreds(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 placeholder-slate-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Optional Remote Webhook URL (https://myprefabroom.com/api/guides/sync)"
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-mono text-[11px]"
                  />
                  <label className="flex items-center space-x-2 text-slate-700 px-2">
                    <input
                      type="checkbox"
                      checked={gitPushEnabled}
                      onChange={(e) => setGitPushEnabled(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Commit &amp; push to git</span>
                  </label>
                  <label className="flex items-center space-x-2 text-emerald-800 px-2">
                    <input
                      type="checkbox"
                      checked={pingIndexersOnPush}
                      onChange={(e) => setPingIndexersOnPush(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    <span>Ping IndexNow + Google Indexing</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSaveHitl(false)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold flex items-center space-x-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-800" />
                      <span>Save HITL Changes</span>
                    </button>
                    {selectedPost.status === "PUBLISHED" && (
                      <Link title={`View live guide: ${selectedPost.title}`}
                        href={`/guides/${selectedPost.slug}`}
                        target="_blank"
                        className="px-3 py-2 rounded-xl bg-slate-100 text-emerald-800 font-semibold inline-flex items-center space-x-1"
                      >
                        <span>View Live /guides/{selectedPost.slug}</span>
                        <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={pushing}
                    onClick={handlePushToLive}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-extrabold flex items-center space-x-2 hover:from-emerald-400 hover:to-cyan-400 disabled:opacity-50"
                  >
                    {pushing ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                    <span>Approve &amp; Push to Live</span>
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
