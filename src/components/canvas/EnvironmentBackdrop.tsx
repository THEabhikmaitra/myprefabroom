"use client";

import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { EnvironmentType } from "@/types";
import { proceduralTextures } from "@/lib/proceduralTextures";

interface EnvironmentBackdropProps {
  environment: EnvironmentType;
  dayNight: "day" | "night";
  isPassthroughAr?: boolean;
}

const TREE_SPOTS: Array<{ pos: [number, number]; scale: number; lean: number }> = [
  { pos: [-16, -13], scale: 1.15, lean: 0.03 },
  { pos: [18, -14], scale: 1.0, lean: -0.02 },
  { pos: [-20, 14], scale: 1.22, lean: 0.02 },
  { pos: [19, 13], scale: 0.92, lean: -0.03 },
  { pos: [-12, -23], scale: 1.35, lean: 0.01 },
  { pos: [14, 22], scale: 1.08, lean: -0.02 },
  { pos: [-27, -4], scale: 1.28, lean: 0.02 },
  { pos: [26, -2], scale: 1.12, lean: -0.01 },
  { pos: [-8, 25], scale: 0.88, lean: 0.02 },
  { pos: [8, -26], scale: 1.18, lean: -0.02 },
];

const STONE_SPOTS: Array<{ pos: [number, number]; s: [number, number, number]; rot: number }> = [
  { pos: [-9.2, -5.8], s: [0.55, 0.24, 0.42], rot: 0.4 },
  { pos: [9.8, -5.2], s: [0.68, 0.28, 0.5], rot: 1.2 },
  { pos: [-8.5, 6.2], s: [0.46, 0.2, 0.38], rot: 2.1 },
  { pos: [10.4, 5.9], s: [0.6, 0.25, 0.45], rot: 0.9 },
  { pos: [-13.5, 1.5], s: [0.75, 0.3, 0.58], rot: 1.7 },
  { pos: [14.2, -9.2], s: [0.52, 0.22, 0.44], rot: 2.6 },
];

const NOOP_RAYCAST = () => {};

