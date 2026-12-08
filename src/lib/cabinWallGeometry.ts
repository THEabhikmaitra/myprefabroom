import * as THREE from "three";
import { CabinConfig } from "@/types";
import {
  packCabinWallsTransferable,
  unpackCabinWallsTransferable,
  encodeWallLayoutBinary,
  decodeWallLayoutBinary,
} from "./binary/wallGeometryBuffer";

export type CabinWallSide = "front" | "back" | "left" | "right";

export interface WallAperture {
  id: string;
  kind: "door" | "window" | "portal";
  u0: number;
  u1: number;
  v0: number;
  v1: number;
}

export interface WallPanelPiece {
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  centerU: number;
  centerV: number;
  width: number;
  height: number;
  uNorm0: number;
  uNormSpan: number;
  vNorm0: number;
  vNormSpan: number;
}

export interface ApertureJambPiece {
  key: string;
  centerU: number;
  centerV: number;
  width: number;
  height: number;
  isPortal: boolean;
}

export interface WallLayoutResult {
  side: CabinWallSide;
  uMin: number;
  uMax: number;
  vMin: number;
  vMax: number;
  apertures: WallAperture[];
  pieces: WallPanelPiece[];
  jambs: ApertureJambPiece[];
}

export type DimensionLookup = Record<string, { width?: number; height?: number; length?: number }>;

const BEAM_SIZE = 0.14;
const FRAME_OVERLAP_MARGIN = 0.03;
const EPS = 1e-4;

export function getCabinBoxDims(
  cabin: CabinConfig,
  dimLookup?: DimensionLookup
): { length: number; width: number; height: number } {
  const meta = dimLookup?.[cabin.type];
  const length = Number(meta?.length) || (cabin.type === "CABIN_40FT" ? 12.19 : 6.06);
  const width = Number(meta?.width) || 2.44;
  const height = Number(meta?.height) || (cabin.type === "CABIN_40FT" ? 2.9 : 2.59);
  return { length, width, height };
}

function getDoorDims(type: string, dimLookup?: DimensionLookup): { w: number; h: number } {
  const meta = dimLookup?.[type];
  const isSliding = type.includes("GLASS");
  return {
    w: Number(meta?.width) || (isSliding ? 2.2 : 0.95),
    h: Number(meta?.height) || (isSliding ? 2.1 : 2.05),
  };
}

