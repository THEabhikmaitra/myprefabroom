import type { CabinConfig, EnvironmentType, EquipmentConfig } from "@/types";
import { deflateRawBytes, hasNativeDeflateRaw, inflateRawBytes } from "./binary/compressionCodec";

export interface CompactArScene {
  environment?: EnvironmentType;
  dayNight?: "day" | "night";
  cabins: CabinConfig[];
  equipment: EquipmentConfig[];
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const SBE_MAGIC = 0x53; // 'S'
const SBE_VER_RAW = 0x02;
const SBE_VER_DEFLATE = 0x03;

const ENV_DICT: string[] = ["forest", "urban", "desert", "beach", "coastal", "rooftop", "terrace", "mountain"];
const CABIN_TYPE_DICT: string[] = ["CABIN_20FT", "CABIN_40FT", "CABIN_10FT", "CABIN_CUSTOM"];
const FINISH_DICT: string[] = [
  "WALL_SAND",
  "FINISH_DESERT_BEIGE",
  "FINISH_FOREST_OLIVE",
  "FINISH_OCEAN_CYBER",
  "FINISH_BATTLESHIP_GREY",
  "SAND_CREAM",
  "SLATE_GREY",
];
const DOOR_TYPE_DICT: string[] = ["DOOR_SLIDING_GLASS", "DOOR_STEEL_PANEL", "DOOR_FRENCH", "DOOR_FLUSH"];
const WIN_TYPE_DICT: string[] = ["WINDOW_PANORAMIC", "WINDOW_STANDARD", "WINDOW_CASEMENT", "WINDOW_LOUVER"];
const GLASS_DICT: string[] = [
  "GLASS_CLEAR_SG",
  "GLASS_TINTED_BLACK",
  "GLASS_TINTED_BLUE",
  "GLASS_BRONZE_AIS",
  "GLASS_FROSTED_AIS",
];
const FRAME_DICT: string[] = [
  "FRAME_ALUM_CHARCOAL",
  "FRAME_ALUM_WHITE",
  "FRAME_UPVC_WHITE",
  "FRAME_STEEL_TATA",
];
const ZONE_DICT: string[] = [
  "FLOOR_INTERIOR",
  "WALL_INTERIOR",
  "WALL_EXTERIOR",
  "ROOF_TOP",
  "STAIRS_EXTERNAL",
  "PERIMETER_EDGE",
];
const EQUIP_DICT: string[] = [
  "DESK_SET_OFFICE",
  "AC_SPLIT_INVERTER",
  "SOLAR_KIT_3KW",
  "SOLAR_PANEL_KIT",
  "WASHROOM_POD",
  "BED_MODULAR",
  "SOFA_COMPACT",
  "KITCHENETTE_UNIT",
  "WORKSTATION_DUAL",
];

function toBase64Url(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(padded, "base64"));
  }
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

class SbeSceneWriter {
  private buf: Uint8Array;
  private view: DataView;
  private pos = 0;
  private strings: string[] = [];
  private stringIdx = new Map<string, number>();

  constructor(cap = 256) {
    this.buf = new Uint8Array(cap);
    this.view = new DataView(this.buf.buffer);
  }

  private ensure(extra: number): void {
    if (this.pos + extra <= this.buf.length) return;
    let len = this.buf.length * 2;
    while (len < this.pos + extra) len *= 2;
    const next = new Uint8Array(len);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
    this.view = new DataView(this.buf.buffer);
  }

  u8(v: number): void {
    this.ensure(1);
    this.buf[this.pos++] = v & 0xff;
  }

  i8(v: number): void {
    this.ensure(1);
    this.view.setInt8(this.pos++, v);
  }

  u16(v: number): void {
    this.ensure(2);
    this.view.setUint16(this.pos, v, true);
    this.pos += 2;
  }

  i16(v: number): void {
    this.ensure(2);
    this.view.setInt16(this.pos, v, true);
    this.pos += 2;
  }

  f32(v: number): void {
    this.ensure(4);
    this.view.setFloat32(this.pos, v, true);
    this.pos += 4;
  }

  internStr(s: string | undefined | null): void {
    const clean = String(s || "");
    if (!clean) {
      this.u8(254); // empty string sentinel
      return;
    }
    let idx = this.stringIdx.get(clean);
    if (idx === undefined) {
      idx = this.strings.length;
      this.strings.push(clean);
      this.stringIdx.set(clean, idx);
    }
    if (idx < 254) {
      this.u8(idx);
    } else {
      this.u8(255);
      this.u16(idx);
    }
  }

