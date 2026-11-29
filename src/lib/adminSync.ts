import fs from "fs";
import path from "path";
import crypto from "crypto";
import { isLocalSeoEngineAllowed } from "./seoEngine/llmRouter";

export interface SyncAssetFile {
  relPath: string; // relative to public/uploads/catalog, e.g. "icons/123-abc.png"
  base64: string;
}

export type AdminSyncEvent =
  | {
      type: "SITE_SEO_CONFIG";
      config: {
        siteUrl: string;
        headerHtml: string;
        bodyTopHtml: string;
        footerHtml: string;
        customGlobalSchemaJson: string;
        indexNowKey: string;
        llmsSummaryNote: string;
        googleServiceAcctJson?: string;
      };
    }
  | { type: "LOGISTICS_DEFAULTS"; defaults: Record<string, any> }
  | { type: "ELEMENTS_UPSERT"; items: any[]; assets?: SyncAssetFile[] }
  | { type: "ELEMENT_DELETE"; code: string }
  | { type: "ATTRIBUTES_UPSERT"; items: any[]; assets?: SyncAssetFile[] }
  | { type: "ATTRIBUTE_DELETE"; code: string }
  | { type: "PRESETS_UPSERT"; items: any[]; assets?: SyncAssetFile[] }
  | { type: "PRESET_DELETE"; code: string }
  | { type: "CHALLENGES_UPSERT"; items: any[]; assets?: SyncAssetFile[] }
  | { type: "CHALLENGE_DELETE"; code: string }
  | {
      type: "FULL_ADMIN_SNAPSHOT";
      siteSeoConfig?: Record<string, any> | null;
      logisticsDefaults?: Record<string, any> | null;
      elements?: any[];
      attributes?: any[];
      presets?: any[];
      challenges?: any[];
      assets?: SyncAssetFile[];
    };

export const ALLOWED_SYNC_ASSET_BUCKETS = new Set([
  "icons",
  "photos",
  "textures",
  "presets",
  "badges",
]);

export function getAdminSyncSecret(): string {
  return (process.env.SEO_SYNC_SECRET || process.env.NEXTAUTH_SECRET || "").trim();
}

export function verifyHmacSignature(rawBody: string, sigHeader: string): {
  ok: boolean;
  status: number;
  error?: string;
} {
  const secret = getAdminSyncSecret();
  if (!secret || !sigHeader) {
    return { ok: false, status: 401, error: "Unauthorized sync request" };
  }
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const sigBuf = Buffer.from(sigHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 403, error: "Invalid HMAC signature" };
  }
  return { ok: true, status: 200 };
}

export function resolveAdminSyncUrl(): string {
  const explicit = (process.env.LIVE_ADMIN_SYNC_URL || "").trim();
  if (explicit) return explicit;
  const guideSync = (process.env.LIVE_SYNC_URL || "").trim();
  if (!guideSync) return "";
  if (/\/api\/guides\/sync\/?$/i.test(guideSync)) {
    return guideSync.replace(/\/api\/guides\/sync\/?$/i, "/api/admin/sync-live");
  }
  try {
    const u = new URL(guideSync);
    return `${u.origin}/api/admin/sync-live`;
  } catch {
    return "";
  }
}

export function collectLocalCatalogAssets(urls: Array<string | null | undefined>): SyncAssetFile[] {
  const catalogRoot = path.resolve(process.cwd(), "public", "uploads", "catalog");
  const seen = new Set<string>();
  const assets: SyncAssetFile[] = [];

  for (const rawUrl of urls) {
    if (!rawUrl || typeof rawUrl !== "string") continue;
    const match = rawUrl.trim().match(/^\/uploads\/catalog\/([a-z0-9_-]+)\/([a-zA-Z0-9._-]+)$/i);
    if (!match) continue;
    const bucket = match[1].toLowerCase();
    const filename = match[2];
    if (!ALLOWED_SYNC_ASSET_BUCKETS.has(bucket)) continue;
    const relPath = `${bucket}/${filename}`;
    if (seen.has(relPath)) continue;

    const fullPath = path.resolve(catalogRoot, bucket, filename);
    if (!fullPath.startsWith(catalogRoot + path.sep)) continue;
    if (!fs.existsSync(fullPath)) continue;
    const stat = fs.statSync(fullPath);
    if (!stat.isFile() || stat.size === 0 || stat.size > 2 * 1024 * 1024) continue;

    seen.add(relPath);
    assets.push({
      relPath,
      base64: fs.readFileSync(fullPath).toString("base64"),
    });
  }

  return assets;
}

export async function pushAdminSyncEvent(
  event: AdminSyncEvent,
  opts?: { force?: boolean }
): Promise<{ liveSynced: boolean; skipped?: boolean; liveSyncError?: string }> {
  const targetUrl = resolveAdminSyncUrl();
  if (!targetUrl) {
    return { liveSynced: false, skipped: true };
  }
  if (!opts?.force && !isLocalSeoEngineAllowed()) {
    return { liveSynced: false, skipped: true };
  }

  const secret = getAdminSyncSecret();
  if (!secret) {
    return {
      liveSynced: false,
      liveSyncError: "Missing SEO_SYNC_SECRET / NEXTAUTH_SECRET for live admin sync",
    };
  }

  try {
    const payload = JSON.stringify(event);
    const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(targetUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-seo-signature": sig,
        },
        body: payload,
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        return {
          liveSynced: false,
          liveSyncError: `Live admin sync HTTP ${res.status}: ${errText.slice(0, 160)}`,
        };
      }
      return { liveSynced: true };
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    return {
      liveSynced: false,
      liveSyncError: err?.message || "Live admin sync request failed",
    };
  }
}
