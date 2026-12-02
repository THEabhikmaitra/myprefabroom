"use client";

import React from "react";
import { Environment, Lightformer } from "@react-three/drei";
import { EnvironmentType } from "@/types";

interface StudioEnvironmentRigProps {
  environment: EnvironmentType;
  dayNight: "day" | "night";
  isPassthroughAr?: boolean;
}

const FOG_COLORS: Record<EnvironmentType, { day: string; night: string }> = {
  forest: { day: "#d7e8df", night: "#0d1b2e" },
  desert: { day: "#efe1ce", night: "#121826" },
  beach: { day: "#e2f2fc", night: "#0e1d30" },
  urban: { day: "#cedbe6", night: "#111827" },
};

/** 100% offline 1-frame procedural IBL studio dome for metallic, wood & glass reflections. */
export const StudioEnvironmentRig: React.FC<StudioEnvironmentRigProps> = ({
  environment,
  dayNight,
  isPassthroughAr = false,
}) => {
  const isNight = dayNight === "night";
  const fogColor = FOG_COLORS[environment]?.[dayNight] || FOG_COLORS.forest.day;

  return (
    <>
      {!isPassthroughAr && <fog attach="fog" args={[fogColor, 36, 138]} />}
      <Environment
        resolution={128}
        frames={1}
        environmentIntensity={isNight ? 0.42 : 0.88}
      >
        <Lightformer
          form="ring"
          intensity={isNight ? 0.7 : 2.1}
          color={isNight ? "#60a5fa" : "#e0f2fe"}
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={22}
        />
        <Lightformer
          form="circle"
          intensity={isNight ? 1.1 : 3.2}
          color={isNight ? "#bfdbfe" : "#fff7ed"}
          position={[14, 14, 12]}
          rotation={[Math.PI / 4, -Math.PI / 4, 0]}
          scale={7}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.45 : 1.35}
          color={isNight ? "#38bdf8" : "#fef3c7"}
          position={[-16, 4, -10]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[18, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.35 : 1.0}
          color="#cbd5e1"
          position={[16, 4, -12]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[18, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={isNight ? 0.2 : 0.65}
          color={environment === "desert" ? "#d6b892" : "#94a3b8"}
          position={[0, -8, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={28}
        />
      </Environment>
    </>
  );
};
