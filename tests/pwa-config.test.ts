import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import manifest from "@/app/manifest";

const PUBLIC_DIR = path.join(process.cwd(), "public");

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  expect(buf.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe("PWA Manifest, Icons & Service Worker", () => {
  it("exposes installable manifest fields and separate any/maskable PNG icons", () => {
    const m = manifest();
    expect(m.start_url).toBe("/");
    expect(m.scope).toBe("/");
    expect(m.display).toBe("standalone");
    expect(m.theme_color).toBe("#10b981");
    expect(m.background_color).toBe("#020617");

    const icons = m.icons ?? [];
    for (const icon of icons) {
      expect(icon.purpose).not.toBe("any maskable");
    }

    const requiredPngs = [
      { src: "/icons/icon-48.png", purpose: "any", size: 48 },
      { src: "/icons/icon-96.png", purpose: "any", size: 96 },
      { src: "/icons/icon-192.png", purpose: "any", size: 192 },
      { src: "/icons/icon-512.png", purpose: "any", size: 512 },
      { src: "/icons/icon-maskable-192.png", purpose: "maskable", size: 192 },
      { src: "/icons/icon-maskable-512.png", purpose: "maskable", size: 512 },
    ];

    for (const req of requiredPngs) {
      const entry = icons.find(
        (i) => i.src === req.src && i.purpose === req.purpose && i.type === "image/png"
      );
      expect(entry).toBeDefined();
      expect(entry?.sizes).toBe(`${req.size}x${req.size}`);
      const dims = readPngDimensions(path.join(PUBLIC_DIR, req.src.slice(1)));
      expect(dims).toEqual({ width: req.size, height: req.size });
    }

    const icoBuf = fs.readFileSync(path.join(PUBLIC_DIR, "favicon.ico"));
    expect(icoBuf.readUInt16LE(0)).toBe(0);
    expect(icoBuf.readUInt16LE(2)).toBe(1);
    expect(icoBuf.readUInt16LE(4)).toBeGreaterThanOrEqual(3);

    const appleDims = readPngDimensions(path.join(PUBLIC_DIR, "icons", "apple-touch-icon.png"));
    expect(appleDims).toEqual({ width: 180, height: 180 });
  });

  it("provides syntactically valid public/sw.js with /api/ bypass and /offline fallback", () => {
    const swPath = path.join(PUBLIC_DIR, "sw.js");
    expect(fs.existsSync(swPath)).toBe(true);
    const code = fs.readFileSync(swPath, "utf8");
    expect(() => new vm.Script(code, { filename: "sw.js" })).not.toThrow();
    expect(code).toContain('OFFLINE_URL = "/offline"');
    expect(code).toContain('request.method !== "GET"');
    expect(code).toContain('url.pathname.startsWith("/api/")');
    expect(code).toContain('request.mode === "navigate"');
    expect(code).toContain("SKIP_WAITING");
  });
});
