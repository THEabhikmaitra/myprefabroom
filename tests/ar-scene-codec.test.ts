import { describe, it, expect } from "vitest";
import * as THREE from "three";
import {
  buildArShareTarget,
  decodeSceneFromQr,
  encodeSceneForQr,
  MAX_INLINE_QR_URL_CHARS,
} from "../src/lib/arSceneCodec";
import {
  cloneCleanExportRoot,
  computeTabletopScaleFactor,
  measureExportDimensionsMeters,
} from "../src/lib/exportScene3D";

describe("arSceneCodec", () => {
  it("round-trips a cabin + door + window + equipment scene cleanly", () => {
    const input = {
      environment: "forest" as const,
      dayNight: "day" as const,
      cabins: [
        {
          id: "cab-1",
          type: "CABIN_20FT",
          position: [0, 0, 0] as [number, number, number],
          rotation: [0, 0, 0] as [number, number, number],
          wallFinish: "WALL_SAND",
          tier: 0,
          doors: [
            {
              id: "door-1",
              type: "DOOR_SLIDING_GLASS",
              position: [0, 1.08, 1.2] as [number, number, number],
              rotation: [0, 0, 0] as [number, number, number],
              glassType: "GLASS_CLEAR_SG",
              frameMaterial: "FRAME_ALUM_CHARCOAL",
            },
          ],
          windows: [
            {
              id: "win-1",
              type: "WINDOW_PANORAMIC",
              position: [0, 1.4, -1.2] as [number, number, number],
              rotation: [0, 0, 0] as [number, number, number],
              glassType: "GLASS_TINTED_BLUE",
              frameMaterial: "FRAME_ALUM_WHITE",
            },
          ],
        },
      ],
      equipment: [
        {
          id: "eq-1",
          type: "DESK_SET_OFFICE",
          brand: "Standard",
          position: [-1.2, 0.08, 0] as [number, number, number],
          rotation: [0, 1.57, 0] as [number, number, number],
          parentCabinId: "cab-1",
          mountZone: "FLOOR_INTERIOR" as const,
        },
      ],
    };

    const encoded = encodeSceneForQr(input);
    expect(encoded).not.toMatch(/[+/=]/);
    expect(encoded.length).toBeLessThan(900);

    const decoded = decodeSceneFromQr(`#s=${encoded}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.environment).toBe("forest");
    expect(decoded?.cabins).toHaveLength(1);
    expect(decoded?.cabins[0].doors[0].type).toBe("DOOR_SLIDING_GLASS");
    expect(decoded?.cabins[0].windows[0].glassType).toBe("GLASS_TINTED_BLUE");
    expect(decoded?.equipment[0].type).toBe("DESK_SET_OFFICE");
  });

  it("prefers compact saved slug URL over inline token when savedSlug exists", () => {
    const res = buildArShareTarget({
      origin: "https://myprefabroom.com",
      savedSlug: "garden-studio-20ft",
      scene: { cabins: [], equipment: [] },
    });
    expect(res).toEqual({
      url: "https://myprefabroom.com/design/garden-studio-20ft?ar=1",
      mode: "slug",
    });
  });

  it("uses inline QR hash when unsaved scene fits within scanner budget and ignores garbage input", () => {
    expect(decodeSceneFromQr("not-valid-base64!!!")).toBeNull();
    const res = buildArShareTarget({
      origin: "https://myprefabroom.com",
      scene: {
        environment: "urban",
        cabins: [
          {
            id: "c1",
            type: "CABIN_20FT",
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            wallFinish: "WALL_SAND",
            tier: 0,
            doors: [],
            windows: [],
          },
        ],
        equipment: [],
      },
    });
    expect(res.mode).toBe("inline");
    expect(res.url.startsWith("https://myprefabroom.com/ar#s=")).toBe(true);
    expect(res.url.length).toBeLessThanOrEqual(MAX_INLINE_QR_URL_CHARS);
  });

  it("strips excluded nodes/wireframes and scales + grounds exported 3D design root", () => {
    const src = new THREE.Group();
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(6, 2.6, 2.4),
      new THREE.MeshStandardMaterial({ color: "#cbd5e1" })
    );
    cabin.position.set(4, 1.3, -2);
    const wire = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 2.7, 2.5),
      new THREE.MeshBasicMaterial({ wireframe: true })
    );
    wire.userData.excludeFromExport = true;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.3),
      new THREE.MeshBasicMaterial({ color: "#0284c7" })
    );
    src.add(cabin, wire, screen);

    const exported = cloneCleanExportRoot(src, 0.1);
    let meshCount = 0;
    let hasBasic = false;
    exported.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        meshCount += 1;
        const mat = (o as THREE.Mesh).material as THREE.Material;
        if (mat.type === "MeshBasicMaterial") hasBasic = true;
      }
    });

    expect(meshCount).toBe(2);
    expect(hasBasic).toBe(false);
    const box = new THREE.Box3().setFromObject(exported);
    expect(Math.abs(box.min.y)).toBeLessThan(0.01);
  });

  it("normalizes tabletop export footprint to ~28cm desk span and strips unready textures", () => {
    const src = new THREE.Group();
    const unreadyTex = new THREE.Texture();
    const largeCabin = new THREE.Mesh(
      new THREE.BoxGeometry(12.19, 2.9, 2.44),
      new THREE.MeshStandardMaterial({ color: "#cbd5e1", map: unreadyTex })
    );
    src.add(largeCabin);

    const tabletopScale = computeTabletopScaleFactor(src, 0.28);
    const dims = measureExportDimensionsMeters(src, tabletopScale);
    expect(Math.max(dims.width, dims.depth)).toBeCloseTo(0.28, 2);

    const exported = cloneCleanExportRoot(src, tabletopScale);
    let hasUnreadyMap = false;
    exported.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat.map !== null) hasUnreadyMap = true;
      }
    });
    expect(hasUnreadyMap).toBe(false);
  });
});
