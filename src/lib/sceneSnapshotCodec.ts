import { CompactArScene, decodeSceneFromQr, encodeSceneForQr } from "./arSceneCodec";
import { decodeCbor, encodeCbor } from "./binary/cborCodec";

/**
 * Compact snapshot envelope helpers for DesignVersion `sceneJson` / `bomJson` columns.
 * Supports reading legacy JSON seamlessly alongside compact `sbe2:` and `cbor:` prefixes.
 */

export function encodeSceneSnapshotCompact(scene: CompactArScene): string {
  return `sbe2:${encodeSceneForQr(scene)}`;
}

export function decodeSceneSnapshot<T = any>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as T;
  const s = String(raw).trim();
  if (!s) return null;
  if (s.startsWith("sbe2:")) {
    return decodeSceneFromQr(s.slice(5)) as unknown as T;
  }
  try {
    return JSON.parse(s) as T;
  } catch {
    return decodeSceneFromQr(s) as unknown as T;
  }
}

export function encodeBomSnapshotCompact(bom: unknown): string {
  const bytes = encodeCbor(bom);
  const b64 =
    typeof Buffer !== "undefined"
      ? Buffer.from(bytes).toString("base64")
      : btoa(String.fromCharCode(...Array.from(bytes)));
  return `cbor:${b64}`;
}

export function decodeBomSnapshot<T = any>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === "object") return raw as T;
  const s = String(raw).trim();
  if (!s) return null;
  if (s.startsWith("cbor:")) {
    const b64 = s.slice(5);
    const bytes =
      typeof Buffer !== "undefined"
        ? new Uint8Array(Buffer.from(b64, "base64"))
        : Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return decodeCbor<T>(bytes);
  }
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}
