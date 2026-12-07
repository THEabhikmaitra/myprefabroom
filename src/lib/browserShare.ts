"use client";

import type { SceneState } from "@/types";

export interface PendingDesignDraft {
  title: string;
  description: string;
  isPublic: boolean;
  sceneData: SceneState;
  savedAt: number;
}

const PENDING_SAVE_DRAFT_KEY = "mpr_pending_save_draft_v1";
const AUTOSAVE_DRAFT_KEY = "mpr_studio_autosave_v1";
const BUYER_CONTEXT_KEY = "mpr_buyer_context_v1";
const DRAFT_MAX_AGE_MS = 30 * 60 * 1000;
const AUTOSAVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface BuyerJourneyContext {
  countryCode?: string;
  city?: string;
  postalCode?: string;
  roadWidth?: "WIDE" | "NARROW";
  placementLevel?: "GROUND" | "MID_FLOOR" | "TERRACE";
  shortlistCodes?: string[];
  quantity?: number;
  purchaseMode?: "BUY" | "LEASE";
  updatedAt: number;
}

export function saveBuyerContext(patch: Partial<BuyerJourneyContext>): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readBuyerContext() || { updatedAt: Date.now() };
    const next: BuyerJourneyContext = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    window.localStorage.setItem(BUYER_CONTEXT_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
}

export function readBuyerContext(): BuyerJourneyContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BUYER_CONTEXT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BuyerJourneyContext;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.updatedAt && Date.now() - parsed.updatedAt > AUTOSAVE_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function encodeSceneToShareParam(scene: Partial<SceneState>): string | null {
  try {
    const compactPayload = {
      e: scene.environment || "forest",
      n: scene.dayNight === "night" ? 1 : 0,
      c: Array.isArray(scene.cabins) ? scene.cabins : [],
      q: Array.isArray(scene.equipment) ? scene.equipment : [],
    };
    const json = JSON.stringify(compactPayload);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch {
    return null;
  }
}

export function decodeSceneFromShareParam(token?: string | null): Partial<SceneState> | null {
  if (!token || token.length > 32000) return null;
  try {
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || !Array.isArray(parsed.c)) return null;
    return {
      environment: parsed.e || "forest",
      dayNight: parsed.n === 1 ? "night" : "day",
      cabins: parsed.c,
      equipment: Array.isArray(parsed.q) ? parsed.q : [],
    };
  } catch {
    return null;
  }
}

export function buildWhatsAppBomUrl(opts: {
  title: string;
  totalFormatted: string;
  itemCount: number;
  shareUrl?: string;
}): string {
  const lines = [
    `MyPrefabRoom Spec: ${opts.title}`,
    `Est. Landed Price: ${opts.totalFormatted} (${opts.itemCount} items)`,
    opts.shareUrl ? `View 3D & BOM: ${opts.shareUrl}` : "",
  ].filter(Boolean);
  return `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function saveAutosaveDraft(sceneData: SceneState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      AUTOSAVE_DRAFT_KEY,
      JSON.stringify({ sceneData, savedAt: Date.now() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function readAutosaveDraft(): SceneState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { sceneData?: SceneState; savedAt?: number };
    if (!parsed?.sceneData || !Array.isArray(parsed.sceneData.cabins)) return null;
    if (parsed.savedAt && Date.now() - parsed.savedAt > AUTOSAVE_MAX_AGE_MS) return null;
    return parsed.sceneData;
  } catch {
    return null;
  }
}

export function clearAutosaveDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(AUTOSAVE_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function savePendingDesignDraft(draft: Omit<PendingDesignDraft, "savedAt">): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PendingDesignDraft = { ...draft, savedAt: Date.now() };
    window.sessionStorage.setItem(PENDING_SAVE_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / private mode restrictions
  }
}

export function consumePendingDesignDraft(): PendingDesignDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_SAVE_DRAFT_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_SAVE_DRAFT_KEY);
    const parsed = JSON.parse(raw) as PendingDesignDraft;
    if (!parsed || typeof parsed !== "object" || !parsed.sceneData) return null;
    if (parsed.savedAt && Date.now() - parsed.savedAt > DRAFT_MAX_AGE_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingDesignDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_SAVE_DRAFT_KEY);
  } catch {
    // Ignore
  }
}

export function captureCompressedCanvasSnapshot(
  maxWidth = 960,
  maxHeight = 540,
  quality = 0.82
): string | null {
  if (typeof document === "undefined") return null;
  try {
    const canvasEl = document.querySelector("canvas");
    if (!canvasEl || canvasEl.width === 0 || canvasEl.height === 0) return null;

    const scale = Math.min(1, maxWidth / canvasEl.width, maxHeight / canvasEl.height);
    const targetWidth = Math.max(1, Math.round(canvasEl.width * scale));
    const targetHeight = Math.max(1, Math.round(canvasEl.height * scale));

    const offscreen = document.createElement("canvas");
    offscreen.width = targetWidth;
    offscreen.height = targetHeight;
    const ctx = offscreen.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(canvasEl, 0, 0, targetWidth, targetHeight);

    const dataUrl = offscreen.toDataURL("image/jpeg", quality);
    return dataUrl.startsWith("data:image/") ? dataUrl : null;
  } catch {
    return null;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text || typeof window === "undefined") return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below when Clipboard API is blocked or non-HTTPS
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export type DesignTelemetryAction =
  | "increment_view"
  | "increment_share"
  | "increment_remix"
  | "increment_quote";

export interface DesignTelemetryResult {
  id: string;
  slug: string;
  viewCount: number;
  shareCount: number;
  remixCount: number;
  quoteCount?: number;
}

/** Increment view, share, or remix counter for a public design using keepalive fetch. */
export async function trackDesignTelemetry(
  slug: string,
  action: DesignTelemetryAction
): Promise<DesignTelemetryResult | null> {
  if (!slug || typeof window === "undefined") return null;
  try {
    const res = await fetch(`/api/designs/${encodeURIComponent(slug)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
      keepalive: true,
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const updated = data?.design as DesignTelemetryResult | undefined;
    if (updated) {
      window.dispatchEvent(
        new CustomEvent("myprefabroom:design-telemetry", { detail: updated })
      );
      return updated;
    }
    return null;
  } catch {
    return null;
  }
}
