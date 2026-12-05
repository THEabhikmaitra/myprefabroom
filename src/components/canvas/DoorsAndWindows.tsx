"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { DoorConfig, WindowConfig } from "@/types";
import { useStudioStore } from "@/store/useStudioStore";
import { useSafeTexture } from "@/lib/safeTexture";

export const DoorMesh: React.FC<{
  door: DoorConfig;
  parentCabinId: string;
  isCutaway: boolean;
  isXRay: boolean;
}> = ({ door, parentCabinId, isXRay }) => {
  const selectedEntity = useStudioStore((state) => state.selectedEntity);
  const setSelectedEntity = useStudioStore((state) => state.setSelectedEntity);
  const catalogAttributes = useStudioStore((state) => state.catalogAttributes);
  const catalogElements = useStudioStore((state) => state.catalogElements);

  const isSelected = selectedEntity?.type === "door" && selectedEntity?.id === door.id;

  const glassAttr = catalogAttributes.find(
    (a) => a.category === "GLASS_TYPE" && a.code === (door.glassType || "GLASS_CLEAR_SG")
  );
  const frameAttr = catalogAttributes.find(
    (a) => a.category === "FRAME_MATERIAL" && a.code === (door.frameMaterial || "FRAME_ALUM_CHARCOAL")
  );
  const doorEl = catalogElements.find((e) => e.code === door.type);
  const frameTexture = useSafeTexture(frameAttr?.textureUrl);

  const frameMat = useMemo(() => {
    if (isXRay) {
      return new THREE.MeshStandardMaterial({ color: "#00ffff", wireframe: true });
    }
    return new THREE.MeshStandardMaterial({
      color: frameAttr?.shader?.color || "#272a30",
      roughness: frameAttr?.shader?.roughness ?? 0.28,
      metalness: frameAttr?.shader?.metalness ?? 0.84,
      map: frameTexture || null,
      envMapIntensity: 1.35,
    });
  }, [frameAttr, frameTexture, isXRay]);

  const glassMat = useMemo(() => {
    if (isXRay) {
      return new THREE.MeshBasicMaterial({ color: "#38bdf8", wireframe: true });
    }
    const s = glassAttr?.shader;
    return new THREE.MeshPhysicalMaterial({
      color: s?.color || "#dbeafe",
      roughness: s?.roughness ?? 0.03,
      metalness: Math.max(0.14, s?.metalness ?? 0.14),
      reflectivity: 0.96,
      ior: s?.ior ?? 1.52,
      clearcoat: s?.clearcoat ?? 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: Math.max(0.28, Math.min(0.65, s?.opacity ?? 0.36)),
    });
  }, [glassAttr, isXRay]);

  const isSlidingGlass = door.type.includes("GLASS");
  const doorW = Number(doorEl?.dimensions?.width) || (isSlidingGlass ? 2.2 : 0.95);
  const doorH = Number(doorEl?.dimensions?.height) || (isSlidingGlass ? 2.1 : 2.05);

  return (
    <group
      position={door.position}
      rotation={door.rotation}
      onClick={(e) => {
        e.stopPropagation();
        setSelectedEntity({ type: "door", id: door.id, parentCabinId });
      }}
    >
      {isSelected && (
        <mesh position={[0, 0, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[doorW + 0.1, doorH + 0.05, 0.2]} />
          <meshBasicMaterial color="#10b981" wireframe transparent opacity={0.7} />
        </mesh>
      )}

      {isSlidingGlass ? (
        <group>
          <mesh position={[0, doorH / 2, 0]} material={frameMat} castShadow>
            <boxGeometry args={[doorW, 0.08, 0.12]} />
          </mesh>
          <mesh position={[0, -doorH / 2, 0]} material={frameMat} receiveShadow>
            <boxGeometry args={[doorW, 0.08, 0.12]} />
          </mesh>
          <mesh position={[-(doorW / 2 - 0.04), 0, 0]} material={frameMat} castShadow>
            <boxGeometry args={[0.08, doorH, 0.12]} />
          </mesh>
          <mesh position={[doorW / 2 - 0.04, 0, 0]} material={frameMat} castShadow>
            <boxGeometry args={[0.08, doorH, 0.12]} />
          </mesh>

          <group position={[-doorW * 0.236, 0, -0.02]}>
            <mesh material={glassMat} castShadow receiveShadow>
              <boxGeometry args={[doorW * 0.46, doorH - 0.12, 0.015]} />
            </mesh>
            <mesh position={[-doorW * 0.23, 0, 0]} material={frameMat}>
              <boxGeometry args={[0.04, doorH - 0.12, 0.04]} />
            </mesh>
            <mesh position={[doorW * 0.23, 0, 0]} material={frameMat}>
              <boxGeometry args={[0.04, doorH - 0.12, 0.04]} />
            </mesh>
          </group>

          <group position={[doorW * 0.236, 0, 0.02]}>
            <mesh material={glassMat} castShadow receiveShadow>
              <boxGeometry args={[doorW * 0.46, doorH - 0.12, 0.015]} />
            </mesh>
            <mesh position={[-doorW * 0.23, 0, 0]} material={frameMat}>
              <boxGeometry args={[0.04, doorH - 0.12, 0.04]} />
            </mesh>
            <mesh position={[doorW * 0.23, 0, 0]} material={frameMat}>
              <boxGeometry args={[0.04, doorH - 0.12, 0.04]} />
            </mesh>
            <mesh position={[-doorW * 0.19, 0, 0.036]} castShadow>
              <boxGeometry args={[0.028, 0.5, 0.025]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
            </mesh>
            <mesh position={[-doorW * 0.19, 0, -0.036]} castShadow>
              <boxGeometry args={[0.028, 0.5, 0.025]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
            </mesh>
          </group>

          {/* Weatherseal Rain Drip Hood + Aluminum Threshold Plate */}
          <mesh position={[0, doorH / 2 + 0.045, 0.05]} material={frameMat} castShadow>
            <boxGeometry args={[doorW + 0.08, 0.025, 0.08]} />
          </mesh>
          <mesh position={[0, -doorH / 2 - 0.02, 0]} receiveShadow>
            <boxGeometry args={[doorW + 0.04, 0.02, 0.14]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.35} />
          </mesh>
        </group>
      ) : (
        <group>
          {/* Steel Outer Subframe Jamb + Insulated Flush Leaf + Dual-Side Levers */}
          <mesh position={[0, doorH / 2, 0]} material={frameMat} castShadow>
            <boxGeometry args={[doorW + 0.06, 0.06, 0.11]} />
          </mesh>
          <mesh position={[-(doorW / 2), 0, 0]} material={frameMat} castShadow>
            <boxGeometry args={[0.06, doorH, 0.11]} />
          </mesh>
          <mesh position={[doorW / 2, 0, 0]} material={frameMat} castShadow>
            <boxGeometry args={[0.06, doorH, 0.11]} />
          </mesh>
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[doorW - 0.05, doorH - 0.05, 0.055]} />
            <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.8} />
          </mesh>
          <mesh position={[0, -doorH / 2 + 0.16, 0]} receiveShadow>
            <boxGeometry args={[doorW - 0.08, 0.24, 0.062]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.28} metalness={0.82} />
          </mesh>
          <mesh position={[doorW * 0.36, -0.05, 0.055]} castShadow>
            <boxGeometry args={[0.14, 0.028, 0.045]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
          </mesh>
          <mesh position={[doorW * 0.36, -0.05, -0.055]} castShadow>
            <boxGeometry args={[0.14, 0.028, 0.045]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.2} />
          </mesh>
          <mesh position={[0, doorH / 2 + 0.04, 0.05]} material={frameMat} castShadow>
            <boxGeometry args={[doorW + 0.1, 0.025, 0.08]} />
          </mesh>
        </group>
      )}
    </group>
  );
};

export const WindowMesh: React.FC<{
  window: WindowConfig;
  parentCabinId: string;
  isCutaway: boolean;
  isXRay: boolean;
}> = ({ window, parentCabinId, isXRay }) => {
  const selectedEntity = useStudioStore((state) => state.selectedEntity);
  const setSelectedEntity = useStudioStore((state) => state.setSelectedEntity);
  const catalogAttributes = useStudioStore((state) => state.catalogAttributes);
  const catalogElements = useStudioStore((state) => state.catalogElements);

  const isSelected = selectedEntity?.type === "window" && selectedEntity?.id === window.id;

  const winEl = catalogElements.find((e) => e.code === window.type);
  const isPanoramic = window.type === "WINDOW_PANORAMIC";
  const w = Number(winEl?.dimensions?.width) || (isPanoramic ? 2.4 : 1.2);
  const h = Number(winEl?.dimensions?.height) || (isPanoramic ? 1.4 : 1.0);

  const glassAttr = catalogAttributes.find(
    (a) => a.category === "GLASS_TYPE" && a.code === window.glassType
  );
  const frameAttr = catalogAttributes.find(
    (a) => a.category === "FRAME_MATERIAL" && a.code === window.frameMaterial
  );
  const frameTexture = useSafeTexture(frameAttr?.textureUrl);

  const frameMat = useMemo(() => {
    if (isXRay) return new THREE.MeshStandardMaterial({ color: "#00ffff", wireframe: true });
    return new THREE.MeshStandardMaterial({
      color: frameAttr?.shader?.color || "#f8f9fa",
      roughness: frameAttr?.shader?.roughness ?? 0.24,
      metalness: frameAttr?.shader?.metalness ?? 0.12,
      map: frameTexture || null,
      envMapIntensity: 1.25,
    });
  }, [frameAttr, frameTexture, isXRay]);

  const glassMat = useMemo(() => {
    if (isXRay) return new THREE.MeshBasicMaterial({ color: "#38bdf8", wireframe: true });
    const s = glassAttr?.shader;
    return new THREE.MeshPhysicalMaterial({
      color: s?.color || "#dbeafe",
      roughness: s?.roughness ?? 0.03,
      metalness: Math.max(0.14, s?.metalness ?? 0.14),
      reflectivity: 0.96,
      ior: s?.ior ?? 1.52,
      clearcoat: s?.clearcoat ?? 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: Math.max(0.28, Math.min(0.65, s?.opacity ?? 0.36)),
    });
  }, [glassAttr, isXRay]);

  return (
    <group
      position={window.position}
      rotation={window.rotation}
      onClick={(e) => {
        e.stopPropagation();
        setSelectedEntity({ type: "window", id: window.id, parentCabinId });
      }}
    >
      {isSelected && (
        <mesh position={[0, 0, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[w + 0.12, h + 0.12, 0.16]} />
          <meshBasicMaterial color="#10b981" wireframe transparent opacity={0.7} />
        </mesh>
      )}

      {/* Window Frame, Drip Head & Sill Flashing */}
      <mesh position={[0, h / 2, 0]} material={frameMat} castShadow>
        <boxGeometry args={[w + 0.06, 0.06, 0.12]} />
      </mesh>
      <mesh position={[0, -h / 2 - 0.01, 0.02]} material={frameMat} castShadow receiveShadow>
        <boxGeometry args={[w + 0.08, 0.055, 0.15]} />
      </mesh>
      <mesh position={[-w / 2, 0, 0]} material={frameMat} castShadow>
        <boxGeometry args={[0.06, h, 0.1]} />
      </mesh>
      <mesh position={[w / 2, 0, 0]} material={frameMat} castShadow>
        <boxGeometry args={[0.06, h, 0.1]} />
      </mesh>

      {!isPanoramic && (
        <mesh position={[0, 0, 0]} material={frameMat}>
          <boxGeometry args={[0.04, h, 0.08]} />
        </mesh>
      )}

      {/* Interior Sill Board */}
      <mesh position={[0, -h / 2 - 0.015, -0.035]} material={frameMat} receiveShadow>
        <boxGeometry args={[w + 0.06, 0.035, 0.09]} />
      </mesh>

      <mesh material={glassMat} castShadow receiveShadow>
        <boxGeometry args={[w - 0.08, h - 0.08, 0.015]} />
      </mesh>
    </group>
  );
};