  enumOrStr(val: string | undefined | null, dict: string[]): void {
    const s = String(val || "");
    const idx = dict.indexOf(s);
    if (idx >= 0 && idx < 254) {
      this.u8(idx);
    } else {
      this.u8(255);
      this.internStr(s);
    }
  }

  vec3Pair(pos: number[] = [0, 0, 0], rot: number[] = [0, 0, 0]): void {
    const vals = [pos[0] || 0, pos[1] || 0, pos[2] || 0, rot[0] || 0, rot[1] || 0, rot[2] || 0];
    const fitsI16 = vals.every((n) => Number.isFinite(n) && Math.abs(n) <= 320);
    if (fitsI16) {
      this.u8(0);
      for (const v of vals) this.i16(Math.round(v * 100));
    } else {
      this.u8(1);
      for (const v of vals) this.f32(v);
    }
  }

  finish(): Uint8Array {
    // Append deduplicated varString table at packet tail
    this.u16(this.strings.length);
    for (const s of this.strings) {
      const b = textEncoder.encode(s);
      this.u16(b.length);
      this.ensure(b.length);
      this.buf.set(b, this.pos);
      this.pos += b.length;
    }
    return this.buf.slice(0, this.pos);
  }
}

class SbeSceneReader {
  private view: DataView;
  private pos = 0;
  private strings: string[] = [];

