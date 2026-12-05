"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { useStudioStore } from "@/store/useStudioStore";
import { EnvironmentBackdrop } from "./EnvironmentBackdrop";
import { StudioEnvironmentRig } from "./StudioEnvironmentRig";
import { ModularCabin } from "./ModularCabin";
import { EquipmentAssembly } from "./EquipmentAssembly";
import { CameraController } from "./CameraController";
import { GhostPreview } from "./GhostPreview";
import { VrXrRig } from "./VrXrRig";
import { registerSceneExportBridge } from "@/lib/exportScene3D";
import { startNativeXrSession } from "@/lib/xrSession";

const SceneInvalidator: React.FC<{ xrMode: "none" | "vr" | "ar" }> = ({ xrMode }) => {
  const invalidate = useThree((s) => s.invalidate);
  const cabins = useStudioStore((s) => s.cabins);
  const equipment = useStudioStore((s) => s.equipment);
  const environment = useStudioStore((s) => s.environment);
  const dayNight = useStudioStore((s) => s.dayNight);
  const selectedEntity = useStudioStore((s) => s.selectedEntity);
  const showDimensions = useStudioStore((s) => s.showDimensions);
  const showExploded = useStudioStore((s) => s.showExploded);

  useEffect(() => {
    invalidate();
  }, [invalidate, cabins, equipment, environment, dayNight, selectedEntity, showDimensions, showExploded, xrMode]);

  return null;
};

