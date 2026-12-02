"use client";

import React, { useRef, useState } from "react";
import { Building2, Loader2, Upload, X } from "lucide-react";

interface BrandLogoInputProps {
  idPrefix: string;
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  hint?: string;
}

/** Accessible vendor brand logo uploader with preview, file validation feedback, and URL input. */
export const BrandLogoInput: React.FC<BrandLogoInputProps> = ({
  idPrefix,
  label,
  value,
  onChange,
  hint = "PNG, JPG, WEBP, or SVG up to 2 MB (optional)",
}) => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const urlInputId = `${idPrefix}-logo-url`;

  const handleFile = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/vendor/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Logo upload failed");
      if (data.url) onChange(String(data.url));
    } catch (err: any) {
      setError(err?.message || "Logo upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={urlInputId} className="block text-[11px] text-slate-600 mb-1">
        {label}
      </label>
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-xl border border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img
              title={label}
              loading="lazy"
              decoding="async"
              src={value}
              alt={`${label} preview`}
              className="w-full h-full object-contain"
            />
          ) : (
            <Building2 className="w-5 h-5 text-slate-400" aria-hidden="true" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              aria-label={`Select file for ${label}`}
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) handleFile(file);
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 min-h-[32px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-semibold text-slate-900 transition disabled:opacity-50"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span>{uploading ? "Uploading..." : value ? "Change Logo" : "Upload Logo"}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  onChange("");
                }}
                aria-label="Remove brand logo"
                title="Remove brand logo"
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-semibold text-red-700 transition"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <input
            id={urlInputId}
            type="url"
            placeholder="or paste https://... brand logo URL"
            value={value}
            onChange={(e) => {
              setError(null);
              onChange(e.target.value);
            }}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
          <p className="text-[10px] text-slate-600">{hint}</p>
          {error && <p className="text-[11px] font-medium text-red-700">{error}</p>}
        </div>
      </div>
    </div>
  );
};
