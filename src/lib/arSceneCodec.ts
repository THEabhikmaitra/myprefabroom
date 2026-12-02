import type { CabinConfig, EnvironmentType, EquipmentConfig } from "@/types";

export interface CompactArScene {
  environment?: EnvironmentType;
  dayNight?: "day" | "night";
  cabins: CabinConfig[];
  equipment: EquipmentConfig[];
}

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

/** Encodes active 3D layout into a compact URL-safe token for login-free QR AR sharing. */
export function encodeSceneForQr(scene: CompactArScene): string {
  const minimal = {
    v: 1,
    e: scene.environment || "forest",
    n: scene.dayNight === "night" ? 1 : 0,
    c: (scene.cabins || []).map((c) => ({
      i: c.id,
      t: c.type,
      p: c.position.map(r2),
      r: c.rotation.map(r2),
      w: c.wallFinish,
      ti: c.tier,
      d: (c.doors || []).map((d) => ({
        i: d.id,
        t: d.type,
        p: d.position.map(r2),
        r: d.rotation.map(r2),
        g: d.glassType,
        f: d.frameMaterial,
      })),
      wi: (c.windows || []).map((w) => ({
        i: w.id,
        t: w.type,
        p: w.position.map(r2),
        r: w.rotation.map(r2),
        g: w.glassType,
        f: w.frameMaterial,
      })),
    })),
    eq: (scene.equipment || []).map((eq) => ({
      i: eq.id,
      t: eq.type,
      p: eq.position.map(r2),
      r: eq.rotation.map(r2),
      pc: eq.parentCabinId,
      mz: eq.mountZone,
      b: eq.brand,
      ca: eq.capacity,
      fi: eq.finish,
    })),
  };

  const json = JSON.stringify(minimal);
  const bytes = new TextEncoder().encode(json);
  return toBase64Url(bytes);
}

/** Parses a compact QR scene payload token back into cabins + equipment. */
export function decodeSceneFromQr(input: string): CompactArScene | null {
  try {
    const clean = input.trim().replace(/^#?s=/, "");
    if (!clean) return null;
    const bytes = fromBase64Url(clean);
    const json = new TextDecoder().decode(bytes);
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
