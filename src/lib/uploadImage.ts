import fs from "fs";
import path from "path";
import crypto from "crypto";

export const MAX_UPLOAD_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

/** Inspects magic headers (or <svg>) to determine a safe file extension. */
export function detectSafeImageExtension(buf: Buffer, mimeType: string, origName: string): string | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return "png";
  }

  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "jpg";
  }

  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }

  const ext = path.extname(origName || "").toLowerCase();
  if (mimeType === "image/svg+xml" || ext === ".svg") {
    const head = buf.toString("utf8", 0, Math.min(buf.length, 4096)).toLowerCase();
    if (head.includes("<svg")) {
      return "svg";
    }
  }

  return null;
}

function stripBlockTag(input: string, tagName: string): string {
  const openToken = `<${tagName.toLowerCase()}`;
  const closeToken = `</${tagName.toLowerCase()}`;
  let current = input;
  for (let iter = 0; iter < 50; iter++) {
    const lower = current.toLowerCase();
    const start = lower.indexOf(openToken);
    if (start === -1) break;
    const closeIdx = lower.indexOf(closeToken, start + openToken.length);
    if (closeIdx === -1) {
      const openEnd = current.indexOf(">", start);
      current = openEnd === -1 ? current.slice(0, start) : current.slice(0, start) + current.slice(openEnd + 1);
    } else {
      const closeEnd = current.indexOf(">", closeIdx + closeToken.length);
      current = closeEnd === -1 ? current.slice(0, start) : current.slice(0, start) + current.slice(closeEnd + 1);
    }
  }
  return current;
}

function stripInlineEventAttributes(svg: string): string {
  let out = "";
  let i = 0;
  while (i < svg.length) {
    if (svg[i] !== "<") {
      out += svg[i++];
      continue;
    }
    // Find closing '>' outside quoted attribute values
    let j = i + 1;
    let quote: string | null = null;
    while (j < svg.length) {
      const ch = svg[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      j++;
    }
    if (j >= svg.length) {
      out += svg.slice(i);
      break;
    }
    const rawTag = svg.slice(i, j + 1);
    const cleanedTag = rawTag
      .replace(/\s+[oO][nN][a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/g, "")
      .replace(/\/[oO][nN][a-zA-Z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s/>]+)/g, "");
    out += cleanedTag;
    i = j + 1;
  }
  return out;
}

/** Strips executable scripts, foreignObject tags, and event handlers from SVG uploads. */
export function sanitizeSvgContent(svgRaw: string): string {
  let clean = String(svgRaw || "");
  let prev = "";
  while (clean !== prev) {
    prev = clean;
    for (const tag of ["script", "foreignObject", "iframe", "object", "embed"]) {
      clean = stripBlockTag(clean, tag);
    }
    clean = stripInlineEventAttributes(clean).replace(/(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/gi, "");
  }
  return clean;
}

/** Validates, sanitizes, and extracts a safe image buffer + extension from an uploaded File. */
export async function validateUploadedImageFile(file: File): Promise<
  | { ok: true; buffer: Buffer; ext: string }
  | { ok: false; error: string; status: number }
> {
  if (file.size === 0 || file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return { ok: false, error: "File must be between 1 byte and 2 MB", status: 400 };
  }

  const arrayBuf = await file.arrayBuffer();
  let buffer = Buffer.from(arrayBuf);
  const safeExt = detectSafeImageExtension(buffer, file.type, file.name);

  if (!safeExt) {
    return {
      ok: false,
      error: "Unsupported image format. Upload valid PNG, JPG, WEBP, or SVG.",
      status: 400,
    };
  }

  if (safeExt === "svg") {
    buffer = Buffer.from(sanitizeSvgContent(buffer.toString("utf8")), "utf8");
  }

  return { ok: true, buffer, ext: safeExt };
}

/** Persists a validated image under public/uploads/<segments> and returns its public /uploads URL. */
export function writeUploadedImageToPublic(buffer: Buffer, ext: string, uploadSubSegments: string[]) {
  const uploadDir = path.join(process.cwd(), "public", "uploads", ...uploadSubSegments);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const fullPath = path.join(uploadDir, filename);
  fs.writeFileSync(fullPath, buffer);

  const url = `/uploads/${uploadSubSegments.join("/")}/${filename}`;
  return { url, ext, size: buffer.length };
}
