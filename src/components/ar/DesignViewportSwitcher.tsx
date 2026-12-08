"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Box, QrCode, Smartphone, X } from "lucide-react";
import type { CompactArScene } from "@/lib/arSceneCodec";
import { DesignViewer3D } from "@/app/design/[slug]/DesignViewer3D";

const ModelViewerArStage = dynamic(
  () => import("@/components/ar/ModelViewerArStage").then((m) => m.ModelViewerArStage),
  { ssr: false }
);

interface DesignViewportSwitcherProps {
  slug: string;
  title: string;
  scene: CompactArScene;
  arPath?: string;
}

export const DesignViewportSwitcher: React.FC<DesignViewportSwitcherProps> = ({
  slug,
  title,
  scene,
  arPath,
}) => {
  const [mode, setMode] = useState<"studio" | "ar">("studio");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [showQrBox, setShowQrBox] = useState(false);

  const resolvedArPath = arPath ?? `/design/${encodeURIComponent(slug)}#ar`;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash.toLowerCase();
    if (params.get("ar") === "1" || hash === "#ar" || hash.startsWith("#ar=")) {
      setMode("ar");
    }
  }, []);

  useEffect(() => {
    if (!showQrBox || qrDataUrl || typeof window === "undefined") return;
    const target = `${window.location.origin}${resolvedArPath}`;
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(target, { width: 200, margin: 1 }))
      .then(setQrDataUrl)
      .catch(() => {});
  }, [showQrBox, qrDataUrl, resolvedArPath]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl bg-white p-1 border border-slate-200 shadow-sm text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("studio")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${
              mode === "studio" ? "bg-emerald-50 text-emerald-800" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Interactive 3D</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("ar")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition ${
              mode === "ar" ? "bg-cyan-50 text-cyan-800" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Tabletop AR &amp; .GLB</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowQrBox((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800 shadow-sm transition"
        >
          <QrCode className="w-3.5 h-3.5 text-emerald-700" />
          <span>Phone AR QR Code</span>
        </button>
      </div>

      {showQrBox && (
        <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-md flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-4">
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR code to open ${title} in phone AR`}
                className="w-24 h-24 rounded-xl border border-slate-200 p-1 bg-white shrink-0"
              />
            )}
            <div className="space-y-1">
              <div className="font-bold text-slate-900">Scan to Place on Tabletop / Rooftop</div>
              <p className="text-[11px] text-slate-600">
                Opens mobile AR viewer directly ({resolvedArPath}) with `.GLB` &amp; iOS `.USDZ`.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowQrBox(false)}
            aria-label="Hide QR box"
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {mode === "studio" ? (
        <div className="relative w-full h-[480px] bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-2xl">
          <DesignViewer3D scene={scene} />
          <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-xl bg-white backdrop-blur-md border border-slate-300 text-xs text-slate-900 flex items-center space-x-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live Interactive WebGL Preview</span>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-3xl bg-white border border-slate-200 shadow-2xl">
          <ModelViewerArStage useLiveBridgeGroup={false} scene={scene} title={title} />
        </div>
      )}
    </div>
  );
};
