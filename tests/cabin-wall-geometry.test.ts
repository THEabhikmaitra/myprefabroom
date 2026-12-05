import { describe, expect, it } from "vitest";
import {
  computeCabinWallsWithOpenings,
  createWorldUvBoxGeometry,
  decomposeWallRectangles,
} from "@/lib/cabinWallGeometry";
import { CabinConfig } from "@/types";
import { ROOM_PRESETS } from "@/lib/roomPresets";

function make20ftCabin(overrides: Partial<CabinConfig> = {}): CabinConfig {
  return {
    id: "cab-1",
    type: "CABIN_20FT",
    tier: 0,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    wallFinish: "FINISH_DESERT_BEIGE",
    doors: [],
    windows: [],
    ...overrides,
  };
}

describe("Porta Cabin / Container Wall Aperture & Twin-Bay Geometry Engine", () => {
  it("keeps uncut wall as a single UV-normalized panel piece", () => {
    const pieces = decomposeWallRectangles(-3, 3, 0.14, 2.45, []);
    expect(pieces).toHaveLength(1);
    expect(pieces[0].uNorm0).toBe(0);
    expect(pieces[0].uNormSpan).toBe(1);
    expect(pieces[0].vNorm0).toBe(0);
    expect(pieces[0].vNormSpan).toBe(1);
  });

  it("carves true non-overlapping door & window cutouts with continuous normalized UVs", () => {
    const cabin = make20ftCabin({
      doors: [
        {
          id: "d-front",
          type: "DOOR_SLIDING_GLASS",
          position: [-1.2, 1.05, 1.23],
          rotation: [0, 0, 0],
        },
      ],
      windows: [
        {
          id: "w-front",
          type: "WINDOW_PANORAMIC",
          glassType: "GLASS_CLEAR_SG",
          frameMaterial: "FRAME_ALUM_CHARCOAL",
          position: [1.5, 1.35, 1.23],
          rotation: [0, 0, 0],
        },
      ],
    });

    const layouts = computeCabinWallsWithOpenings(cabin, [cabin]);
    const front = layouts.front;

    expect(front.apertures).toHaveLength(2);
    expect(front.pieces.length).toBeGreaterThan(1);

    // Every emitted solid piece must avoid overlapping the interior of any cutout aperture
    for (const p of front.pieces) {
      const midU = p.centerU;
      const midV = p.centerV;
      for (const ap of front.apertures) {
        const inside = midU > ap.u0 && midU < ap.u1 && midV > ap.v0 && midV < ap.v1;
        expect(inside).toBe(false);
      }
      expect(p.uNorm0).toBeGreaterThanOrEqual(0);
      expect(p.uNorm0 + p.uNormSpan).toBeLessThanOrEqual(1.0001);
      expect(p.vNorm0).toBeGreaterThanOrEqual(0);
      expect(p.vNorm0 + p.vNormSpan).toBeLessThanOrEqual(1.0001);
    }

    // Window has top + bot + left + right jambs; door sits on bottom sill -> skips bottom jamb
    expect(front.jambs.filter((j) => j.key.startsWith("w-front"))).toHaveLength(4);
    expect(front.jambs.filter((j) => j.key.startsWith("d-front"))).toHaveLength(3);

    // World UV geometry helper scales UVs cleanly into sub-rectangle range
    const geom = createWorldUvBoxGeometry(1.2, 0.8, 0.03, 0.25, 0.2, 0.5, 0.3);
    const uvAttr = geom.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      expect(uvAttr.getX(i)).toBeGreaterThanOrEqual(0.249);
      expect(uvAttr.getX(i)).toBeLessThanOrEqual(0.451);
      expect(uvAttr.getY(i)).toBeGreaterThanOrEqual(0.499);
      expect(uvAttr.getY(i)).toBeLessThanOrEqual(0.801);
    }
    geom.dispose();
  });

  it("assigns rotated end-wall doors/windows to left (-X) and right (+X) container walls", () => {
    const cabin = make20ftCabin({
      doors: [
        {
          id: "d-left",
          type: "DOOR_STEEL_PANEL",
          position: [-3.03, 1.03, 0],
          rotation: [0, -Math.PI / 2, 0],
        },
      ],
      windows: [
        {
          id: "w-right",
          type: "WINDOW_STANDARD",
          glassType: "GLASS_CLEAR_SG",
          frameMaterial: "FRAME_UPVC_WHITE",
          position: [3.03, 1.35, 0],
          rotation: [0, Math.PI / 2, 0],
        },
      ],
    });

    const layouts = computeCabinWallsWithOpenings(cabin, [cabin]);
    expect(layouts.left.apertures).toHaveLength(1);
    expect(layouts.left.apertures[0].kind).toBe("door");
    expect(layouts.right.apertures).toHaveLength(1);
    expect(layouts.right.apertures[0].kind).toBe("window");
    expect(layouts.front.apertures).toHaveLength(0);
    expect(layouts.back.apertures).toHaveLength(0);
  });

  it("opens full interior portal between abutting side-by-side twin-bay presets and keeps back windows on wall", () => {
    const classroom = ROOM_PRESETS.find((p) => p.id === "modular-classroom-double");
    expect(classroom).toBeDefined();
    const cabins = classroom!.cabins;
    expect(cabins).toHaveLength(2);

    const layoutA = computeCabinWallsWithOpenings(cabins[0], cabins);
    const layoutB = computeCabinWallsWithOpenings(cabins[1], cabins);

    // Abutting shared walls (-Z on cabin-class-a, +Z on cabin-class-b) automatically punch wide portals
    expect(layoutA.back.apertures.some((a) => a.kind === "portal")).toBe(true);
    expect(layoutB.front.apertures.some((a) => a.kind === "portal")).toBe(true);
    // Exterior walls remain intact except door/window apertures; cabin-class-b windows sit inside [-1.25..1.25] back wall
    expect(layoutB.back.apertures.filter((a) => a.kind === "window")).toHaveLength(2);
    for (const w of cabins[1].windows) {
      expect(Math.abs(w.position[2])).toBeLessThanOrEqual(1.3);
    }
  });

  it("honors explicit hasPassThroughLeft and hasPassThroughRight flags", () => {
    const cabin = make20ftCabin({ hasPassThroughLeft: true, hasPassThroughRight: true });
    const layouts = computeCabinWallsWithOpenings(cabin, [cabin]);
    expect(layouts.left.apertures[0]?.kind).toBe("portal");
    expect(layouts.right.apertures[0]?.kind).toBe("portal");
  });
});
