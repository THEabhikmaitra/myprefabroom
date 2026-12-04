import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { findNearestWorldCity } from "@/lib/geo/worldGeo";
import { GET as getAutocomplete } from "@/app/api/locations/autocomplete/route";

describe("Vendor Onboarding Wizard & Mobile Location Picker", () => {
  it("resolves nearest city offline for valid GPS coordinates", () => {
    const pune = findNearestWorldCity(18.5204, 73.8567);
    expect(pune).not.toBeNull();
    expect(pune?.countryCode).toBe("IN");
    expect(pune?.cityName?.toLowerCase()).toContain("pune");

    const austin = findNearestWorldCity(30.2672, -97.7431);
    expect(austin).not.toBeNull();
    expect(austin?.countryCode).toBe("US");
  });

  it("handles reverse lookup params on /api/locations/autocomplete safely", async () => {
    const badReq = new NextRequest("https://myprefabroom.com/api/locations/autocomplete?lat=999&lng=10");
    const badRes = await getAutocomplete(badReq);
    expect(badRes.status).toBe(400);

    const okReq = new NextRequest("https://myprefabroom.com/api/locations/autocomplete?lat=18.5204&lng=73.8567");
    const okRes = await getAutocomplete(okReq);
    expect(okRes.status).toBe(200);
    const json = (await okRes.json()) as { reverse?: { countryCode?: string; cityName?: string } };
    expect(json.reverse?.countryCode).toBe("IN");
    expect(Boolean(json.reverse?.cityName)).toBe(true);
  }, 10000);

  it("uses accessible multi-step wizard semantics, autofill tokens, and 48px mobile tap targets", () => {
    const wizardCode = fs.readFileSync(
      path.join(process.cwd(), "src/components/vendor/VendorOnboardingWizard.tsx"),
      "utf8"
    );
    const pickerCode = fs.readFileSync(
      path.join(process.cwd(), "src/components/geo/GlobalLocationSelect.tsx"),
      "utf8"
    );

    expect(wizardCode).toContain('aria-current={isActive ? "step" : undefined}');
    expect(wizardCode).toContain('autoComplete="organization"');
    expect(wizardCode).toContain('autoComplete="street-address"');
    expect(wizardCode).toContain('autoComplete="postal-code"');
    expect(wizardCode).toContain('autoComplete="tel"');
    expect(wizardCode).toContain('autoComplete="email"');
    expect(wizardCode).toContain("min-h-[48px]");
    expect(wizardCode).toContain("text-base");
    expect(wizardCode).toContain("{step === 1 && (");
    expect(wizardCode).toContain("{step === 2 && (");
    expect(wizardCode).toContain("{step === 3 && (");

    expect(pickerCode).toContain("<search>");
    expect(pickerCode).toContain("Use My Current Location");
    expect(pickerCode).toContain("min-h-[48px]");
    expect(pickerCode).toContain("text-base");
  });

  it("guards /vendor against flashing social login while session loads and keeps mobile studio full-screen with touch-safe menus", () => {
    const vendorPage = fs.readFileSync(path.join(process.cwd(), "src/app/vendor/page.tsx"), "utf8");
    const toolbar = fs.readFileSync(path.join(process.cwd(), "src/components/ui/StudioToolbar.tsx"), "utf8");
    const hoverPinMenu = fs.readFileSync(path.join(process.cwd(), "src/lib/useHoverPinMenu.ts"), "utf8");
    const layout = fs.readFileSync(path.join(process.cwd(), "src/app/layout.tsx"), "utf8");
    const homePage = fs.readFileSync(path.join(process.cwd(), "src/app/page.tsx"), "utf8");

    expect(vendorPage).toContain('sessionStatus === "loading" ||');
    expect(vendorPage).toContain("isPortalLoading");
    expect(vendorPage).toContain('sessionStatus === "unauthenticated"');

    expect(hoverPinMenu).toContain('e.pointerType !== "touch"');
    expect(toolbar).toContain("useHoverPinMenu");
    expect(toolbar).toContain("handleTriggerClick");
    expect(toolbar).toContain('aria-expanded={openMenu === "build"}');

    expect(layout).toContain('viewportFit: "cover"');
    expect(homePage).toContain("fixed inset-0 w-full h-full");
  });
});
