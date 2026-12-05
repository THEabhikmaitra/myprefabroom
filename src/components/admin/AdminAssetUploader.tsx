"use client";

import React, { useState, useRef } from "react";
import { Upload, X, Loader2, Image as ImageIcon } from "lucide-react";

interface AdminAssetUploaderProps {
  label: string;
  bucket: "icons" | "photos" | "textures" | "presets" | "badges";
  value: string;
  onChange: (url: string) => void;
}

export const AdminAssetUploader: React.FC<AdminAssetUploaderProps> = ({
  label,
  bucket,
  value,
  onChange,
}) => {
  const [uploading, setUploading] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(false);
  const [aiBadge, setAiBadge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = async (file: File) => {
    setUploading(true);
    setError(null);
    setAiBadge(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", bucket);
      if (aiGenerated) fd.append("aiGenerated", "true");

      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (data.aiGenerated) {
        setAiBadge("IPTC TrainedAlgorithmicMedia tagged");
      }
      onChange(data.url);
    } catch (err: any) {
      setError(err.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-medium text-slate-600">{label}</label>
      <div className="flex items-center space-x-2">
        <div className="w-11 h-11 rounded-xl border border-slate-300 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
          {value ? (
            <img title={label} loading="lazy" src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-4 h-4 text-slate-600" />
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center space-x-1.5">
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] font-semibold text-slate-900 transition disabled:opacity-50"
            >
              {uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3 text-cyan-800" />}
              <span>{uploading ? "Uploading..." : "Upload Image"}</span>
            </button>

            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300"
                title="Clear image"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <input
            type="text"
            placeholder="or paste /uploads/catalog/... URL"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-mono text-slate-700"
          />
          <label className="flex items-center space-x-1.5 text-[10px] text-slate-600 cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={aiGenerated}
              onChange={(e) => setAiGenerated(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>Tag AI-generated (IPTC TrainedAlgorithmicMedia)</span>
          </label>
          {aiBadge && <div className="text-[10px] font-mono text-emerald-700">✓ {aiBadge}</div>}
        </div>
      </div>
      {error && <div className="text-[10px] text-red-400">{error}</div>}
    </div>
  );
};
