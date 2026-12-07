"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  GitFork,
  MessageCircle,
  MessageSquareQuote,
  Share2,
} from "lucide-react";
import {
  copyTextToClipboard,
  trackDesignTelemetry,
  type DesignTelemetryResult,
} from "@/lib/browserShare";
import { EmbedCodeBox } from "@/components/embed/EmbedCodeBox";

interface DesignLiveCountersProps {
  slug: string;
  initialViews: number;
  initialShares: number;
  initialRemixes: number;
  initialQuotes?: number;
  compact?: boolean;
}

/** Live counters pill strip that synchronizes view, share, remix, and quoted counts via browser telemetry events. */
export const DesignLiveCounters: React.FC<DesignLiveCountersProps> = ({
  slug,
  initialViews,
  initialShares,
  initialRemixes,
  initialQuotes = 0,
  compact = false,
}) => {
  const [counts, setCounts] = useState({
    views: initialViews,
    shares: initialShares,
    remixes: initialRemixes,
    quotes: initialQuotes,
  });

  useEffect(() => {
    setCounts({
      views: initialViews,
      shares: initialShares,
      remixes: initialRemixes,
      quotes: initialQuotes,
    });
  }, [initialViews, initialShares, initialRemixes, initialQuotes]);

  useEffect(() => {
    const onTelemetry = (ev: Event) => {
      const detail = (ev as CustomEvent<DesignTelemetryResult>).detail;
      if (!detail || detail.slug !== slug) return;
      setCounts((prev) => ({
        views: detail.viewCount ?? prev.views,
        shares: detail.shareCount ?? prev.shares,
        remixes: detail.remixCount ?? prev.remixes,
        quotes: detail.quoteCount ?? prev.quotes,
      }));
    };
    window.addEventListener("myprefabroom:design-telemetry", onTelemetry);
    return () => window.removeEventListener("myprefabroom:design-telemetry", onTelemetry);
  }, [slug]);

  if (compact) {
    return (
      <div className="flex items-center gap-2.5 font-mono text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1" title="Views">
          <Eye className="w-3 h-3 text-cyan-800" />
          {counts.views}
        </span>
        <span className="inline-flex items-center gap-1" title="Remixes">
          <GitFork className="w-3 h-3 text-amber-800" />
          {counts.remixes}
        </span>
        <span className="inline-flex items-center gap-1" title="Shares">
          <Share2 className="w-3 h-3 text-emerald-800" />
          {counts.shares}
        </span>
        <span className="inline-flex items-center gap-1" title="Quotes Requested">
          <MessageSquareQuote className="w-3 h-3 text-violet-700" />
          {counts.quotes}
        </span>
      </div>
    );
  }

  return (
    <>
      <span>•</span>
      <div className="flex items-center space-x-1">
        <Eye className="w-3.5 h-3.5 text-cyan-800" />
        <span>{counts.views} views</span>
      </div>
      <span>•</span>
      <div className="flex items-center space-x-1">
        <Share2 className="w-3.5 h-3.5 text-emerald-800" />
        <span>{counts.shares} shares</span>
      </div>
      <span>•</span>
      <div className="flex items-center space-x-1">
        <GitFork className="w-3.5 h-3.5 text-amber-800" />
        <span>{counts.remixes} forks / remixes</span>
      </div>
      <span>•</span>
      <div className="flex items-center space-x-1">
        <MessageSquareQuote className="w-3.5 h-3.5 text-violet-700" />
        <span>{counts.quotes} quoted</span>
      </div>
    </>
  );
};

interface DesignShareActionsProps {
  slug: string;
  title: string;
  variant?: "detail" | "card";
}

/** Interactive Share / Copy / WhatsApp actions that increment and broadcast Design.shareCount. */
export const DesignShareActions: React.FC<DesignShareActionsProps> = ({
  slug,
  title,
  variant = "detail",
}) => {
  const [copied, setCopied] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const designPath = `/design/${encodeURIComponent(slug)}`;
  const buildAbsoluteUrl = () =>
    typeof window !== "undefined" ? `${window.location.origin}${designPath}` : designPath;

  const handleCopyLink = async () => {
    const shareUrl = buildAbsoluteUrl();
    const ok = await copyTextToClipboard(shareUrl);
    if (!ok) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    await trackDesignTelemetry(slug, "increment_share");
  };

  const handleNativeShare = async () => {
    const shareUrl = buildAbsoluteUrl();
    if (canNativeShare) {
      try {
        await navigator.share({
          title: `${title} - 3D Prefab Room`,
          text: `Explore "${title}" in interactive 3D with full BOM:`,
          url: shareUrl,
        });
        await trackDesignTelemetry(slug, "increment_share");
        return;
      } catch {
        // Fallback to copy when share sheet unsupported or cancelled
        return;
      }
    }
    await handleCopyLink();
  };

  const handleWhatsAppShare = () => {
    trackDesignTelemetry(slug, "increment_share");
    const shareUrl = buildAbsoluteUrl();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(
      `Check out "${title}" 3D prefab room specification: ${shareUrl}`
    )}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={handleNativeShare}
        title={`Share "${title}" link`}
        className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 font-semibold text-xs inline-flex items-center gap-1 transition"
      >
        {copied ? <Check className="w-3 h-3 text-emerald-800" /> : <Share2 className="w-3 h-3 text-emerald-800" />}
        <span>{copied ? "Copied" : "Share"}</span>
      </button>
    );
  }

  return (
    <div className="space-y-2 pt-2 border-t border-slate-200">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopyLink}
          className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-800" /> : <Copy className="w-3.5 h-3.5 text-emerald-800" />}
          <span>{copied ? "Link Copied" : "Copy Share Link"}</span>
        </button>
        <button
          type="button"
          onClick={handleWhatsAppShare}
          className="py-2.5 px-3 rounded-xl bg-[#25D366]/15 hover:bg-[#25D366]/25 border border-emerald-400 text-emerald-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
        >
          <MessageCircle className="w-3.5 h-3.5 text-emerald-800" />
          <span>WhatsApp</span>
        </button>
      </div>
      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="w-full py-2.5 px-4 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 transition"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share Design</span>
        </button>
      )}
      <EmbedCodeBox
        embedPath={`/embed/design/${encodeURIComponent(slug)}`}
        title={title}
        designSlug={slug}
      />
    </div>
  );
};
