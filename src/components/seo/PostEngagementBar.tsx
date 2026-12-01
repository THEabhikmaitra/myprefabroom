"use client";

import React, { useState } from "react";

interface PostEngagementBarProps {
  title: string;
  url: string;
  viewsCount: number;
  ratingValue: number;
  reviewCount: number;
  initialShareCount: number;
}

export const PostEngagementBar: React.FC<PostEngagementBarProps> = ({
  title,
  url,
  viewsCount,
  ratingValue,
  reviewCount,
  initialShareCount,
}) => {
  const [copied, setCopied] = useState(false);
  const [shares, setShares] = useState(initialShareCount);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setShares((s) => s + 1);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const openShare = (shareUrl: string) => {
    setShares((s) => s + 1);
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const encUrl = encodeURIComponent(url);
  const encTitle = encodeURIComponent(title);

  return (
    <div className="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex flex-wrap items-center gap-4 text-slate-800 font-mono">
        <span>
          <strong className="text-slate-900">{viewsCount.toLocaleString()}</strong> views
        </span>
        <span>
          <span aria-hidden="true" className="text-amber-700">★ </span>
          <strong className="text-slate-900">{ratingValue.toFixed(1)}</strong> ({reviewCount}{" "}
          {reviewCount === 1 ? "verified review" : "verified reviews"})
        </span>
        <span>{shares.toLocaleString()} shares</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => openShare(`https://twitter.com/intent/tweet?text=${encTitle}&url=${encUrl}`)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition"
        >
          Share X
        </button>
        <button
          type="button"
          onClick={() => openShare(`https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition"
        >
          LinkedIn
        </button>
        <button
          type="button"
          onClick={() => openShare(`https://wa.me/?text=${encTitle}%20${encUrl}`)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold transition"
        >
          WhatsApp
        </button>
        <button
          type="button"
          onClick={handleCopy}
          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition"
        >
          {copied ? "✓ Copied!" : "Copy Link"}
        </button>
      </div>
    </div>
  );
};
