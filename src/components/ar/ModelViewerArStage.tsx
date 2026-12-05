"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { ModularCabin } from "@/components/canvas/ModularCabin";
import { EquipmentAssembly } from "@/components/canvas/EquipmentAssembly";
import { useStudioStore } from "@/store/useStudioStore";
import {
  computeTabletopScaleFactor,
  exportObjectToGlbBlob,
  exportObjectToUsdzBlob,
  getRegisteredExportGroup,
  measureExportDimensionsMeters,
  triggerBlobDownload,
} from "@/lib/exportScene3D";
import type { CompactArScene } from "@/lib/arSceneCodec";
import { Box, Download, Loader2, Maximize2, Minimize2, Smartphone } from "lucide-react";

interface ModelViewerArStageProps {
  /** Reuse live scene group when opened inside studio, or pass standalone scene for /ar & /design/[slug]. */
  useLiveBridgeGroup?: boolean;
  scene?: CompactArScene | null;
  title?: string;
}

const OffscreenExportBuilder: React.FC<{
  scene: CompactArScene;
  onBuilt: (group: THREE.Group) => void;
}> = ({ scene, onBuilt }) => {
  const groupRef = useRef<THREE.Group>(null);
  const catalogLoaded = useStudioStore((s) => s.catalogLoaded);
  const loadCatalog = useStudioStore((s) => s.loadCatalog);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!catalogLoaded) {
      loadCatalog();
    }
  }, [catalogLoaded, loadCatalog]);

  useEffect(() => {
    if (!catalogLoaded || firedRef.current) return;
    let rafInner = 0;
    const rafOuter = requestAnimationFrame(() => {
      rafInner = requestAnimationFrame(() => {
        if (groupRef.current && !firedRef.current) {
          firedRef.current = true;
          onBuilt(groupRef.current);
        }
      });
    });
    return () => {
      cancelAnimationFrame(rafOuter);
      cancelAnimationFrame(rafInner);
    };
  }, [catalogLoaded, onBuilt]);

  const dayNight = scene.dayNight === "night" ? "night" : "day";

  return (
    <group ref={groupRef}>
      {(scene.cabins || []).map((cabin) => (
        <ModularCabin
          key={cabin.id}
          cabin={cabin}
          allCabins={scene.cabins || []}
          cameraMode="orbit"
          dayNight={dayNight}
        />
      ))}
      {(scene.equipment || []).map((eq) => (
        <EquipmentAssembly key={eq.id} equipment={eq} cameraMode="orbit" dayNight={dayNight} />
      ))}
    </group>
  );
};

