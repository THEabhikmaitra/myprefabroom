"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Box, QrCode, Smartphone } from "lucide-react";
import { decodeSceneFromQr, type CompactArScene } from "@/lib/arSceneCodec";

const ModelViewerArStage = dynamic(
  () => import("@/components/ar/ModelViewerArStage").then((m) => m.ModelViewerArStage),
  { ssr: false }
);

export const StandaloneArPageClient: React.FC = () => {
  const [scene, setScene] = useState<CompactArScene | null>(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("MyPrefabRoom 3D AR Model");
  const [slug, setSlug] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash || "";
    const params = new URLSearchParams(window.location.search);
    const designParam = params.get("design") || params.get("slug");

    if (hash.includes("s=")) {
      const token = hash.split("s=")[1]?.split("&")[0] || "";
      const decoded = decodeSceneFromQr(token);
      if (decoded?.cabins?.length) {
        setScene(decoded);
        setLoading(false);
        return;
      }
    }

    if (designParam) {
      setSlug(designParam);
      fetch(`/api/designs?id=${encodeURIComponent(designParam)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const row = data?.design || data?.designs?.[0];
          const rawScene = row?.versions?.[0]?.sceneJson || data?.sceneJson;
          if (row?.title) setTitle(row.title);
          if (rawScene) {
            const parsed = typeof rawScene === "string" ? JSON.parse(rawScene) : rawScene;
            if (parsed?.cabins?.length) setScene(parsed);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
      return;
    }

    setLoading(false);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-100 border border-emerald-200 text-emerald-800">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900">{title}</h1>
              <p className="text-xs text-slate-600 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                <span>Tabletop &amp; Real-Site Augmented Reality Preview</span>
              </p>
            </div>
          </div>

          <Link
            href={slug ? `/?load=${encodeURIComponent(slug)}` : "/"}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800 shadow-sm transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Open in 3D Studio</span>
          </Link>
        </div>

        <div className="p-4 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-xl">
          {loading ? (
            <div className="h-[340px] flex items-center justify-center text-xs text-slate-500">
              Loading 3D prefab model...
            </div>
          ) : scene ? (
            <ModelViewerArStage scene={scene} title={title} />
          ) : (
            <div className="h-[300px] flex flex-col items-center justify-center text-center gap-3 text-xs text-slate-600">
              <Box className="w-8 h-8 text-slate-400" />
              <div className="font-semibold text-slate-800">No 3D AR design loaded in this link.</div>
              <Link
                href="/"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
              >
                Open 3D Configurator &amp; Generate QR
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
