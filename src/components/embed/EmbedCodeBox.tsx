"use client";

import React, { useEffect, useId, useState } from "react";
import { Check, Code2, Copy, ExternalLink } from "lucide-react";
import { copyTextToClipboard, trackDesignTelemetry } from "@/lib/browserShare";

interface EmbedCodeBoxProps {
  /** Path starting with `/` (e.g. `/embed/design/slug` or `/embed/floorplan/code`). */
  embedPath: string;
  /** Accessible title injected into the generated `<iframe title="...">` attribute. */
  title: string;
  /** Optional public design slug for share telemetry tracking. */
  designSlug?: string;
}

const DEFAULT_ORIGIN = "https://myprefabroom.com";

export const EmbedCodeBox: React.FC<EmbedCodeBoxProps> = ({
  embedPath,
  title,
  designSlug,
}) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState(DEFAULT_ORIGIN);
  const panelId = useId();

  useEffect(() => {
    if (typeof window !== "undefined" && window.location?.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const normalizedPath = embedPath.startsWith("/") ? embedPath : `/${embedPath}`;
  const safeTitle = title.replace(/"/g, "&quot;");
  const iframeSnippet = `<iframe src="${origin}${normalizedPath}" title="${safeTitle} — 3D Prefab Configurator" width="100%" height="560" style="border:0;border-radius:16px;overflow:hidden" loading="lazy" allow="fullscreen; web-share"></iframe>`;

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(iframeSnippet);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
      if (designSlug) {
        void trackDesignTelemetry(designSlug, "increment_share");
      }
    }
  };

  return (
    <div className="space-y-2 pt-2 border-t border-slate-200">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-semibold text-xs inline-flex items-center justify-center gap-2 transition"
      >
        <Code2 className="w-4 h-4 text-emerald-700" />
        <span>{open ? "Hide 3D Embed Code" : "Embed 3D <iframe>"}</span>
      </button>

      {open && (
        <div
          id={panelId}
          className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2.5 text-left"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
              Interactive 3D Iframe Snippet
            </span>
            <a
              href={normalizedPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2"
            >
              <span>Preview Embed</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <pre className="w-full overflow-x-auto rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] leading-relaxed font-mono text-slate-800 select-all whitespace-pre-wrap break-all">
            {iframeSnippet}
          </pre>

          <button
            type="button"
            onClick={handleCopy}
            className="w-full min-h-[44px] py-2 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Iframe Code Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy &lt;iframe&gt;</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};