export const StudioCanvas: React.FC = () => {
  const cabins = useStudioStore((state) => state.cabins);
  const equipment = useStudioStore((state) => state.equipment);
  const environment = useStudioStore((state) => state.environment);
  const dayNight = useStudioStore((state) => state.dayNight);
  const cameraMode = useStudioStore((state) => state.cameraMode);
  const showDimensions = useStudioStore((state) => state.showDimensions);
  const showExploded = useStudioStore((state) => state.showExploded);
  const setSelectedEntity = useStudioStore((state) => state.setSelectedEntity);

  const exportGroupRef = useRef<THREE.Group>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const xrSessionRef = useRef<XRSession | null>(null);

  const [xrMode, setXrMode] = useState<"none" | "vr" | "ar">("none");
  const [arScale, setArScale] = useState<"tabletop" | "full">("tabletop");

  useEffect(() => {
    registerSceneExportBridge({
      getExportGroup: () => exportGroupRef.current,
      getRenderer: () => rendererRef.current,
    });
  }, []);

  useEffect(() => {
    const onXrCommand = async (event: Event) => {
      const detail = (event as CustomEvent)?.detail as
        | { action?: string; scale?: "tabletop" | "full" }
        | undefined;
      if (!detail?.action) return;

      if (detail.action === "set-ar-scale" && detail.scale) {
        setArScale(detail.scale);
        return;
      }

      if (detail.action === "exit") {
        await xrSessionRef.current?.end().catch(() => {});
        xrSessionRef.current = null;
        setXrMode("none");
        return;
      }

      if ((detail.action === "enter-vr" || detail.action === "enter-ar") && rendererRef.current) {
        const gl = rendererRef.current;
        const targetMode = detail.action === "enter-vr" ? "immersive-vr" : "immersive-ar";
        try {
          await xrSessionRef.current?.end().catch(() => {});
          if (targetMode === "immersive-ar") {
            gl.setClearColor(0x000000, 0);
          }
          const session = await startNativeXrSession(gl, targetMode, () => {
            xrSessionRef.current = null;
            setXrMode("none");
            window.dispatchEvent(new CustomEvent("myprefabroom:xr-status", { detail: { mode: "none" } }));
          });
          xrSessionRef.current = session;
          const nextMode = targetMode === "immersive-vr" ? "vr" : "ar";
          setXrMode(nextMode);
          window.dispatchEvent(new CustomEvent("myprefabroom:xr-status", { detail: { mode: nextMode } }));
        } catch (err: any) {
          window.dispatchEvent(
            new CustomEvent("myprefabroom:xr-status", {
              detail: { mode: "none", error: err?.message || "WebXR failed to start" },
            })
          );
        }
      }
    };

    window.addEventListener("myprefabroom:xr-command", onXrCommand);
    return () => window.removeEventListener("myprefabroom:xr-command", onXrCommand);
  }, []);

  const isPassthroughAr = xrMode === "ar";
  const designScale = isPassthroughAr && arScale === "tabletop" ? 0.16 : 1;

  return (
    <div className="relative w-full h-full select-none touch-none bg-slate-950 overflow-hidden">
      <Canvas
        style={{ width: "100%", height: "100%", display: "block" }}
        shadows
        dpr={[1, 1.5]}
        frameloop={cameraMode === "firstperson" || xrMode !== "none" ? "always" : "demand"}
        camera={{ position: [10, 8, 12], fov: 45 }}
        gl={{
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.04,
          powerPreference: "high-performance",
        }}
        onCreated={({ gl }) => {
          rendererRef.current = gl;
          gl.xr.enabled = true;
          gl.xr.setReferenceSpaceType("local-floor");
        }}
        onPointerMissed={() => setSelectedEntity(null)}
      >
        <Suspense fallback={null}>
          <SceneInvalidator xrMode={xrMode} />

          {/* 1. Procedural 1-Frame Offline IBL Sky & Environment */}
          <StudioEnvironmentRig
            environment={environment}
            dayNight={dayNight}
            isPassthroughAr={isPassthroughAr}
          />
          <EnvironmentBackdrop
            environment={environment}
            dayNight={dayNight}
            isPassthroughAr={isPassthroughAr}
          />

          {/* 2. Soft Baked Contact Shadows */}
          {!isPassthroughAr && (
            <ContactShadows
              key={`${cabins.length}-${equipment.length}-${dayNight}`}
              frames={1}
              position={[0, 0.01, 0]}
              opacity={dayNight === "night" ? 0.35 : 0.72}
              scale={40}
              blur={1.8}
              far={10}
              resolution={512}
              color="#090d16"
            />
          )}

          {/* 3 & 4. Exportable Prefab Design Group (Cabins + Equipment) */}
          <group
            ref={exportGroupRef}
            name="exportable-prefab-design"
            scale={designScale}
            position={isPassthroughAr && arScale === "tabletop" ? [0, 0.85, -1.1] : [0, 0, 0]}
          >
            {cabins.map((cabin) => (
              <ModularCabin
                key={cabin.id}
                cabin={cabin}
                allCabins={cabins}
                cameraMode={cameraMode}
                dayNight={dayNight}
                showDimensions={showDimensions}
                showExploded={showExploded}
              />
            ))}

            {equipment.map((eq) => (
              <EquipmentAssembly
                key={eq.id}
                equipment={eq}
                cameraMode={cameraMode}
                dayNight={dayNight}
              />
            ))}
          </group>

          {/* 5. Live Ghost Preview & Alignment */}
          {xrMode === "none" && <GhostPreview />}

          {/* 6. WebXR Controller Rig (active only during VR/AR) */}
          <VrXrRig active={xrMode !== "none"} />

          {/* 7. Multi-Mode Camera Controller */}
          {xrMode === "none" && <CameraController mode={cameraMode} />}
        </Suspense>
      </Canvas>

      {xrMode !== "none" && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2">
          {xrMode === "ar" && (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("myprefabroom:xr-command", {
                    detail: {
                      action: "set-ar-scale",
                      scale: arScale === "tabletop" ? "full" : "tabletop",
                    },
                  })
                )
              }
              className="px-3.5 py-2 rounded-xl bg-white/95 text-slate-900 font-bold text-xs shadow-xl border border-slate-200"
            >
              Scale: {arScale === "tabletop" ? "Tabletop (1:6)" : "Full Plot (1:1)"}
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("myprefabroom:xr-command", { detail: { action: "exit" } })
              )
            }
            className="px-3.5 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs shadow-xl"
          >
            Exit {xrMode.toUpperCase()}
          </button>
        </div>
      )}
    </div>
  );
};
