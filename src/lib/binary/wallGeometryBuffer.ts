/**
 * Zero-copy / Transferable binary layout buffer (FlatBuffer-style packed Float32Array)
 * for WallLayoutResult so WebWorkers and 3D canvas builders transfer wall cuts
 * without structured-cloning nested JS objects.
 */

import type {
  ApertureJambPiece,
  CabinWallSide,
  WallAperture,
  WallLayoutResult,
  WallPanelPiece,
} from "../cabinWallGeometry";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const WALL_MAGIC = 0x57414c4c; // "WALL"
const SIDE_TO_ID: Record<CabinWallSide, number> = { front: 0, back: 1, left: 2, right: 3 };
const ID_TO_SIDE: CabinWallSide[] = ["front", "back", "left", "right"];
const KIND_TO_ID: Record<WallAperture["kind"], number> = { door: 0, window: 1, portal: 2 };
const ID_TO_KIND: WallAperture["kind"][] = ["door", "window", "portal"];

const WALL_HDR_BYTES = 28;
const PIECE_STRIDE_FLOATS = 12;
const APERTURE_STRIDE_FLOATS = 5;
const JAMB_STRIDE_FLOATS = 5;

export function encodeWallLayoutBinary(layout: WallLayoutResult): ArrayBuffer {
  const apertures = layout.apertures || [];
  const pieces = layout.pieces || [];
  const jambs = layout.jambs || [];

  const strEntries: Uint8Array[] = [];
  let strBytes = 0;
  for (const ap of apertures) {
    const b = textEncoder.encode(ap.id);
    strEntries.push(b);
    strBytes += 2 + b.length;
  }
  for (const j of jambs) {
    const b = textEncoder.encode(j.key);
    strEntries.push(b);
    strBytes += 2 + b.length;
  }

  const floatCount =
    apertures.length * APERTURE_STRIDE_FLOATS +
    pieces.length * PIECE_STRIDE_FLOATS +
    jambs.length * JAMB_STRIDE_FLOATS;
  const totalBytes = WALL_HDR_BYTES + floatCount * 4 + strBytes;

  const buf = new ArrayBuffer(totalBytes);
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);

  dv.setUint32(0, WALL_MAGIC, true);
  u8[4] = 1; // version
  u8[5] = SIDE_TO_ID[layout.side] ?? 0;
  dv.setUint16(6, apertures.length, true);
  dv.setUint16(8, pieces.length, true);
  dv.setUint16(10, jambs.length, true);
  dv.setFloat32(12, layout.uMin, true);
  dv.setFloat32(16, layout.uMax, true);
  dv.setFloat32(20, layout.vMin, true);
  dv.setFloat32(24, layout.vMax, true);

  const floats = new Float32Array(buf, WALL_HDR_BYTES, floatCount);
  let f = 0;
  for (const ap of apertures) {
    floats[f++] = KIND_TO_ID[ap.kind] ?? 1;
    floats[f++] = ap.u0;
    floats[f++] = ap.u1;
    floats[f++] = ap.v0;
    floats[f++] = ap.v1;
  }
  for (const p of pieces) {
    floats[f++] = p.u0;
    floats[f++] = p.u1;
    floats[f++] = p.v0;
    floats[f++] = p.v1;
    floats[f++] = p.centerU;
    floats[f++] = p.centerV;
    floats[f++] = p.width;
    floats[f++] = p.height;
    floats[f++] = p.uNorm0;
    floats[f++] = p.uNormSpan;
    floats[f++] = p.vNorm0;
    floats[f++] = p.vNormSpan;
  }
  for (const j of jambs) {
    floats[f++] = j.isPortal ? 1 : 0;
    floats[f++] = j.centerU;
    floats[f++] = j.centerV;
    floats[f++] = j.width;
    floats[f++] = j.height;
  }

  let sOff = WALL_HDR_BYTES + floatCount * 4;
  for (const b of strEntries) {
    dv.setUint16(sOff, b.length, true);
    sOff += 2;
    u8.set(b, sOff);
    sOff += b.length;
  }

  return buf;
}