export const ModelViewerArStage: React.FC<ModelViewerArStageProps> = ({
  useLiveBridgeGroup = false,
  scene = null,
  title = "MyPrefabRoom 3D Model",
}) => {
  const [viewerReady, setViewerReady] = useState(false);
  const [scaleMode, setScaleMode] = useState<"tabletop" | "full">("tabletop");
  const [glbUrl, setGlbUrl] = useState<string | null>(null);
  const [usdzUrl, setUsdzUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"building" | "ready" | "error">("building");
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [needsOffscreenBuild, setNeedsOffscreenBuild] = useState(false);
  const [exportedBlobs, setExportedBlobs] = useState<{
    glb: Blob | null;
    usdz: Blob | null;
    dimsLabel: string | null;
  }>({ glb: null, usdz: null, dimsLabel: null });
  const latestUrlsRef = useRef<{ glb: string | null; usdz: string | null }>({
    glb: null,
    usdz: null,
  });
  const modelViewerRef = useRef<(HTMLElement & { activateAR?: () => void }) | null>(null);

  useEffect(() => {
    let active = true;
    import("@google/model-viewer")
      .then(() => {
        if (active) setViewerReady(true);
      })
      .catch(() => {
        if (active) setViewerReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const generateFromObject = useCallback(
    async (sourceGroup: THREE.Object3D) => {
      setStatus("building");
      setErrMsg(null);
      try {
        const scaleFactor =
          scaleMode === "tabletop" ? computeTabletopScaleFactor(sourceGroup, 0.28) : 1.0;
        const dims = measureExportDimensionsMeters(sourceGroup, scaleFactor);
        const dimsLabel =
          scaleMode === "tabletop"
            ? `${Math.round(dims.width * 100)}×${Math.round(dims.depth * 100)}×${Math.round(dims.height * 100)} cm desk fit`
            : `${dims.width.toFixed(1)}×${dims.depth.toFixed(1)}×${dims.height.toFixed(1)} m full size`;

        const [glbBlob, usdzBlob] = await Promise.all([
          exportObjectToGlbBlob(sourceGroup, scaleFactor),
          exportObjectToUsdzBlob(sourceGroup, scaleFactor).catch(() => null),
        ]);

        const nextGlb = URL.createObjectURL(glbBlob);
        const nextUsdz = usdzBlob ? URL.createObjectURL(usdzBlob) : null;

        latestUrlsRef.current = { glb: nextGlb, usdz: nextUsdz };
        setGlbUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextGlb;
        });
        setUsdzUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUsdz;
        });

        setExportedBlobs({ glb: glbBlob, usdz: usdzBlob, dimsLabel });
        setNeedsOffscreenBuild(false);
        setStatus("ready");
      } catch (e: any) {
        setErrMsg(e?.message || "Could not prepare 3D AR package");
        setStatus("error");
      }
    },
    [scaleMode]
  );

  useEffect(() => {
    const liveGroup = useLiveBridgeGroup ? getRegisteredExportGroup() : null;
    if (liveGroup && liveGroup.children.length > 0) {
      generateFromObject(liveGroup);
    } else if (scene && scene.cabins?.length) {
      setNeedsOffscreenBuild(true);
    } else {
      setStatus("error");
      setErrMsg("Place a prefab room first to export 3D / AR.");
    }
  }, [useLiveBridgeGroup, scene, generateFromObject]);

  useEffect(() => {
    return () => {
      if (latestUrlsRef.current.glb) URL.revokeObjectURL(latestUrlsRef.current.glb);
      if (latestUrlsRef.current.usdz) URL.revokeObjectURL(latestUrlsRef.current.usdz);
    };
  }, []);

  return (
    <div className="space-y-3">
      {/* Scale Preset Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setScaleMode("tabletop")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition ${
              scaleMode === "tabletop"
                ? "bg-white text-emerald-800 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Tabletop (~28 cm)</span>
          </button>
          <button
            type="button"
            onClick={() => setScaleMode("full")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition ${
              scaleMode === "full"
                ? "bg-white text-emerald-800 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Full Size (1:1 Plot)</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {exportedBlobs.dimsLabel && (
            <span className="text-[10px] font-mono font-semibold px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              {exportedBlobs.dimsLabel}
            </span>
          )}
          {exportedBlobs.glb && (
            <button
              type="button"
              onClick={() =>
                exportedBlobs.glb &&
                triggerBlobDownload(exportedBlobs.glb, "myprefabroom-model.glb")
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-800 transition"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>.GLB</span>
            </button>
          )}
          {exportedBlobs.usdz && (
            <button
              type="button"
              onClick={() =>
                exportedBlobs.usdz &&
                triggerBlobDownload(exportedBlobs.usdz, "myprefabroom-model.usdz")
              }
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[11px] font-semibold text-slate-800 transition"
            >
              <Download className="w-3.5 h-3.5 text-cyan-700" />
              <span>.USDZ (iOS)</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive AR Viewport */}
      <div className="relative w-full h-[300px] sm:h-[360px] rounded-2xl bg-gradient-to-b from-slate-100 to-slate-200/70 border border-slate-200 overflow-hidden">
        {status === "building" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white/80 backdrop-blur-sm text-xs font-semibold text-slate-700">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            <span>Preparing offline 3D AR package (.GLB + .USDZ)...</span>
          </div>
        )}

        {status === "error" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-600 gap-2">
            <Box className="w-6 h-6 text-slate-400" />
            <span>{errMsg || "Unable to export model"}</span>
          </div>
        )}

        {viewerReady && glbUrl && (
          <model-viewer
            ref={(el) => {
              modelViewerRef.current = el as HTMLElement & { activateAR?: () => void };
            }}
            src={glbUrl}
            ios-src={usdzUrl || undefined}
            alt={title}
            ar
            ar-modes="webxr scene-viewer quick-look"
            ar-scale="auto"
            ar-placement="floor"
            camera-controls
            auto-rotate
            shadow-intensity="1"
            tone-mapping="aces"
            exposure="1.05"
            environment-image="neutral"
            style={{ width: "100%", height: "100%", display: "block" }}
          />
        )}
      </div>

      {/* Big One-Tap AR Trigger for Phones / Tablets */}
      {status === "ready" && glbUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-600">
            Sweep phone slowly ~25 cm side-to-side over a lit table/floor to lock plane (or tap <strong>Object</strong> on iPhone to spin without scanning).
          </span>
          <button
            type="button"
            onClick={() => {
              if (modelViewerRef.current?.activateAR) {
                modelViewerRef.current.activateAR();
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold shadow-md transition"
          >
            <Smartphone className="w-4 h-4" />
            <span>View in Your Space (AR)</span>
          </button>
        </div>
      )}

      {/* Ephemeral offscreen builder when launched standalone on /ar */}
      {needsOffscreenBuild && scene && (
        <div className="sr-only w-4 h-4 overflow-hidden pointer-events-none" aria-hidden="true">
          <Canvas frameloop="demand" gl={{ preserveDrawingBuffer: false }}>
            <Suspense fallback={null}>
              <OffscreenExportBuilder key={scaleMode} scene={scene} onBuilt={generateFromObject} />
            </Suspense>
          </Canvas>
        </div>
      )}
    </div>
  );
};