/** Single-draw-call instanced organic foliage + boulders (0 React loop overhead). */
const InstancedNatureProps: React.FC<{ isNight: boolean }> = ({ isNight }) => {
  const trunkRef = useRef<THREE.InstancedMesh>(null);
  const lowCanopyRef = useRef<THREE.InstancedMesh>(null);
  const midCanopyRef = useRef<THREE.InstancedMesh>(null);
  const topCanopyRef = useRef<THREE.InstancedMesh>(null);
  const stoneRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D();
    TREE_SPOTS.forEach((t, idx) => {
      const s = t.scale;
      dummy.position.set(t.pos[0], 1.35 * s, t.pos[1]);
      dummy.rotation.set(t.lean, idx * 0.9, -t.lean * 0.5);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunkRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.pos[0], 3.1 * s, t.pos[1]);
      dummy.rotation.set(0, idx * 1.1, 0);
      dummy.scale.set(1.18 * s, 0.85 * s, 1.18 * s);
      dummy.updateMatrix();
      lowCanopyRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.pos[0] + 0.14 * s, 4.35 * s, t.pos[1] - 0.1 * s);
      dummy.rotation.set(0, idx * 1.7, 0);
      dummy.scale.set(0.92 * s, 0.82 * s, 0.92 * s);
      dummy.updateMatrix();
      midCanopyRef.current?.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.pos[0] - 0.08 * s, 5.45 * s, t.pos[1] + 0.08 * s);
      dummy.rotation.set(0, idx * 2.3, 0);
      dummy.scale.set(0.64 * s, 0.72 * s, 0.64 * s);
      dummy.updateMatrix();
      topCanopyRef.current?.setMatrixAt(idx, dummy.matrix);
    });

    STONE_SPOTS.forEach((st, idx) => {
      dummy.position.set(st.pos[0], st.s[1] * 0.35, st.pos[1]);
      dummy.rotation.set(0.1 * idx, st.rot, 0.05 * idx);
      dummy.scale.set(st.s[0], st.s[1], st.s[2]);
      dummy.updateMatrix();
      stoneRef.current?.setMatrixAt(idx, dummy.matrix);
    });

    if (trunkRef.current) trunkRef.current.instanceMatrix.needsUpdate = true;
    if (lowCanopyRef.current) lowCanopyRef.current.instanceMatrix.needsUpdate = true;
    if (midCanopyRef.current) midCanopyRef.current.instanceMatrix.needsUpdate = true;
    if (topCanopyRef.current) topCanopyRef.current.instanceMatrix.needsUpdate = true;
    if (stoneRef.current) stoneRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group userData={{ excludeFromExport: true }}>
      <instancedMesh
        ref={trunkRef}
        args={[undefined, undefined, TREE_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <cylinderGeometry args={[0.14, 0.26, 2.7, 10]} />
        <meshStandardMaterial color={isNight ? "#2a1f1a" : "#4a3225"} roughness={0.92} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={lowCanopyRef}
        args={[undefined, undefined, TREE_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <icosahedronGeometry args={[1.65, 1]} />
        <meshStandardMaterial color={isNight ? "#122b21" : "#224d34"} roughness={0.86} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={midCanopyRef}
        args={[undefined, undefined, TREE_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <icosahedronGeometry args={[1.45, 1]} />
        <meshStandardMaterial color={isNight ? "#17382b" : "#2f6441"} roughness={0.82} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={topCanopyRef}
        args={[undefined, undefined, TREE_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <icosahedronGeometry args={[1.2, 1]} />
        <meshStandardMaterial color={isNight ? "#1d4534" : "#3e7d52"} roughness={0.78} metalness={0.02} />
      </instancedMesh>
      <instancedMesh
        ref={stoneRef}
        args={[undefined, undefined, STONE_SPOTS.length]}
        castShadow
        receiveShadow
        raycast={NOOP_RAYCAST}
      >
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#64748b" roughness={0.88} metalness={0.05} />
      </instancedMesh>
    </group>
  );
};

export const EnvironmentBackdrop: React.FC<EnvironmentBackdropProps> = ({
  environment,
  dayNight,
  isPassthroughAr = false,
}) => {
  const isNight = dayNight === "night";

  const groundMaps = useMemo(
    () => proceduralTextures.getGroundPbrMaps(environment),
    [environment]
  );

  const skyTexture = useMemo(
    () => proceduralTextures.getSkyTexture(environment, isNight),
    [environment, isNight]
  );

  const envLightConfig = useMemo(() => {
    if (isNight) {
      return {
        ambient: "#0b1526",
        ambientIntensity: 0.48,
        hemiSky: "#1e3a5f",
        hemiGround: "#0f172a",
        hemiIntensity: 0.45,
        sunColor: "#bfdbfe",
        sunIntensity: 0.72,
        sunPos: [15, 25, -20] as [number, number, number],
      };
    }

    switch (environment) {
      case "desert":
        return {
          ambient: "#f6e7d4",
          ambientIntensity: 0.45,
          hemiSky: "#bae6fd",
          hemiGround: "#b8966e",
          hemiIntensity: 0.65,
          sunColor: "#fff3de",
          sunIntensity: 2.3,
          sunPos: [20, 30, 15] as [number, number, number],
        };
      case "beach":
        return {
          ambient: "#dff0f9",
          ambientIntensity: 0.45,
          hemiSky: "#93c5fd",
          hemiGround: "#cbb796",
          hemiIntensity: 0.7,
          sunColor: "#fffbf0",
          sunIntensity: 2.4,
          sunPos: [25, 28, 20] as [number, number, number],
        };
      case "urban":
        return {
          ambient: "#d1d9e4",
          ambientIntensity: 0.42,
          hemiSky: "#cbd5e1",
          hemiGround: "#334155",
          hemiIntensity: 0.65,
          sunColor: "#fffaf0",
          sunIntensity: 2.1,
          sunPos: [18, 32, 10] as [number, number, number],
        };
      case "forest":
      default:
        return {
          ambient: "#d5e9de",
          ambientIntensity: 0.45,
          hemiSky: "#bae6fd",
          hemiGround: "#3f5f35",
          hemiIntensity: 0.68,
          sunColor: "#fef8e6",
          sunIntensity: 2.25,
          sunPos: [15, 28, 18] as [number, number, number],
        };
    }
  }, [environment, isNight]);

  return (
    <group userData={{ excludeFromExport: true }}>
      {!isPassthroughAr && (
        <mesh raycast={NOOP_RAYCAST}>
          <sphereGeometry args={[180, 32, 24]} />
          <meshBasicMaterial map={skyTexture} side={THREE.BackSide} fog={false} />
        </mesh>
      )}

      {/* Natural Sky-to-Ground Hemisphere + Key Sun + Fill Bounce */}
      <hemisphereLight
        args={[envLightConfig.hemiSky, envLightConfig.hemiGround, envLightConfig.hemiIntensity]}
      />
      <ambientLight color={envLightConfig.ambient} intensity={envLightConfig.ambientIntensity} />
      <directionalLight
        position={envLightConfig.sunPos}
        intensity={envLightConfig.sunIntensity}
        color={envLightConfig.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={75}
        shadow-camera-left={-18}
        shadow-camera-right={18}
        shadow-camera-top={18}
        shadow-camera-bottom={-18}
        shadow-bias={-0.0002}
        shadow-normalBias={0.025}
      />
      <directionalLight
        position={[-16, 8, -14]}
        intensity={isNight ? 0.2 : 0.45}
        color={environment === "desert" ? "#e6c8a0" : "#93c5fd"}
      />

      {!isPassthroughAr && (
        <>
          {/* PBR Ground Plane */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.02, 0]}
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <planeGeometry args={[220, 220]} />
            <meshStandardMaterial
              map={groundMaps.map}
              normalMap={groundMaps.normalMap}
              normalScale={new THREE.Vector2(0.7, 0.7)}
              roughnessMap={groundMaps.roughnessMap}
              roughness={environment === "beach" ? 0.9 : 1.0}
              metalness={0.03}
            />
          </mesh>

          {/* Architectural Crushed Gravel / Concrete Pad Apron under Cabin Zone */}
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, -0.005, 0]}
            receiveShadow
            raycast={NOOP_RAYCAST}
          >
            <planeGeometry args={[7.4, 4.2]} />
            <meshStandardMaterial
              color={environment === "urban" ? "#475569" : "#6b7280"}
              roughness={0.94}
              metalness={0.04}
            />
          </mesh>
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.002, 0]}
            raycast={NOOP_RAYCAST}
          >
            <ringGeometry args={[6.95, 7.06, 64]} />
            <meshBasicMaterial
              color={isNight ? "#38bdf8" : "#ffffff"}
              transparent
              opacity={isNight ? 0.28 : 0.18}
              side={THREE.DoubleSide}
            />
          </mesh>

          {environment === "desert" && (
            <group>
              {[-40, 35, -25].map((x, idx) => (
                <mesh
                  key={`dune-${idx}`}
                  position={[x, -0.5, idx % 2 === 0 ? -45 : 45]}
                  scale={[18, 4, 18]}
                  raycast={NOOP_RAYCAST}
                >
                  <sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
                  <meshStandardMaterial color="#cbb18d" roughness={0.95} />
                </mesh>
              ))}
            </group>
          )}

          {environment === "beach" && (
            <group position={[0, -0.18, -62]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={NOOP_RAYCAST}>
                <planeGeometry args={[200, 56]} />
                <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.75} />
              </mesh>
            </group>
          )}

          {environment === "urban" && (
            <group>
              <mesh position={[0, 0.4, -18]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
                <boxGeometry args={[42, 0.8, 0.4]} />
                <meshStandardMaterial color="#334155" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.4, 18]} castShadow receiveShadow raycast={NOOP_RAYCAST}>
                <boxGeometry args={[42, 0.8, 0.4]} />
                <meshStandardMaterial color="#334155" roughness={0.7} />
              </mesh>
              {[-35, -20, 20, 35].map((x, idx) => (
                <mesh key={`bldg-${idx}`} position={[x, 10, -52]} raycast={NOOP_RAYCAST}>
                  <boxGeometry args={[8 + (idx % 3) * 3, 20 + (idx % 2) * 8, 8]} />
                  <meshStandardMaterial color="#1e293b" roughness={0.78} metalness={0.2} />
                </mesh>
              ))}
            </group>
          )}

          {environment === "forest" && <InstancedNatureProps isNight={isNight} />}
        </>
      )}
    </group>
  );
};
