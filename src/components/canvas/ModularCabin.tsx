"use client";

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { Html, Line } from "@react-three/drei";
import { CabinConfig } from "@/types";
import { proceduralTextures } from "@/lib/proceduralTextures";
import { useSafeTexture } from "@/lib/safeTexture";
import { useStudioStore } from "@/store/useStudioStore";
import {
  CabinWallSide,
  DimensionLookup,
  WallPanelPiece,
  computeCabinWallsWithOpenings,
  createWorldUvBoxGeometry,
} from "@/lib/cabinWallGeometry";
import { DoorMesh, WindowMesh } from "./DoorsAndWindows";

interface ModularCabinProps {
  cabin: CabinConfig;
  allCabins?: CabinConfig[];
  cameraMode: string;
  dayNight: "day" | "night";
  showDimensions?: boolean;
  showExploded?: boolean;
}

const EXTERIOR_SKIN_THICK = 0.025;
const INTERIOR_LINER_THICK = 0.022;
const CORE_WALL_THICK = 0.055;

function WallPanelMesh({
  piece,
  depth,
  zOffset,
  material,
}: {
  piece: WallPanelPiece;
  depth: number;
  zOffset: number;
  material: THREE.Material;
}) {
  const geometry = useMemo(
    () =>
      createWorldUvBoxGeometry(
        piece.width,
        piece.height,
        depth,
        piece.uNorm0,
        piece.uNormSpan,
        piece.vNorm0,
        piece.vNormSpan
      ),
    [piece.width, piece.height, depth, piece.uNorm0, piece.uNormSpan, piece.vNorm0, piece.vNormSpan]
  );

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      position={[piece.centerU, piece.centerV, zOffset]}
      geometry={geometry}
      material={material}
      castShadow
      receiveShadow
    />
  );
}

