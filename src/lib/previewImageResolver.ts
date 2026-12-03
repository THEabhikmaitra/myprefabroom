import fs from "fs";
import path from "path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "public", "uploads");

/**
 * Checks whether a local `/uploads/...` URL exists cleanly on disk before rendering
 * it in `<Image>`, OpenGraph metadata, or `sitemap.xml` — eliminating 404 requests.
 */
export function isLocalUploadAvailable(urlPath: string | null | undefined): boolean {
  if (!urlPath || typeof urlPath !== "string") return false;
  const trimmed = urlPath.trim();
  if (!trimmed) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (!trimmed.startsWith("/uploads/")) return true;

  const rel = trimmed.replace(/^\/uploads\//, "").split(/[?#]/)[0];
  if (!rel) return false;
  const target = path.resolve(UPLOADS_ROOT, ...rel.split("/"));
  if (!target.startsWith(UPLOADS_ROOT + path.sep)) return false;

  try {
    return fs.existsSync(target) && fs.statSync(target).isFile();
  } catch {
    return false;
  }
}

export function resolveValidPreviewImage(
  previewImage: string | null | undefined,
  fallbackPath: string
): string {
  if (isLocalUploadAvailable(previewImage)) {
    return String(previewImage).trim();
  }
  return fallbackPath;
}
