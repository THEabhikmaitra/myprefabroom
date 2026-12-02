import { describe, expect, it } from "vitest";
import { sanitizeLogoUrl, sanitizeVendorLocationFields } from "@/lib/geo/vendorLocations";
import { detectSafeImageExtension, sanitizeSvgContent } from "@/lib/uploadImage";

describe("Vendor Brand Logo Validation & Sanitization", () => {
  it("accepts valid uploaded paths and HTTPS logo URLs while rejecting unsafe schemes", () => {
    expect(sanitizeLogoUrl("/uploads/vendor-logos/logo-123.png")).toBe("/uploads/vendor-logos/logo-123.png");
    expect(sanitizeLogoUrl("https://cdn.example.com/brand/logo.svg")).toBe("https://cdn.example.com/brand/logo.svg");
    expect(sanitizeLogoUrl("http://127.0.0.1:3005/uploads/vendor-logos/a.png")).toBe(
      "http://127.0.0.1:3005/uploads/vendor-logos/a.png"
    );

    expect(sanitizeLogoUrl("")).toBeNull();
    expect(sanitizeLogoUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeLogoUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(sanitizeLogoUrl("/uploads/../etc/passwd")).toBeNull();

    const parsed = sanitizeVendorLocationFields({
      countryCode: "in",
      logoUrl: "/uploads/vendor-logos/brand.webp",
    });
    expect(parsed.logoUrlProvided).toBe(true);
    expect(parsed.logoUrl).toBe("/uploads/vendor-logos/brand.webp");
  });

  it("detects PNG/JPG/WEBP/SVG magic headers and strips executable SVG vectors", () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const webpHeader = Buffer.from("RIFF1234WEBP", "ascii");
    const badText = Buffer.from("not an image", "utf8");

    expect(detectSafeImageExtension(pngHeader, "image/png", "logo.png")).toBe("png");
    expect(detectSafeImageExtension(jpegHeader, "image/jpeg", "logo.jpg")).toBe("jpg");
    expect(detectSafeImageExtension(webpHeader, "image/webp", "logo.webp")).toBe("webp");
    expect(detectSafeImageExtension(badText, "image/png", "fake.png")).toBeNull();

    const unsafeSvg = '<svg onload="evil()"><script>alert(1)</script><foreignObject></foreignObject><circle r="10"/></svg>';
    expect(detectSafeImageExtension(Buffer.from(unsafeSvg), "image/svg+xml", "mark.svg")).toBe("svg");
    const safeSvg = sanitizeSvgContent(unsafeSvg);
    expect(safeSvg).not.toContain("<script");
    expect(safeSvg).not.toContain("<foreignObject");
    expect(safeSvg).not.toContain("onload=");
    expect(safeSvg).toContain('<circle r="10"/>');
  });
});
