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

export const IPTC_TRAINED_ALGORITHMIC_MEDIA_URI =
  "http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia";

export interface ImageAiOriginInfo {
  detected: boolean;
  digitalSourceType: string | null;
}

const PNG_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = PNG_CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildTrainedAlgorithmicXmpPacket(): string {
  return [
    '<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>',
    '<x:xmpmeta xmlns:x="adobe:ns:meta/">',
    ' <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">',
    '  <rdf:Description rdf:about=""',
    '    xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/"',
    '    xmlns:dc="http://purl.org/dc/elements/1.1/">',
    `   <plus:DigitalSourceType>${IPTC_TRAINED_ALGORITHMIC_MEDIA_URI}</plus:DigitalSourceType>`,
    "   <dc:description><rdf:Alt><rdf:li xml:lang=\"x-default\">Generated or processed using trained algorithmic AI tools (MyPrefabRoom)</rdf:li></rdf:Alt></dc:description>",
    "  </rdf:Description>",
    " </rdf:RDF>",
    "</x:xmpmeta>",
    '<?xpacket end="w"?>',
  ].join("\n");
}

/**
 * Inspects uploaded raster/vector buffers for IPTC DigitalSourceType / XMP AI provenance tags.
 */
export function inspectImageAiOriginMetadata(buffer: Buffer): ImageAiOriginInfo {
  const scanLimit = Math.min(buffer.length, 512 * 1024);
  const text = buffer.subarray(0, scanLimit).toString("latin1");
  const tailText =
    buffer.length > scanLimit
      ? buffer.subarray(Math.max(0, buffer.length - 128 * 1024)).toString("latin1")
      : "";
  const combined = `${text}\n${tailText}`;

  const matched =
    /(?:http:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/)?(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia|algorithmicMedia)\b/i.exec(
      combined
    );
  if (matched) {
    return {
      detected: true,
      digitalSourceType: matched[0].startsWith("http")
        ? matched[0]
        : `http://cv.iptc.org/newscodes/digitalsourcetype/${matched[1]}`,
    };
  }
  return { detected: false, digitalSourceType: null };
}

/**
 * Embeds standard IPTC XMP DigitalSourceType=TrainedAlgorithmicMedia into SVG, PNG, or JPEG buffers.
 */
export function embedIptcTrainedAlgorithmicMedia(buffer: Buffer, ext: string): Buffer {
  const existing = inspectImageAiOriginMetadata(buffer);
  if (existing.detected) return buffer;

  const xmp = buildTrainedAlgorithmicXmpPacket();
  if (ext === "svg") {
    const rawSvg = buffer.toString("utf8");
    const injected = rawSvg.replace(
      /<svg([^>]*)>/i,
      `<svg$1>\n  <metadata id="iptc-digital-source">${xmp}</metadata>`
    );
    return Buffer.from(injected, "utf8");
  }

  if (ext === "png" && buffer.length > 32) {
    // Insert valid iTXt XMP chunk right before trailing IEND chunk
    const iendOffset = buffer.lastIndexOf(Buffer.from([0x49, 0x45, 0x4e, 0x44]));
    if (iendOffset >= 4) {
      const iendStart = iendOffset - 4;
      const chunkType = Buffer.from("iTXt", "ascii");
      const keyword = Buffer.from("XML:com.adobe.xmp", "ascii");
      const header = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00]); // null + compression(0) + method(0) + lang('') + trans('')
      const xmpBuf = Buffer.from(xmp, "utf8");
      const data = Buffer.concat([keyword, header, xmpBuf]);
      const lenBuf = Buffer.alloc(4);
      lenBuf.writeUInt32BE(data.length, 0);
      const crcBuf = Buffer.alloc(4);
      crcBuf.writeUInt32BE(crc32(Buffer.concat([chunkType, data])), 0);
      const chunk = Buffer.concat([lenBuf, chunkType, data, crcBuf]);
      return Buffer.concat([buffer.subarray(0, iendStart), chunk, buffer.subarray(iendStart)]);
    }
  }

  if (ext === "jpg" && buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    const xmpHeader = Buffer.from("http://ns.adobe.com/xap/1.0/\0", "ascii");
    const xmpBody = Buffer.from(xmp, "utf8");
    const segLen = 2 + xmpHeader.length + xmpBody.length;
    if (segLen <= 65535) {
      const marker = Buffer.from([0xff, 0xe1]);
      const lenBuf = Buffer.alloc(2);
      lenBuf.writeUInt16BE(segLen, 0);
      return Buffer.concat([buffer.subarray(0, 2), marker, lenBuf, xmpHeader, xmpBody, buffer.subarray(2)]);
    }
  }

  return buffer;
}

/** Validates, sanitizes, and extracts a safe image buffer + extension + AI provenance from an uploaded File. */
export async function validateUploadedImageFile(
  file: File,
  opts?: { markAiGenerated?: boolean }
): Promise<
  | {
      ok: true;
      buffer: Buffer;
      ext: string;
      aiGenerated: boolean;
      iptcDigitalSourceType: string | null;
    }
  | { ok: false; error: string; status: number }
> {
  if (file.size === 0 || file.size > MAX_UPLOAD_IMAGE_BYTES) {
    return { ok: false, error: "File must be between 1 byte and 2 MB", status: 400 };
  }

  const arrayBuf = await file.arrayBuffer();
  let buffer: Buffer = Buffer.from(arrayBuf);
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

  if (opts?.markAiGenerated) {
    buffer = Buffer.from(embedIptcTrainedAlgorithmicMedia(buffer, safeExt));
  }

  const aiMeta = inspectImageAiOriginMetadata(buffer);
  const aiGenerated = Boolean(opts?.markAiGenerated || aiMeta.detected);
  const iptcDigitalSourceType =
    aiMeta.digitalSourceType || (aiGenerated ? IPTC_TRAINED_ALGORITHMIC_MEDIA_URI : null);

  return { ok: true, buffer, ext: safeExt, aiGenerated, iptcDigitalSourceType };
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