export function decodeWallLayoutBinary(buf: ArrayBuffer): WallLayoutResult {
  if (buf.byteLength < WALL_HDR_BYTES) throw new Error("Invalid WallLayout binary header");
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  if (dv.getUint32(0, true) !== WALL_MAGIC) throw new Error("Bad WallLayout magic");

  const side = ID_TO_SIDE[u8[5]] || "front";
  const apCount = dv.getUint16(6, true);
  const pieceCount = dv.getUint16(8, true);
  const jambCount = dv.getUint16(10, true);
  const uMin = dv.getFloat32(12, true);
  const uMax = dv.getFloat32(16, true);
  const vMin = dv.getFloat32(20, true);
  const vMax = dv.getFloat32(24, true);

  const floatCount =
    apCount * APERTURE_STRIDE_FLOATS + pieceCount * PIECE_STRIDE_FLOATS + jambCount * JAMB_STRIDE_FLOATS;
  const floats = new Float32Array(buf, WALL_HDR_BYTES, floatCount);

  let sOff = WALL_HDR_BYTES + floatCount * 4;
  const readStr = (): string => {
    const len = dv.getUint16(sOff, true);
    sOff += 2;
    const s = textDecoder.decode(u8.subarray(sOff, sOff + len));
    sOff += len;
    return s;
  };

  let f = 0;
  const apRaw: Array<Omit<WallAperture, "id">> = [];
  for (let i = 0; i < apCount; i++) {
    apRaw.push({
      kind: ID_TO_KIND[Math.round(floats[f++])] || "window",
      u0: floats[f++],
      u1: floats[f++],
      v0: floats[f++],
      v1: floats[f++],
    });
  }

  const pieces: WallPanelPiece[] = [];
  for (let i = 0; i < pieceCount; i++) {
    pieces.push({
      u0: floats[f++],
      u1: floats[f++],
      v0: floats[f++],
      v1: floats[f++],
      centerU: floats[f++],
      centerV: floats[f++],
      width: floats[f++],
      height: floats[f++],
      uNorm0: floats[f++],
      uNormSpan: floats[f++],
      vNorm0: floats[f++],
      vNormSpan: floats[f++],
    });
  }

  const jambRaw: Array<Omit<ApertureJambPiece, "key">> = [];
  for (let i = 0; i < jambCount; i++) {
    jambRaw.push({
      isPortal: floats[f++] > 0.5,
      centerU: floats[f++],
      centerV: floats[f++],
      width: floats[f++],
      height: floats[f++],
    });
  }

  const apertures: WallAperture[] = apRaw.map((a) => ({ id: readStr(), ...a }));
  const jambs: ApertureJambPiece[] = jambRaw.map((j) => ({ key: readStr(), ...j }));

  return { side, uMin, uMax, vMin, vMax, apertures, pieces, jambs };
}

/** Packs all 4 cabin walls into a single Transferable ArrayBuffer for WebWorker messaging. */
export function packCabinWallsTransferable(
  layouts: Record<CabinWallSide, WallLayoutResult>
): ArrayBuffer {
  const parts = ID_TO_SIDE.map((side) => new Uint8Array(encodeWallLayoutBinary(layouts[side])));
  const totalBytes = 4 + parts.reduce((acc, p) => acc + 4 + p.length, 0);
  const out = new ArrayBuffer(totalBytes);
  const dv = new DataView(out);
  const u8 = new Uint8Array(out);
  dv.setUint32(0, WALL_MAGIC, true);
  let pos = 4;
  for (const p of parts) {
    dv.setUint32(pos, p.length, true);
    pos += 4;
    u8.set(p, pos);
    pos += p.length;
  }
  return out;
}

export function unpackCabinWallsTransferable(buf: ArrayBuffer): Record<CabinWallSide, WallLayoutResult> {
  const dv = new DataView(buf);
  const u8 = new Uint8Array(buf);
  if (dv.getUint32(0, true) !== WALL_MAGIC) throw new Error("Invalid packed cabin walls buffer");
  let pos = 4;
  const result = {} as Record<CabinWallSide, WallLayoutResult>;
  for (const side of ID_TO_SIDE) {
    const len = dv.getUint32(pos, true);
    pos += 4;
    const slice = u8.slice(pos, pos + len).buffer;
    pos += len;
    result[side] = decodeWallLayoutBinary(slice);
  }
  return result;
}
