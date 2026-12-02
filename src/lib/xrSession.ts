"use client";

import * as THREE from "three";

export interface XrCapabilities {
  vr: boolean;
  ar: boolean;
}

export async function detectXrCapabilities(): Promise<XrCapabilities> {
  if (typeof navigator === "undefined" || !("xr" in navigator)) {
    return { vr: false, ar: false };
  }
  const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
  if (!xr?.isSessionSupported) return { vr: false, ar: false };

  const [vr, ar] = await Promise.all([
    xr.isSessionSupported("immersive-vr").catch(() => false),
    xr.isSessionSupported("immersive-ar").catch(() => false),
  ]);
  return { vr: Boolean(vr), ar: Boolean(ar) };
}

export async function startNativeXrSession(
  gl: THREE.WebGLRenderer,
  mode: "immersive-vr" | "immersive-ar",
  onEnded: () => void
): Promise<XRSession> {
  const xr = (navigator as Navigator & { xr?: XRSystem }).xr;
  if (!xr) {
    throw new Error("WebXR is unavailable in this browser.");
  }

  gl.xr.enabled = true;
  gl.xr.setReferenceSpaceType("local-floor");

  const session = await xr.requestSession(mode, {
    optionalFeatures:
      mode === "immersive-ar"
        ? ["local-floor", "bounded-floor", "hit-test"]
        : ["local-floor", "bounded-floor", "hand-tracking"],
  });

  const handleEnd = () => {
    session.removeEventListener("end", handleEnd);
    onEnded();
  };
  session.addEventListener("end", handleEnd);

  await gl.xr.setSession(session);
  return session;
}