  constructor(private bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  loadStringsTailFrom(tailOffset: number): void {
    const saved = this.pos;
    this.pos = tailOffset;
    const count = this.u16();
    this.strings = new Array(count);
    for (let i = 0; i < count; i++) {
      const len = this.u16();
      this.strings[i] = textDecoder.decode(this.bytes.subarray(this.pos, this.pos + len));
      this.pos += len;
    }
    this.pos = saved;
  }

  u8(): number {
    return this.bytes[this.pos++];
  }

  i8(): number {
    return this.view.getInt8(this.pos++);
  }

  u16(): number {
    const v = this.view.getUint16(this.pos, true);
    this.pos += 2;
    return v;
  }

  i16(): number {
    const v = this.view.getInt16(this.pos, true);
    this.pos += 2;
    return v;
  }

  f32(): number {
    const v = this.view.getFloat32(this.pos, true);
    this.pos += 4;
    return v;
  }

  peekOffset(): number {
    return this.pos;
  }

  setOffset(off: number): void {
    this.pos = off;
  }

  skipVec3Pair(): void {
    const mode = this.u8();
    this.pos += mode === 0 ? 12 : 24;
  }

  vec3Pair(): { pos: [number, number, number]; rot: [number, number, number] } {
    const mode = this.u8();
    if (mode === 0) {
      return {
        pos: [this.i16() / 100, this.i16() / 100, this.i16() / 100],
        rot: [this.i16() / 100, this.i16() / 100, this.i16() / 100],
      };
    }
    return {
      pos: [r2(this.f32()), r2(this.f32()), r2(this.f32())],
      rot: [r2(this.f32()), r2(this.f32()), r2(this.f32())],
    };
  }

  skipStrRef(): void {
    const tag = this.u8();
    if (tag === 255) this.pos += 2;
  }

  readStrRef(): string {
    const tag = this.u8();
    if (tag === 254) return "";
    if (tag === 255) {
      const idx = this.u16();
      return this.strings[idx] ?? "";
    }
    return this.strings[tag] ?? "";
  }

  skipEnumOrStr(): void {
    const tag = this.u8();
    if (tag === 255) this.skipStrRef();
  }

  readEnumOrStr(dict: string[]): string {
    const tag = this.u8();
    if (tag === 255) return this.readStrRef();
    return dict[tag] ?? dict[0];
  }
}

/** Encodes scene into compact SBE binary (ver=2) with dictionary-interned enums & 2cm fixed-point vectors. */
export function encodeSceneSbeBinary(scene: CompactArScene): Uint8Array {
  const cabins = scene.cabins || [];
  const equipment = scene.equipment || [];
  const w = new SbeSceneWriter(256);

  // 8-byte fixed SBE Header
  w.u8(SBE_MAGIC);
  w.u8(SBE_VER_RAW);
  w.enumOrStr(scene.environment || "forest", ENV_DICT);
  w.u8(scene.dayNight === "night" ? 1 : 0);
  w.u16(cabins.length);
  w.u16(equipment.length);

  for (const c of cabins) {
    w.internStr(c.id);
    w.enumOrStr(c.type || "CABIN_20FT", CABIN_TYPE_DICT);
    w.enumOrStr(c.wallFinish || "WALL_SAND", FINISH_DICT);
    w.i8(Number(c.tier) || 0);
    w.vec3Pair(c.position, c.rotation);

    const doors = c.doors || [];
    const windows = c.windows || [];
    w.u8(doors.length);
    w.u8(windows.length);

    for (const d of doors) {
      w.internStr(d.id);
      w.enumOrStr(d.type || "DOOR_SLIDING_GLASS", DOOR_TYPE_DICT);
      w.enumOrStr(d.glassType || "GLASS_CLEAR_SG", GLASS_DICT);
      w.enumOrStr(d.frameMaterial || "FRAME_ALUM_CHARCOAL", FRAME_DICT);
      w.vec3Pair(d.position, d.rotation);
    }
    for (const wi of windows) {
      w.internStr(wi.id);
      w.enumOrStr(wi.type || "WINDOW_PANORAMIC", WIN_TYPE_DICT);
      w.enumOrStr(wi.glassType || "GLASS_CLEAR_SG", GLASS_DICT);
      w.enumOrStr(wi.frameMaterial || "FRAME_ALUM_CHARCOAL", FRAME_DICT);
      w.vec3Pair(wi.position, wi.rotation);
    }
  }

  for (const eq of equipment) {
    w.internStr(eq.id);
    w.enumOrStr(eq.type || "DESK_SET_OFFICE", EQUIP_DICT);
    w.internStr(eq.parentCabinId);
    w.enumOrStr(eq.mountZone || "FLOOR_INTERIOR", ZONE_DICT);
    w.internStr(eq.brand);
    w.internStr(eq.capacity);
    w.internStr(eq.finish);
    w.vec3Pair(eq.position, eq.rotation);
  }

  return w.finish();
}

export function decodeSceneSbeBinary(bytes: Uint8Array): CompactArScene | null {
  try {
    if (bytes.byteLength < 10 || bytes[0] !== SBE_MAGIC || bytes[1] !== SBE_VER_RAW) {
      return null;
    }
    const r = new SbeSceneReader(bytes);
    r.u8();
    r.u8();
    // Skip through header+body to locate string table tail cleanly in single pass, then rewind to body
    const envPos = r.peekOffset();
    r.skipEnumOrStr();
    r.u8(); // dayNight
    const cabinCount = r.u16();
    const equipCount = r.u16();

    for (let ci = 0; ci < cabinCount; ci++) {
      r.skipStrRef();
      r.skipEnumOrStr();
      r.skipEnumOrStr();
      r.i8();
      r.skipVec3Pair();
      const dCount = r.u8();
      const wCount = r.u8();
      for (let i = 0; i < dCount + wCount; i++) {
        r.skipStrRef();
        r.skipEnumOrStr();
        r.skipEnumOrStr();
        r.skipEnumOrStr();
        r.skipVec3Pair();
      }
    }
    for (let ei = 0; ei < equipCount; ei++) {
      r.skipStrRef();
      r.skipEnumOrStr();
      r.skipStrRef();
      r.skipEnumOrStr();
      r.skipStrRef();
      r.skipStrRef();
      r.skipStrRef();
      r.skipVec3Pair();
    }

    r.loadStringsTailFrom(r.peekOffset());
    r.setOffset(envPos);

    const environment = r.readEnumOrStr(ENV_DICT) as EnvironmentType;
    const dayNight = r.u8() === 1 ? "night" : "day";
    r.u16(); // cabinCount
    r.u16(); // equipCount

    const cabins: CabinConfig[] = [];
    for (let ci = 0; ci < cabinCount; ci++) {
      const id = r.readStrRef() || `cab-${ci}`;
      const type = r.readEnumOrStr(CABIN_TYPE_DICT);
      const wallFinish = r.readEnumOrStr(FINISH_DICT);
      const tier = r.i8();
      const vec = r.vec3Pair();
      const dCount = r.u8();
      const wCount = r.u8();

      const doors = [];
      for (let i = 0; i < dCount; i++) {
        const dId = r.readStrRef() || `door-${i}`;
        const dType = r.readEnumOrStr(DOOR_TYPE_DICT);
        const glassType = r.readEnumOrStr(GLASS_DICT);
        const frameMaterial = r.readEnumOrStr(FRAME_DICT);
        const dv = r.vec3Pair();
        doors.push({ id: dId, type: dType, position: dv.pos, rotation: dv.rot, glassType, frameMaterial });
      }

      const windows = [];
      for (let i = 0; i < wCount; i++) {
        const wId = r.readStrRef() || `win-${i}`;
        const wType = r.readEnumOrStr(WIN_TYPE_DICT);
        const glassType = r.readEnumOrStr(GLASS_DICT);
        const frameMaterial = r.readEnumOrStr(FRAME_DICT);
        const wv = r.vec3Pair();
        windows.push({ id: wId, type: wType, position: wv.pos, rotation: wv.rot, glassType, frameMaterial });
      }

      cabins.push({
        id,
        type,
        position: vec.pos,
        rotation: vec.rot,
        wallFinish,
        tier,
        doors,
        windows,
      } as CabinConfig);
    }

    const equipment: EquipmentConfig[] = [];
    for (let ei = 0; ei < equipCount; ei++) {
      const id = r.readStrRef() || `eq-${ei}`;
      const type = r.readEnumOrStr(EQUIP_DICT);
      const parentCabinId = r.readStrRef() || undefined;
      const mountZone = r.readEnumOrStr(ZONE_DICT) as EquipmentConfig["mountZone"];
      const brand = r.readStrRef() || "";
      const capacity = r.readStrRef() || undefined;
      const finish = r.readStrRef() || undefined;
      const ev = r.vec3Pair();
      equipment.push({
        id,
        type,
        position: ev.pos,
        rotation: ev.rot,
        parentCabinId,
        mountZone,
        brand,
        capacity,
        finish,
      });
    }

    return { environment, dayNight, cabins, equipment };
  } catch {
    return null;
  }
}

/** Encodes active 3D layout into SBE v2 compact Base64URL token (~65-75% smaller than v1 JSON). */
export function encodeSceneForQr(scene: CompactArScene): string {
  return toBase64Url(encodeSceneSbeBinary(scene));
}

/** Async deflate-raw wrapped SBE (v3) for extra-large multi-module scenes (picks smaller of v2 vs v3). */
export async function encodeSceneForQrCompressed(scene: CompactArScene): Promise<string> {
  const sbeRaw = encodeSceneSbeBinary(scene);
  if (!hasNativeDeflateRaw()) return toBase64Url(sbeRaw);
  try {
    const zipped = await deflateRawBytes(sbeRaw);
    if (zipped.length + 2 < sbeRaw.length) {
      const wrapped = new Uint8Array(2 + zipped.length);
      wrapped[0] = SBE_MAGIC;
      wrapped[1] = SBE_VER_DEFLATE;
      wrapped.set(zipped, 2);
      return toBase64Url(wrapped);
    }
  } catch {
    // fallback cleanly to raw SBE v2
  }
  return toBase64Url(sbeRaw);
}

function decodeLegacyJsonScene(bytes: Uint8Array): CompactArScene | null {
  const json = textDecoder.decode(bytes);
  const parsed = JSON.parse(json);

  if (parsed && Array.isArray(parsed.cabins)) {
    return {
      environment: parsed.environment || "forest",
      dayNight: parsed.dayNight === "night" ? "night" : "day",
      cabins: parsed.cabins,
      equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
    };
  }

  if (!parsed || !Array.isArray(parsed.c)) return null;

  return {
    environment: (parsed.e as EnvironmentType) || "forest",
    dayNight: parsed.n === 1 ? "night" : "day",
    cabins: parsed.c.map((c: any) => ({
      id: String(c.i || `cab-${Math.random().toString(36).slice(2, 7)}`),
      type: String(c.t || "CABIN_20FT"),
      position: Array.isArray(c.p) ? (c.p as [number, number, number]) : [0, 0, 0],
      rotation: Array.isArray(c.r) ? (c.r as [number, number, number]) : [0, 0, 0],
      wallFinish: String(c.w || "WALL_SAND"),
      tier: Number(c.ti) || 0,
      doors: Array.isArray(c.d)
        ? c.d.map((d: any) => ({
            id: String(d.i || `door-${Math.random().toString(36).slice(2, 7)}`),
            type: String(d.t || "DOOR_SLIDING_GLASS"),
            position: Array.isArray(d.p) ? d.p : [0, 1.08, 1.2],
            rotation: Array.isArray(d.r) ? d.r : [0, 0, 0],
            glassType: String(d.g || "GLASS_CLEAR_SG"),
            frameMaterial: String(d.f || "FRAME_ALUM_CHARCOAL"),
          }))
        : [],
      windows: Array.isArray(c.wi)
        ? c.wi.map((w: any) => ({
            id: String(w.i || `win-${Math.random().toString(36).slice(2, 7)}`),
            type: String(w.t || "WINDOW_PANORAMIC"),
            position: Array.isArray(w.p) ? w.p : [0, 1.4, -1.2],
            rotation: Array.isArray(w.r) ? w.r : [0, 0, 0],
            glassType: String(w.g || "GLASS_CLEAR_SG"),
            frameMaterial: String(w.f || "FRAME_ALUM_CHARCOAL"),
          }))
        : [],
    })),
    equipment: Array.isArray(parsed.eq)
      ? parsed.eq.map((eq: any) => ({
          id: String(eq.i || `eq-${Math.random().toString(36).slice(2, 7)}`),
          type: String(eq.t || "DESK_SET_OFFICE"),
          position: Array.isArray(eq.p) ? eq.p : [0, 0.08, 0],
          rotation: Array.isArray(eq.r) ? eq.r : [0, 0, 0],
          parentCabinId: eq.pc ? String(eq.pc) : undefined,
          mountZone: eq.mz || "FLOOR_INTERIOR",
          brand: eq.b ? String(eq.b) : "",
          capacity: eq.ca || undefined,
          finish: eq.fi || undefined,
        }))
      : [],
  };
}

/** Parses SBE v2 binary OR legacy v1 JSON QR payload seamlessly. */
export function decodeSceneFromQr(input: string): CompactArScene | null {
  try {
    const clean = input.trim().replace(/^#?s=/, "");
    if (!clean) return null;
    const bytes = fromBase64Url(clean);
    if (bytes.length >= 2 && bytes[0] === SBE_MAGIC && bytes[1] === SBE_VER_RAW) {
      return decodeSceneSbeBinary(bytes);
    }
    return decodeLegacyJsonScene(bytes);
  } catch {
    return null;
  }
}

/** Async decoder supporting SBE v3 deflate-raw, SBE v2 raw binary, and legacy v1 JSON. */
export async function decodeSceneFromQrAsync(input: string): Promise<CompactArScene | null> {
  try {
    const clean = input.trim().replace(/^#?s=/, "");
    if (!clean) return null;
    const bytes = fromBase64Url(clean);
    if (bytes.length >= 2 && bytes[0] === SBE_MAGIC && bytes[1] === SBE_VER_DEFLATE) {
      const inner = await inflateRawBytes(bytes.subarray(2));
      return decodeSceneSbeBinary(inner);
    }
    if (bytes.length >= 2 && bytes[0] === SBE_MAGIC && bytes[1] === SBE_VER_RAW) {
      return decodeSceneSbeBinary(bytes);
    }
    return decodeLegacyJsonScene(bytes);
  } catch {
    return null;
  }
}

export const MAX_INLINE_QR_URL_CHARS = 1850;

export function buildArShareTarget(params: {
  origin: string;
  savedSlug?: string | null;
  scene?: CompactArScene;
}): { url: string; mode: "slug" | "inline" | "fallback" } {
  const cleanOrigin = params.origin.replace(/\/$/, "");
  if (params.savedSlug) {
    return {
      url: `${cleanOrigin}/design/${encodeURIComponent(params.savedSlug)}?ar=1`,
      mode: "slug",
    };
  }
  if (params.scene && params.scene.cabins.length > 0) {
    const token = encodeSceneForQr(params.scene);
    const inlineUrl = `${cleanOrigin}/ar#s=${token}`;
    if (inlineUrl.length <= MAX_INLINE_QR_URL_CHARS) {
      return { url: inlineUrl, mode: "inline" };
    }
  }
  return { url: `${cleanOrigin}/ar`, mode: "fallback" };
}