function getWindowDims(type: string, dimLookup?: DimensionLookup): { w: number; h: number } {
  const meta = dimLookup?.[type];
  const isPanoramic = type === "WINDOW_PANORAMIC";
  return {
    w: Number(meta?.width) || (isPanoramic ? 2.4 : 1.2),
    h: Number(meta?.height) || (isPanoramic ? 1.4 : 1.0),
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function uniqueSorted(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const val of sorted) {
    if (out.length === 0 || Math.abs(val - out[out.length - 1]) > EPS) {
      out.push(val);
    }
  }
  return out;
}

/**
 * Splits a rectangular wall domain [uMin..uMax] x [vMin..vMax] around door/window/portal
 * cutouts and merges adjacent horizontal spans so meshes stay minimal and non-overlapping.
 */
export function decomposeWallRectangles(
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  apertures: WallAperture[]
): WallPanelPiece[] {
  const wallW = Math.max(0.01, uMax - uMin);
  const wallH = Math.max(0.01, vMax - vMin);

  if (apertures.length === 0) {
    return [
      {
        u0: uMin,
        u1: uMax,
        v0: vMin,
        v1: vMax,
        centerU: (uMin + uMax) / 2,
        centerV: (vMin + vMax) / 2,
        width: wallW,
        height: wallH,
        uNorm0: 0,
        uNormSpan: 1,
        vNorm0: 0,
        vNormSpan: 1,
      },
    ];
  }

  const uCuts = uniqueSorted([
    uMin,
    uMax,
    ...apertures.flatMap((a) => [clamp(a.u0, uMin, uMax), clamp(a.u1, uMin, uMax)]),
  ]);
  const vCuts = uniqueSorted([
    vMin,
    vMax,
    ...apertures.flatMap((a) => [clamp(a.v0, vMin, vMax), clamp(a.v1, vMin, vMax)]),
  ]);

  const pieces: WallPanelPiece[] = [];

  for (let vi = 0; vi < vCuts.length - 1; vi++) {
    const cv0 = vCuts[vi];
    const cv1 = vCuts[vi + 1];
    if (cv1 - cv0 < 0.02) continue;
    const midV = (cv0 + cv1) / 2;

    let runStart: number | null = null;
    let runEnd = 0;

    const flushRun = () => {
      if (runStart === null) return;
      const w = runEnd - runStart;
      if (w >= 0.02) {
        const h = cv1 - cv0;
        pieces.push({
          u0: runStart,
          u1: runEnd,
          v0: cv0,
          v1: cv1,
          centerU: (runStart + runEnd) / 2,
          centerV: midV,
          width: w,
          height: h,
          uNorm0: (runStart - uMin) / wallW,
          uNormSpan: w / wallW,
          vNorm0: (cv0 - vMin) / wallH,
          vNormSpan: h / wallH,
        });
      }
      runStart = null;
    };

    for (let ui = 0; ui < uCuts.length - 1; ui++) {
      const cu0 = uCuts[ui];
      const cu1 = uCuts[ui + 1];
      if (cu1 - cu0 < 0.02) continue;
      const midU = (cu0 + cu1) / 2;

      const blocked = apertures.some(
        (a) => midU > a.u0 + EPS && midU < a.u1 - EPS && midV > a.v0 + EPS && midV < a.v1 - EPS
      );

      if (blocked) {
        flushRun();
      } else if (runStart === null) {
        runStart = cu0;
        runEnd = cu1;
      } else if (Math.abs(cu0 - runEnd) <= 0.021) {
        runEnd = cu1;
      } else {
        flushRun();
        runStart = cu0;
        runEnd = cu1;
      }
    }
    flushRun();
  }

  return pieces;
}

function buildWallDescriptor(
  cabin: CabinConfig,
  side: CabinWallSide,
  dims: { length: number; width: number; height: number }
) {
  const halfL = dims.length / 2;
  const halfW = dims.width / 2;
  const yaw = cabin.rotation?.[1] || 0;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  // Local coordinate frame: front (+Z), back (-Z), left (-X), right (+X)
  let localNormal: [number, number];
  let localTangent: [number, number];
  let localOrigin: [number, number];
  let uMin: number;
  let uMax: number;

  if (side === "front") {
    localNormal = [0, 1];
    localTangent = [1, 0];
    localOrigin = [0, halfW];
    uMin = -(halfL - BEAM_SIZE / 2);
    uMax = halfL - BEAM_SIZE / 2;
  } else if (side === "back") {
    localNormal = [0, -1];
    localTangent = [1, 0];
    localOrigin = [0, -halfW];
    uMin = -(halfL - BEAM_SIZE / 2);
    uMax = halfL - BEAM_SIZE / 2;
  } else if (side === "left") {
    localNormal = [-1, 0];
    localTangent = [0, 1];
    localOrigin = [-halfL, 0];
    uMin = -(halfW - BEAM_SIZE / 2);
    uMax = halfW - BEAM_SIZE / 2;
  } else {
    localNormal = [1, 0];
    localTangent = [0, 1];
    localOrigin = [halfL, 0];
    uMin = -(halfW - BEAM_SIZE / 2);
    uMax = halfW - BEAM_SIZE / 2;
  }

  const rotXZ = (lx: number, lz: number): [number, number] => [
    lx * cos + lz * sin,
    -lx * sin + lz * cos,
  ];

  const [wxOff, wzOff] = rotXZ(localOrigin[0], localOrigin[1]);
  const worldOrigin: [number, number] = [cabin.position[0] + wxOff, cabin.position[2] + wzOff];
  const worldNormal = rotXZ(localNormal[0], localNormal[1]);
  const worldTangent = rotXZ(localTangent[0], localTangent[1]);

  return { worldOrigin, worldNormal, worldTangent, uMin, uMax };
}

/**
 * Detects abutting container bays on the same story and creates an interior open-plan
 * portal span along overlapping wall lengths.
 */
function detectAbuttingPortalsForSide(
  cabin: CabinConfig,
  allCabins: CabinConfig[],
  side: CabinWallSide,
  dims: { length: number; width: number; height: number },
  dimLookup?: DimensionLookup
): WallAperture[] {
  const portals: WallAperture[] = [];
  const vMin = BEAM_SIZE;
  const vMax = dims.height - BEAM_SIZE;

  const myWall = buildWallDescriptor(cabin, side, dims);

  if (
    (side === "left" && cabin.hasPassThroughLeft) ||
    (side === "right" && cabin.hasPassThroughRight)
  ) {
    portals.push({
      id: `portal-explicit-${side}`,
      kind: "portal",
      u0: myWall.uMin + 0.12,
      u1: myWall.uMax - 0.12,
      v0: vMin,
      v1: vMax,
    });
    return portals;
  }

  const allSides: CabinWallSide[] = ["front", "back", "left", "right"];

  for (const other of allCabins) {
    if (other.id === cabin.id) continue;
    if (Math.abs((other.position?.[1] || 0) - (cabin.position?.[1] || 0)) > 0.28) continue;

    const otherDims = getCabinBoxDims(other, dimLookup);
    for (const oSide of allSides) {
      const oWall = buildWallDescriptor(other, oSide, otherDims);
      const normalDot =
        myWall.worldNormal[0] * oWall.worldNormal[0] +
        myWall.worldNormal[1] * oWall.worldNormal[1];
      // Opposite outward normals indicate abutting exterior wall faces
      if (normalDot > -0.92) continue;

      const dx = oWall.worldOrigin[0] - myWall.worldOrigin[0];
      const dz = oWall.worldOrigin[1] - myWall.worldOrigin[1];
      const planeSep = Math.abs(dx * myWall.worldNormal[0] + dz * myWall.worldNormal[1]);
      if (planeSep > 0.24) continue;

      // Project both walls' tangent intervals onto myWall.worldTangent
      const proj = (wx: number, wz: number) =>
        (wx - myWall.worldOrigin[0]) * myWall.worldTangent[0] +
        (wz - myWall.worldOrigin[1]) * myWall.worldTangent[1];

      const oStart: [number, number] = [
        oWall.worldOrigin[0] + oWall.worldTangent[0] * oWall.uMin,
        oWall.worldOrigin[1] + oWall.worldTangent[1] * oWall.uMin,
      ];
      const oEnd: [number, number] = [
        oWall.worldOrigin[0] + oWall.worldTangent[0] * oWall.uMax,
        oWall.worldOrigin[1] + oWall.worldTangent[1] * oWall.uMax,
      ];
      const p0 = proj(oStart[0], oStart[1]);
      const p1 = proj(oEnd[0], oEnd[1]);
      const ov0 = Math.max(myWall.uMin, Math.min(p0, p1));
      const ov1 = Math.min(myWall.uMax, Math.max(p0, p1));

      if (ov1 - ov0 >= 1.1) {
        portals.push({
          id: `portal-${cabin.id}-${other.id}-${side}`,
          kind: "portal",
          u0: ov0 + 0.14,
          u1: ov1 - 0.14,
          v0: vMin,
          v1: vMax,
        });
      }
    }
  }

  return portals;
}

function assignItemWallAndRect(
  pos: [number, number, number],
  rot: [number, number, number],
  itemW: number,
  itemH: number,
  dims: { length: number; width: number; height: number }
): { side: CabinWallSide; u0: number; u1: number; v0: number; v1: number } {
  const rotY = rot?.[1] || 0;
  const isEndWall = Math.abs(Math.sin(rotY)) > 0.7;
  const halfL = dims.length / 2;
  const halfW = dims.width / 2;
  const vMin = BEAM_SIZE;
  const vMax = dims.height - BEAM_SIZE;

  const trimmedW = Math.max(0.2, itemW - FRAME_OVERLAP_MARGIN * 2);
  const trimmedH = Math.max(0.2, itemH - FRAME_OVERLAP_MARGIN * 2);
  const v0 = clamp(pos[1] - trimmedH / 2, vMin, vMax);
  const v1 = clamp(pos[1] + trimmedH / 2, vMin, vMax);

  if (isEndWall) {
    const side: CabinWallSide = pos[0] < 0 ? "left" : "right";
    const uMin = -(halfW - BEAM_SIZE / 2);
    const uMax = halfW - BEAM_SIZE / 2;
    return {
      side,
      u0: clamp(pos[2] - trimmedW / 2, uMin, uMax),
      u1: clamp(pos[2] + trimmedW / 2, uMin, uMax),
      v0,
      v1,
    };
  }

  const side: CabinWallSide = pos[2] >= 0 ? "front" : "back";
  const uMin = -(halfL - BEAM_SIZE / 2);
  const uMax = halfL - BEAM_SIZE / 2;
  return {
    side,
    u0: clamp(pos[0] - trimmedW / 2, uMin, uMax),
    u1: clamp(pos[0] + trimmedW / 2, uMin, uMax),
    v0,
    v1,
  };
}

function buildApertureJambs(
  vMin: number,
  vMax: number,
  apertures: WallAperture[]
): ApertureJambPiece[] {
  const jambs: ApertureJambPiece[] = [];
  const jambThick = 0.025;

  for (const ap of apertures) {
    const w = ap.u1 - ap.u0;
    const h = ap.v1 - ap.v0;
    if (w < 0.1 || h < 0.1) continue;
    const midU = (ap.u0 + ap.u1) / 2;
    const midV = (ap.v0 + ap.v1) / 2;
    const isPortal = ap.kind === "portal";

    if (ap.v1 < vMax - 0.02) {
      jambs.push({
        key: `${ap.id}-top`,
        centerU: midU,
        centerV: ap.v1 - jambThick / 2,
        width: w,
        height: jambThick,
        isPortal,
      });
    }
    if (ap.v0 > vMin + 0.03) {
      jambs.push({
        key: `${ap.id}-bot`,
        centerU: midU,
        centerV: ap.v0 + jambThick / 2,
        width: w,
        height: jambThick,
        isPortal,
      });
    }
    jambs.push({
      key: `${ap.id}-left`,
      centerU: ap.u0 + jambThick / 2,
      centerV: midV,
      width: jambThick,
      height: h,
      isPortal,
    });
    jambs.push({
      key: `${ap.id}-right`,
      centerU: ap.u1 - jambThick / 2,
      centerV: midV,
      width: jambThick,
      height: h,
      isPortal,
    });
  }

  return jambs;
}

/**
 * Computes exact non-overlapping wall segments, window/door cutouts, and abutting
 * twin-bay pass-through openings for all 4 walls of a container module.
 */
export function computeCabinWallsWithOpenings(
  cabin: CabinConfig,
  allCabins: CabinConfig[],
  dimLookup?: DimensionLookup
): Record<CabinWallSide, WallLayoutResult> {
  const dims = getCabinBoxDims(cabin, dimLookup);
  const halfL = dims.length / 2;
  const halfW = dims.width / 2;
  const vMin = BEAM_SIZE;
  const vMax = dims.height - BEAM_SIZE;

  const aperturesBySide: Record<CabinWallSide, WallAperture[]> = {
    front: [],
    back: [],
    left: [],
    right: [],
  };

  for (const door of cabin.doors || []) {
    const { w, h } = getDoorDims(door.type, dimLookup);
    const mapped = assignItemWallAndRect(door.position, door.rotation, w, h, dims);
    if (mapped.u1 - mapped.u0 > 0.1 && mapped.v1 - mapped.v0 > 0.1) {
      aperturesBySide[mapped.side].push({
        id: door.id,
        kind: "door",
        u0: mapped.u0,
        u1: mapped.u1,
        v0: mapped.v0,
        v1: mapped.v1,
      });
    }
  }

  for (const win of cabin.windows || []) {
    const { w, h } = getWindowDims(win.type, dimLookup);
    const mapped = assignItemWallAndRect(win.position, win.rotation, w, h, dims);
    if (mapped.u1 - mapped.u0 > 0.1 && mapped.v1 - mapped.v0 > 0.1) {
      aperturesBySide[mapped.side].push({
        id: win.id,
        kind: "window",
        u0: mapped.u0,
        u1: mapped.u1,
        v0: mapped.v0,
        v1: mapped.v1,
      });
    }
  }

  const sides: CabinWallSide[] = ["front", "back", "left", "right"];
  const out = {} as Record<CabinWallSide, WallLayoutResult>;

  for (const side of sides) {
    const uMin = -(side === "front" || side === "back" ? halfL : halfW) + BEAM_SIZE / 2;
    const uMax = (side === "front" || side === "back" ? halfL : halfW) - BEAM_SIZE / 2;
    const portals = detectAbuttingPortalsForSide(cabin, allCabins, side, dims, dimLookup);
    const apertures = [...aperturesBySide[side], ...portals];
    const pieces = decomposeWallRectangles(uMin, uMax, vMin, vMax, apertures);
    const jambs = buildApertureJambs(vMin, vMax, apertures);
    out[side] = { side, uMin, uMax, vMin, vMax, apertures, pieces, jambs };
  }

  return out;
}

export function computeCabinWallsTransferable(
  cabin: CabinConfig,
  allCabins: CabinConfig[],
  dimLookup?: DimensionLookup
): ArrayBuffer {
  return packCabinWallsTransferable(computeCabinWallsWithOpenings(cabin, allCabins, dimLookup));
}

export {
  packCabinWallsTransferable,
  unpackCabinWallsTransferable,
  encodeWallLayoutBinary,
  decodeWallLayoutBinary,
};

/**
 * Builds a BoxGeometry whose UV coordinates preserve world-proportional texture
 * tiling so segmented wall strips keep aligned steel corrugations across cutouts.
 */
export function createWorldUvBoxGeometry(
  w: number,
  h: number,
  d: number,
  uNorm0: number,
  uNormSpan: number,
  vNorm0: number,
  vNormSpan: number
): THREE.BoxGeometry {
  const geom = new THREE.BoxGeometry(w, h, d);
  const uv = geom.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      uv.setXY(i, uNorm0 + u * uNormSpan, vNorm0 + v * vNormSpan);
    }
    uv.needsUpdate = true;
  }
  return geom;
}
