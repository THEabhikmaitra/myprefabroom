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
const DRAFT_MAX_AGE_MS = 30 * 60 * 1000;
const AUTOSAVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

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

export type DesignTelemetryAction = "increment_view" | "increment_share" | "increment_remix";

export interface DesignTelemetryResult {
  id: string;
  slug: string;
  viewCount: number;
  shareCount: number;
  remixCount: number;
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
