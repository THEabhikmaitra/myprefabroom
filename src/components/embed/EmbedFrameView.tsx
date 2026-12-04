"use client";

import React from "react";
import dynamic from "next/dynamic";
import { Box, ExternalLink } from "lucide-react";

const DesignViewer3D = dynamic(
  () => import("@/app/design/[slug]/DesignViewer3D").then((m) => m.DesignViewer3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center bg-slate-50 text-xs font-semibold text-slate-600">
        Loading 3D Prefab Engine...
      </div>
    ),
  }
);

interface EmbedFrameViewProps {
  title: string;
  subtitle?: string;
  studioHref: string;
  detailHref: string;
  scene: {
    environment?: string;
    dayNight?: string;
    cabins?: any[];
    equipment?: any[];
  };
}

/** Full-viewport cross-origin embeddable 3D WebGL viewer for saved designs & floorplans. */
export const EmbedFrameView: React.FC<EmbedFrameViewProps> = ({
  title,
  subtitle,
  studioHref,
  detailHref,
  scene,
}) => {
  return (
    <div className="relative w-full h-[100dvh] bg-slate-50 text-slate-900 overflow-hidden select-none">
      <DesignViewer3D scene={scene} />

      {/* Top Overlay Header Bar */}
      <div className="absolute top-3 inset-x-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <a
          href={detailHref}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/95 backdrop-blur-sm border border-slate-200 shadow-sm hover:border-emerald-400 transition max-w-[65%]"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 truncate">{title}</div>
            {subtitle && <div className="text-[10px] text-slate-600 truncate">{subtitle}</div>}
          </div>
        </a>

        <a
          href={studioHref}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm transition shrink-0"
        >
          <Box className="w-3.5 h-3.5" />
          <span>Customize in 3D</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Bottom Watermark & Interaction Hint */}
      <div className="absolute bottom-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none text-[11px]">
        <span className="px-2.5 py-1 rounded-lg bg-white/90 border border-slate-200 text-slate-700 font-medium shadow-sm">
          Drag to orbit • Scroll to zoom
        </span>
        <a
          href={detailHref}
          target="_blank"
          rel="noopener noreferrer"
          className="pointer-events-auto px-2.5 py-1 rounded-lg bg-white/95 border border-slate-200 text-emerald-800 font-bold hover:underline shadow-sm"
        >
          Powered by MyPrefabRoom
        </a>
      </div>
    </div>
  );
};
