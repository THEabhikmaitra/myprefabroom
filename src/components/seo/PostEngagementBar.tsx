"use client";

import React, { useState } from "react";

interface PostEngagementBarProps {
  title: string;
  url: string;
  readingMinutes?: number;
}

export const PostEngagementBar: React.FC<PostEngagementBarProps> = ({
  title,
  url,
  readingMinutes,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const openShare = (shareUrl: string) => {
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const encUrl = encodeURIComponent(url);
  const encTitle = encodeURIComponent(title);

  return (
    <div
      data-nosnippet=""
      className="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
    >
      <div className="flex flex-wrap items-center gap-3 text-slate-700 font-mono text-[11px]">
        <span>Share Guide</span>
        {readingMinutes ? <span>• ~{readingMinutes} min read</span> : null}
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