export const ModularCabin: React.FC<ModularCabinProps> = ({
  cabin,
  allCabins,
  cameraMode,
  dayNight,
  showDimensions = false,
  showExploded = false,
}) => {
  const selectedEntity = useStudioStore((state) => state.selectedEntity);
  const setSelectedEntity = useStudioStore((state) => state.setSelectedEntity);
  const logistics = useStudioStore((state) => state.logistics);
  const storeCabins = useStudioStore((state) => state.cabins);
  const catalogElements = useStudioStore((state) => state.catalogElements);
  const catalogAttributes = useStudioStore((state) => state.catalogAttributes);
  const resolvedAllCabins = allCabins ?? storeCabins;

  const isSelected = selectedEntity?.type === "cabin" && selectedEntity?.id === cabin.id;
  const isCutaway = cameraMode === "cutaway";
  const isXRay = cameraMode === "xray";

  const cabinMeta = catalogElements.find((e) => e.code === cabin.type);
  const length = Number(cabinMeta?.dimensions?.length) || (cabin.type === "CABIN_40FT" ? 12.19 : 6.06);
  const width = Number(cabinMeta?.dimensions?.width) || 2.44;
  const height = Number(cabinMeta?.dimensions?.height) || (cabin.type === "CABIN_40FT" ? 2.9 : 2.59);

  const corrugationMaps = useMemo(() => proceduralTextures.getCorrugationPbrMaps(), []);
  const woodFloorMaps = useMemo(() => proceduralTextures.getWoodFloorPbrMaps(), []);
  const interiorPlasterMaps = useMemo(() => proceduralTextures.getInteriorPlasterMaps(), []);
  const deckSlatsMaps = useMemo(() => proceduralTextures.getDeckSlatsPbrMaps(), []);

  const finishAttr = catalogAttributes.find(
    (a) => a.category === "WALL_FINISH" && a.code === cabin.wallFinish
  );
  const finishColor = finishAttr?.shader?.color || "#475569";
  const finishRoughness = finishAttr?.shader?.roughness ?? 0.42;
  const finishMetalness = finishAttr?.shader?.metalness ?? 0.28;

  const customTexture = useSafeTexture(finishAttr?.textureUrl);

  const wallMaterial = useMemo(() => {
    if (isXRay) {
      return new THREE.MeshStandardMaterial({
        color: "#06b6d4",
        wireframe: true,
        transparent: true,
        opacity: 0.45,
      });
    }

    return new THREE.MeshStandardMaterial({
      color: finishColor,
      map: customTexture || null,
      roughness: finishRoughness,
      metalness: finishMetalness,
      normalMap: corrugationMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: corrugationMaps.roughnessMap,
      bumpMap: corrugationMaps.bumpMap,
      bumpScale: 0.02,
      envMapIntensity: 1.15,
    });
  }, [finishColor, finishRoughness, finishMetalness, customTexture, corrugationMaps, isXRay]);

  const frameMaterial = useMemo(() => {
    if (isXRay) {
      return new THREE.MeshStandardMaterial({
        color: "#3b82f6",
        wireframe: true,
        transparent: true,
        opacity: 0.7,
      });
    }

    return new THREE.MeshStandardMaterial({
      color: "#1e293b",
      roughness: 0.26,
      metalness: 0.86,
      envMapIntensity: 1.35,
    });
  }, [isXRay]);

  const interiorWallMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: "#f4f5f7",
      normalMap: interiorPlasterMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: interiorPlasterMaps.roughnessMap,
      roughness: 0.88,
      metalness: 0.02,
    });
  }, [interiorPlasterMaps]);

  const floorMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: woodFloorMaps.map,
      normalMap: woodFloorMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: woodFloorMaps.roughnessMap,
      roughness: 0.65,
      metalness: 0.04,
      envMapIntensity: 0.9,
    });
  }, [woodFloorMaps]);

  const deckMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      map: deckSlatsMaps.map,
      normalMap: deckSlatsMaps.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: deckSlatsMaps.roughnessMap,
      roughness: 0.82,
      metalness: 0.03,
    });
  }, [deckSlatsMaps]);

  const cornerCastingMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: "#0f172a",
      roughness: 0.2,
      metalness: 0.92,
      envMapIntensity: 1.4,
    });
  }, []);

  const lugRecessMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: "#020617",
      roughness: 0.7,
      metalness: 0.4,
    });
  }, []);

  const dimLookup = useMemo<DimensionLookup>(() => {
    const out: DimensionLookup = {};
    for (const el of catalogElements) {
      if (el.dimensions) out[el.code] = el.dimensions;
    }
    return out;
  }, [catalogElements]);

  const wallLayouts = useMemo(
    () => computeCabinWallsWithOpenings(cabin, resolvedAllCabins, dimLookup),
    [cabin, resolvedAllCabins, dimLookup]
  );

  const beamSize = 0.14;
  const halfL = length / 2;
  const halfW = width / 2;
  const halfH = height / 2;
  const wallInset = 0.026;
  const roofExplodeY = showExploded ? 0.9 : 0;
  const wallExplodeOffset = showExploded ? 0.62 : 0;

  const baseboardMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#334155",
        roughness: 0.55,
        metalness: 0.25,
      }),
    []
  );

  useEffect(() => () => baseboardMaterial.dispose(), [baseboardMaterial]);

  const wallConfigs: Array<{
    side: CabinWallSide;
    groupPos: [number, number, number];
    groupRotY: number;
    extDir: 1 | -1;
  }> = [
    {
      side: "front",
      groupPos: [0, 0, halfW - wallInset + wallExplodeOffset],
      groupRotY: 0,
      extDir: 1,
    },
    {
      side: "back",
      groupPos: [0, 0, -halfW + wallInset - wallExplodeOffset],
      groupRotY: 0,
      extDir: -1,
    },
    {
      side: "left",
      groupPos: [-halfL + wallInset - wallExplodeOffset, 0, 0],
      groupRotY: -Math.PI / 2,
      extDir: 1,
    },
    {
      side: "right",
      groupPos: [halfL - wallInset + wallExplodeOffset, 0, 0],
      groupRotY: -Math.PI / 2,
      extDir: -1,
    },
  ];

  const crossBearerXs = useMemo(() => {
    const count = cabin.type === "CABIN_40FT" ? 9 : 5;
    const xs: number[] = [];
    for (let i = 0; i < count; i++) {
      const frac = i / (count - 1) - 0.5;
      xs.push(Number((frac * (length - 0.7)).toFixed(3)));
    }
    return xs;
  }, [cabin.type, length]);

  const forkliftXs = useMemo(
    () => (cabin.type === "CABIN_40FT" ? [-1.05, 1.05] : [-0.92, 0.92]),
    [cabin.type]
  );

  const feetL = (length * 3.28084).toFixed(1);
  const feetW = (width * 3.28084).toFixed(1);
  const feetH = (height * 3.28084).toFixed(1);

  return (
    <group
      position={cabin.position}
      rotation={cabin.rotation}
      onClick={(e) => {
        if (e.delta > 4) return;
        e.stopPropagation();
        setSelectedEntity({ type: "cabin", id: cabin.id });
      }}
    >
      {isSelected && (
        <mesh position={[0, halfH, 0]} userData={{ excludeFromExport: true }}>
          <boxGeometry args={[length + 0.12, height + 0.12, width + 0.12]} />
          <meshBasicMaterial color="#10b981" wireframe transparent opacity={0.65} />
        </mesh>
      )}

      {/* ISO 1161 Corner Castings (Multi-Face Twist-Lock & Rigging Apertures) */}
      {[
        [-halfL, 0.09, -halfW],
        [halfL, 0.09, -halfW],
        [-halfL, 0.09, halfW],
        [halfL, 0.09, halfW],
        [-halfL, height - 0.09 + roofExplodeY * 0.15, -halfW],
        [halfL, height - 0.09 + roofExplodeY * 0.15, -halfW],
        [-halfL, height - 0.09 + roofExplodeY * 0.15, halfW],
        [halfL, height - 0.09 + roofExplodeY * 0.15, halfW],
      ].map((pos, idx) => (
        <group key={`corner-${idx}`} position={pos as [number, number, number]}>
          <mesh material={cornerCastingMaterial} castShadow receiveShadow>
            <boxGeometry args={[0.21, 0.21, 0.21]} />
          </mesh>
          <mesh position={[0, 0, pos[2] > 0 ? 0.107 : -0.107]} material={lugRecessMaterial}>
            <cylinderGeometry args={[0.038, 0.038, 0.012, 16]} />
          </mesh>
          <mesh
            position={[pos[0] > 0 ? 0.107 : -0.107, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            material={lugRecessMaterial}
          >
            <cylinderGeometry args={[0.036, 0.036, 0.012, 16]} />
          </mesh>
          {pos[1] > 1 && (
            <mesh position={[0, 0.108, 0]} material={lugRecessMaterial}>
              <boxGeometry args={[0.08, 0.012, 0.055]} />
            </mesh>
          )}
        </group>
      ))}

      {/* Vertical Corner Posts */}
      {[
        [-halfL, halfH, -halfW],
        [halfL, halfH, -halfW],
        [-halfL, halfH, halfW],
        [halfL, halfH, halfW],
      ].map((pos, idx) => (
        <mesh
          key={`post-${idx}`}
          position={pos as [number, number, number]}
          material={frameMaterial}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[beamSize, height, beamSize]} />
        </mesh>
      ))}

      {/* Bottom Perimeter Chassis Rails + ISO Forklift Pockets + Cross-Bearers */}
      <mesh position={[0, beamSize / 2, -halfW]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[length, beamSize, beamSize]} />
      </mesh>
      <mesh position={[0, beamSize / 2, halfW]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[length, beamSize, beamSize]} />
      </mesh>
      <mesh position={[-halfL, beamSize / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[beamSize, beamSize, width]} />
      </mesh>
      <mesh position={[halfL, beamSize / 2, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[beamSize, beamSize, width]} />
      </mesh>

      {crossBearerXs.map((cx, idx) => (
        <mesh key={`bearer-${idx}`} position={[cx, 0.045, 0]} material={frameMaterial} receiveShadow>
          <boxGeometry args={[0.075, 0.075, width - 0.22]} />
        </mesh>
      ))}

      {forkliftXs.map((fx, idx) => (
        <group key={`fork-pocket-${idx}`} position={[fx, 0.068, 0]}>
          <mesh position={[0, 0, halfW + 0.005]} material={lugRecessMaterial}>
            <boxGeometry args={[0.34, 0.09, 0.04]} />
          </mesh>
          <mesh position={[0, 0, -halfW - 0.005]} material={lugRecessMaterial}>
            <boxGeometry args={[0.34, 0.09, 0.04]} />
          </mesh>
        </group>
      ))}

      {/* Top Perimeter Rails */}
      <mesh position={[0, height - beamSize / 2 + roofExplodeY * 0.45, -halfW]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[length, beamSize, beamSize]} />
      </mesh>
      <mesh position={[0, height - beamSize / 2 + roofExplodeY * 0.45, halfW]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[length, beamSize, beamSize]} />
      </mesh>
      <mesh position={[-halfL, height - beamSize / 2 + roofExplodeY * 0.45, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[beamSize, beamSize, width]} />
      </mesh>
      <mesh position={[halfL, height - beamSize / 2 + roofExplodeY * 0.45, 0]} material={frameMaterial} castShadow receiveShadow>
        <boxGeometry args={[beamSize, beamSize, width]} />
      </mesh>

      {/* Wood Floor */}
      <mesh position={[0, 0.082, 0]} rotation={[-Math.PI / 2, 0, 0]} material={floorMaterial} receiveShadow>
        <planeGeometry args={[length - 0.2, width - 0.2]} />
      </mesh>

      {/* Roof Panel & Architectural Perimeter Coping Trim */}
      {!isCutaway && (
        <group position={[0, height - 0.015 + roofExplodeY, 0]}>
          <mesh material={wallMaterial} castShadow receiveShadow>
            <boxGeometry args={[length - 0.12, 0.04, width - 0.12]} />
          </mesh>
          <mesh position={[0, 0.015, -halfW - 0.02]} material={frameMaterial} castShadow receiveShadow>
            <boxGeometry args={[length + 0.18, 0.045, 0.08]} />
          </mesh>
          <mesh position={[0, 0.015, halfW + 0.02]} material={frameMaterial} castShadow receiveShadow>
            <boxGeometry args={[length + 0.18, 0.045, 0.08]} />
          </mesh>
          <mesh position={[-halfL - 0.02, 0.015, 0]} material={frameMaterial} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.045, width + 0.12]} />
          </mesh>
          <mesh position={[halfL + 0.02, 0.015, 0]} material={frameMaterial} castShadow receiveShadow>
            <boxGeometry args={[0.08, 0.045, width + 0.12]} />
          </mesh>
          <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]} material={interiorWallMaterial}>
            <planeGeometry args={[length - 0.2, width - 0.2]} />
          </mesh>
          {(cameraMode === "firstperson" || dayNight === "night") && (
            <group position={[0, -0.06, 0]}>
              <mesh>
                <boxGeometry args={[Math.min(1.6, length * 0.3), 0.025, 0.22]} />
                <meshStandardMaterial
                  color="#fffbeb"
                  emissive="#fef3c7"
                  emissiveIntensity={1.5}
                />
              </mesh>
              <pointLight
                color="#fff7ed"
                intensity={cameraMode === "firstperson" ? 8 : 4.5}
                distance={14}
                decay={1}
                position={[0, -0.45, 0]}
              />
            </group>
          )}
        </group>
      )}

      {/* Plinth Pads, Foundation Apron & Composite Timber Entry Step */}
      {cabin.tier === 0 && (
        <group>
          <group position={[0, -0.02, 0]}>
            {[-halfL + 0.3, 0, halfL - 0.3].map((px, idx) => (
              <mesh key={`plinth-${idx}`} position={[px, 0, 0]} receiveShadow>
                <boxGeometry args={[0.35, 0.06, width + 0.12]} />
                <meshStandardMaterial
                  color={logistics.placementLevel === "TERRACE" ? "#1e293b" : "#475569"}
                  roughness={0.7}
                  metalness={logistics.placementLevel === "TERRACE" ? 0.85 : 0.1}
                />
              </mesh>
            ))}
          </group>
          {!isXRay && (
            <group position={[0, 0.045, halfW + 0.42]}>
              <mesh material={deckMaterial} castShadow receiveShadow>
                <boxGeometry args={[Math.min(2.8, length * 0.46), 0.07, 0.72]} />
              </mesh>
              <mesh position={[0, -0.025, 0]} material={frameMaterial} receiveShadow>
                <boxGeometry args={[Math.min(2.84, length * 0.46 + 0.04), 0.035, 0.76]} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* Cool-Roof Canopy */}
      {!isCutaway &&
        logistics.insulationTier === "PUF_75MM_CANOPY" &&
        !resolvedAllCabins.some((other) => other.id !== cabin.id && other.position[1] > cabin.position[1] + 0.5) && (
          <group position={[0, height + 0.32 + roofExplodeY * 1.15, 0]}>
            {[-halfL + 0.3, 0, halfL - 0.3].map((sx) =>
              [-halfW + 0.2, halfW - 0.2].map((sz) => (
                <mesh key={`strut-${sx}-${sz}`} position={[sx, -0.16, sz]} material={frameMaterial}>
                  <boxGeometry args={[0.06, 0.36, 0.06]} />
                </mesh>
              ))
            )}
            <mesh rotation={[0.09, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[length + 0.5, 0.05, width + 0.65]} />
              <meshStandardMaterial color="#f1f5f9" roughness={0.35} metalness={0.4} />
            </mesh>
          </group>
        )}

      {/* Dual-Skin Insulated PUF Walls with Real Door/Window/Portal Apertures */}
      {wallConfigs.map(({ side, groupPos, groupRotY, extDir }) => {
        const layout = wallLayouts[side];
        const extZ = extDir * ((CORE_WALL_THICK - EXTERIOR_SKIN_THICK) / 2);
        const intZ = -extDir * ((CORE_WALL_THICK - INTERIOR_LINER_THICK) / 2);
        const hasFullPortal = layout.apertures.some((a) => a.kind === "portal");

        return (
          <group key={`wall-${side}`} position={groupPos} rotation={[0, groupRotY, 0]}>
            {layout.pieces.map((piece, pIdx) => (
              <React.Fragment key={`${side}-piece-${pIdx}`}>
                <WallPanelMesh
                  piece={piece}
                  depth={EXTERIOR_SKIN_THICK}
                  zOffset={extZ}
                  material={wallMaterial}
                />
                {!isXRay && (
                  <WallPanelMesh
                    piece={piece}
                    depth={INTERIOR_LINER_THICK}
                    zOffset={intZ}
                    material={interiorWallMaterial}
                  />
                )}
              </React.Fragment>
            ))}

            {/* 55mm Insulated Sandwich Core Reveal Jambs around Cutouts & Joined Bays */}
            {layout.jambs.map((jamb) => (
              <mesh
                key={jamb.key}
                position={[jamb.centerU, jamb.centerV, 0]}
                material={jamb.isPortal ? frameMaterial : interiorWallMaterial}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[jamb.width, jamb.height, CORE_WALL_THICK]} />
              </mesh>
            ))}

            {/* Interior Wall Baseboard Skirting */}
            {!isXRay && !hasFullPortal && layout.pieces.some((p) => p.v0 <= beamSize + 0.05) && (
              <mesh
                position={[0, beamSize + 0.04, -extDir * (CORE_WALL_THICK / 2 - 0.004)]}
                material={baseboardMaterial}
                receiveShadow
              >
                <boxGeometry args={[layout.uMax - layout.uMin - 0.06, 0.065, 0.012]} />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Bulkhead Light */}
      <group position={[0, height - 0.35, halfW + 0.06 + wallExplodeOffset]}>
        <mesh castShadow>
          <boxGeometry args={[0.16, 0.22, 0.08]} />
          <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <boxGeometry args={[0.12, 0.18, 0.02]} />
          <meshStandardMaterial
            color={dayNight === "night" ? "#ffecb3" : "#e2e8f0"}
            emissive={dayNight === "night" ? "#ffa500" : "#000000"}
            emissiveIntensity={dayNight === "night" ? 2.2 : 0}
            roughness={0.1}
          />
        </mesh>
        {dayNight === "night" && (
          <pointLight color="#ffcc66" intensity={1.8} distance={8} decay={2} position={[0, -0.1, 0.2]} />
        )}
      </group>

      {cabin.doors.map((door) => {
        const expDoor =
          wallExplodeOffset > 0
            ? {
                ...door,
                position: ((): [number, number, number] => {
                  const rotY = door.rotation?.[1] || 0;
                  const isEndWall = Math.abs(Math.sin(rotY)) > 0.7;
                  const [dx, dy, dz] = door.position;
                  if (isEndWall) {
                    return [dx + (dx < 0 ? -wallExplodeOffset : wallExplodeOffset), dy, dz];
                  }
                  return [dx, dy, dz + (dz >= 0 ? wallExplodeOffset : -wallExplodeOffset)];
                })(),
              }
            : door;
        return (
          <DoorMesh
            key={door.id}
            door={expDoor}
            parentCabinId={cabin.id}
            isCutaway={isCutaway}
            isXRay={isXRay}
          />
        );
      })}

      {cabin.windows.map((win) => {
        const expWin =
          wallExplodeOffset > 0
            ? {
                ...win,
                position: ((): [number, number, number] => {
                  const rotY = win.rotation?.[1] || 0;
                  const isEndWall = Math.abs(Math.sin(rotY)) > 0.7;
                  const [wx, wy, wz] = win.position;
                  if (isEndWall) {
                    return [wx + (wx < 0 ? -wallExplodeOffset : wallExplodeOffset), wy, wz];
                  }
                  return [wx, wy, wz + (wz >= 0 ? wallExplodeOffset : -wallExplodeOffset)];
                })(),
              }
            : win;
        return (
          <WindowMesh
            key={win.id}
            window={expWin}
            parentCabinId={cabin.id}
            isCutaway={isCutaway}
            isXRay={isXRay}
          />
        );
      })}

      {/* Live Engineering CAD Dimensions (Excluded from GLB/USDZ AR Exports) */}
      {showDimensions && (
        <group userData={{ excludeFromExport: true }}>
          {/* Outer Length Rail (+Z Front Floor) */}
          <Line
            points={[
              [-halfL, 0.02, halfW + 0.55],
              [halfL, 0.02, halfW + 0.55],
            ]}
            color="#06b6d4"
            lineWidth={1.6}
          />
          <Line
            points={[
              [-halfL, 0.02, halfW + 0.18],
              [-halfL, 0.02, halfW + 0.65],
            ]}
            color="#06b6d4"
            lineWidth={1.2}
          />
          <Line
            points={[
              [halfL, 0.02, halfW + 0.18],
              [halfL, 0.02, halfW + 0.65],
            ]}
            color="#06b6d4"
            lineWidth={1.2}
          />
          <Html position={[0, 0.14, halfW + 0.62]} center distanceFactor={14}>
            <div className="px-2 py-0.5 rounded bg-slate-900/90 text-cyan-300 border border-cyan-500/40 text-[10px] font-mono font-bold whitespace-nowrap pointer-events-none shadow">
              L {length.toFixed(2)}m ({feetL}ft)
            </div>
          </Html>

          {/* Outer Width Rail (+X End) */}
          <Line
            points={[
              [halfL + 0.45, 0.02, -halfW],
              [halfL + 0.45, 0.02, halfW],
            ]}
            color="#10b981"
            lineWidth={1.6}
          />
          <Html position={[halfL + 0.52, 0.14, 0]} center distanceFactor={14}>
            <div className="px-2 py-0.5 rounded bg-slate-900/90 text-emerald-300 border border-emerald-500/40 text-[10px] font-mono font-bold whitespace-nowrap pointer-events-none shadow">
              W {width.toFixed(2)}m ({feetW}ft)
            </div>
          </Html>

          {/* Vertical Height Rail (+X/+Z Post) */}
          <Line
            points={[
              [halfL + 0.28, 0, halfW + 0.28],
              [halfL + 0.28, height, halfW + 0.28],
            ]}
            color="#f59e0b"
            lineWidth={1.6}
          />
          <Html position={[halfL + 0.42, halfH, halfW + 0.34]} center distanceFactor={14}>
            <div className="px-2 py-0.5 rounded bg-slate-900/90 text-amber-300 border border-amber-500/40 text-[10px] font-mono font-bold whitespace-nowrap pointer-events-none shadow">
              H {height.toFixed(2)}m ({feetH}ft)
            </div>
          </Html>
        </group>
      )}
    </group>
  );
};
