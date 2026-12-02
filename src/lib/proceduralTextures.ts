import * as THREE from "three";

// 100% Offline Procedural PBR Texture & Sky Generator (zero external CDN requests)

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

class ProceduralTextureManager {
  private cache = new Map<string, THREE.CanvasTexture>();
  private pbrCache = new Map<string, PbrTextureSet>();

  private ssrDummy(): THREE.CanvasTexture {
    return new THREE.CanvasTexture({} as unknown as TexImageSource);
  }

  private configureTexture(
    canvas: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
    isColor: boolean
  ): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /** Converts a grayscale height canvas into a tangent-space normal map via 3x3 Sobel filter. */
  private heightToNormalTexture(
    heightCanvas: HTMLCanvasElement,
    strength: number,
    repeatX: number,
    repeatY: number
  ): THREE.CanvasTexture {
    const w = heightCanvas.width;
    const h = heightCanvas.height;
    const srcCtx = heightCanvas.getContext("2d", { willReadFrequently: true })!;
    const src = srcCtx.getImageData(0, 0, w, h).data;

    const normCanvas = document.createElement("canvas");
    normCanvas.width = w;
    normCanvas.height = h;
    const normCtx = normCanvas.getContext("2d")!;
    const out = normCtx.createImageData(w, h);
    const dst = out.data;

    const sample = (x: number, y: number) => {
      const wx = ((x % w) + w) % w;
      const wy = ((y % h) + h) % h;
      return src[(wy * w + wx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sample(x - 1, y - 1);
        const t = sample(x, y - 1);
        const tr = sample(x + 1, y - 1);
        const l = sample(x - 1, y);
        const r = sample(x + 1, y);
        const bl = sample(x - 1, y + 1);
        const b = sample(x, y + 1);
        const br = sample(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
        const dZ = 1.0;
        const invLen = 1 / Math.hypot(dX, dY, dZ);

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }

    normCtx.putImageData(out, 0, 0);
    return this.configureTexture(normCanvas, repeatX, repeatY, false);
  }

  /** Multi-plank white-oak architectural wood floor PBR set. */
  public getWoodFloorPbrMaps(): PbrTextureSet {
    if (this.pbrCache.has("wood_floor_pbr")) return this.pbrCache.get("wood_floor_pbr")!;
    if (typeof document === "undefined") {
      const d = this.ssrDummy();
      return { map: d, normalMap: d, roughnessMap: d };
    }

    const size = 512;
    const colorCanvas = document.createElement("canvas");
    const heightCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    colorCanvas.width = heightCanvas.width = roughCanvas.width = size;
    colorCanvas.height = heightCanvas.height = roughCanvas.height = size;

    const cCtx = colorCanvas.getContext("2d")!;
    const hCtx = heightCanvas.getContext("2d")!;
    const rCtx = roughCanvas.getContext("2d")!;

    cCtx.fillStyle = "#9c6b3f";
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = "rgb(200,200,200)";
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "rgb(115,115,115)";
    rCtx.fillRect(0, 0, size, size);

    const plankH = 64;
    for (let row = 0; row < size / plankH; row++) {
      const y = row * plankH;
      const baseL = 144 + ((row * 19) % 24);
      const r = Math.min(255, baseL + 22);
      const g = Math.floor(baseL * 0.72);
      const b = Math.floor(baseL * 0.44);

      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(0, y, size, plankH - 2);

      const roughTone = 102 + ((row * 13) % 26);
      rCtx.fillStyle = `rgb(${roughTone},${roughTone},${roughTone})`;
      rCtx.fillRect(0, y, size, plankH - 2);

      // Subtle organic wood grain streaks
      for (let gIdx = 0; gIdx < 18; gIdx++) {
        const gy = y + ((gIdx * 3.4 + row * 7) % (plankH - 4)) + 1;
        const dark = gIdx % 2 === 0;
        cCtx.strokeStyle = dark ? "rgba(58, 30, 10, 0.13)" : "rgba(235, 200, 155, 0.1)";
        cCtx.lineWidth = 1 + (gIdx % 2);
        cCtx.beginPath();
        cCtx.moveTo(0, gy);
        const wave = ((gIdx % 5) - 2) * 3;
        cCtx.bezierCurveTo(170, gy + wave, 340, gy - wave, size, gy);
        cCtx.stroke();

        hCtx.strokeStyle = dark ? "rgba(155,155,155,0.4)" : "rgba(230,230,230,0.35)";
        hCtx.lineWidth = 1;
        hCtx.beginPath();
        hCtx.moveTo(0, gy);
        hCtx.bezierCurveTo(170, gy + wave, 340, gy - wave, size, gy);
        hCtx.stroke();
      }

      // Beveled plank V-groove joints
      cCtx.fillStyle = "rgba(38, 20, 8, 0.78)";
      cCtx.fillRect(0, y + plankH - 2, size, 2);
      hCtx.fillStyle = "rgb(40,40,40)";
      hCtx.fillRect(0, y + plankH - 3, size, 3);
      rCtx.fillStyle = "rgb(215,215,215)";
      rCtx.fillRect(0, y + plankH - 2, size, 2);

      const seamOffset = row % 2 === 0 ? 150 : 340;
      cCtx.fillRect(seamOffset, y, 2, plankH);
      hCtx.fillRect(seamOffset, y, 2, plankH);
      rCtx.fillRect(seamOffset, y, 2, plankH);
    }

    const set: PbrTextureSet = {
      map: this.configureTexture(colorCanvas, 4, 8, true),
      normalMap: this.heightToNormalTexture(heightCanvas, 2.2, 4, 8),
      roughnessMap: this.configureTexture(roughCanvas, 4, 8, false),
    };
    this.pbrCache.set("wood_floor_pbr", set);
    this.cache.set("wood_floor", set.map);
    return set;
  }

  public getWoodFloorTexture(): THREE.CanvasTexture {
    if (this.cache.has("wood_floor")) return this.cache.get("wood_floor")!;
    if (typeof document === "undefined") return this.ssrDummy();
    return this.getWoodFloorPbrMaps().map;
  }

  /** Standing-seam / trapezoidal shipping-container wall steel PBR maps. */
  public getCorrugationPbrMaps(): {
    bumpMap: THREE.CanvasTexture;
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const cacheKey = "corrugation_pbr";
    const existing = this.pbrCache.get(cacheKey);
    if (existing) {
      return {
        bumpMap: existing.map,
        normalMap: existing.normalMap,
        roughnessMap: existing.roughnessMap,
      };
    }

    if (typeof document === "undefined") {
      const d = this.ssrDummy();
      return { bumpMap: d, normalMap: d, roughnessMap: d };
    }

    const size = 256;
    const heightCanvas = document.createElement("canvas");
    const roughCanvas = document.createElement("canvas");
    heightCanvas.width = roughCanvas.width = size;
    heightCanvas.height = roughCanvas.height = size;
    const hCtx = heightCanvas.getContext("2d")!;
    const rCtx = roughCanvas.getContext("2d")!;

    const numRibs = 12;
    const ribW = size / numRibs;
    for (let i = 0; i < numRibs; i++) {
      const x = i * ribW;
      const grad = hCtx.createLinearGradient(x, 0, x + ribW, 0);
      grad.addColorStop(0.0, "#1d1d1d");
      grad.addColorStop(0.18, "#282828");
      grad.addColorStop(0.32, "#e8e8e8");
      grad.addColorStop(0.68, "#fafafa");
      grad.addColorStop(0.82, "#282828");
      grad.addColorStop(1.0, "#1d1d1d");
      hCtx.fillStyle = grad;
      hCtx.fillRect(x, 0, ribW, size);

      // Raised crests reflect slightly glossier than recessed troughs
      const rGrad = rCtx.createLinearGradient(x, 0, x + ribW, 0);
      rGrad.addColorStop(0.0, "#c8c8c8");
      rGrad.addColorStop(0.24, "#b8b8b8");
      rGrad.addColorStop(0.5, "#888888");
      rGrad.addColorStop(0.76, "#b8b8b8");
      rGrad.addColorStop(1.0, "#c8c8c8");
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(x, 0, ribW, size);
    }

    // Horizontal architectural panel weld seam
    hCtx.fillStyle = "rgba(35,35,35,0.65)";
    hCtx.fillRect(0, size / 2 - 1, size, 2);

    const bumpMap = this.configureTexture(heightCanvas, 6, 1, false);
    const normalMap = this.heightToNormalTexture(heightCanvas, 3.0, 6, 1);
    const roughnessMap = this.configureTexture(roughCanvas, 6, 1, false);

    this.pbrCache.set(cacheKey, { map: bumpMap, normalMap, roughnessMap });
    this.cache.set("steel_corrugation", bumpMap);
    return { bumpMap, normalMap, roughnessMap };
  }

  public getCorrugationBumpTexture(): THREE.CanvasTexture {
    if (this.cache.has("steel_corrugation")) return this.cache.get("steel_corrugation")!;
    if (typeof document === "undefined") return this.ssrDummy();
    return this.getCorrugationPbrMaps().bumpMap;
  }

  /** Subtle matte architectural plaster normal + roughness for bright realistic interiors. */
  public getInteriorPlasterMaps(): {
    normalMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const key = "interior_plaster";
    const hit = this.pbrCache.get(key);
    if (hit) return { normalMap: hit.normalMap, roughnessMap: hit.roughnessMap };
    if (typeof document === "undefined") {
      const d = this.ssrDummy();
      return { normalMap: d, roughnessMap: d };
    }

    const size = 256;
    const hCanvas = document.createElement("canvas");
    const rCanvas = document.createElement("canvas");
    hCanvas.width = rCanvas.width = size;
    hCanvas.height = rCanvas.height = size;
    const hCtx = hCanvas.getContext("2d")!;
    const rCtx = rCanvas.getContext("2d")!;

    hCtx.fillStyle = "rgb(140,140,140)";
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = "rgb(210,210,210)";
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const v = i % 2 === 0 ? 152 : 128;
      hCtx.fillStyle = `rgb(${v},${v},${v})`;
      hCtx.fillRect(x, y, 2, 2);
      const rv = i % 3 === 0 ? 195 : 220;
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(x, y, 3, 2);
    }

    const normalMap = this.heightToNormalTexture(hCanvas, 0.85, 3, 2);
    const roughnessMap = this.configureTexture(rCanvas, 3, 2, false);
    this.pbrCache.set(key, { map: roughnessMap, normalMap, roughnessMap });
    return { normalMap, roughnessMap };
  }

  /** Architectural composite decking texture for entrance threshold steps. */
  public getDeckSlatsPbrMaps(): PbrTextureSet {
    const key = "deck_slats";
    const hit = this.pbrCache.get(key);
    if (hit) return hit;
    if (typeof document === "undefined") {
      const d = this.ssrDummy();
      return { map: d, normalMap: d, roughnessMap: d };
    }

    const size = 256;
    const cCanvas = document.createElement("canvas");
    const hCanvas = document.createElement("canvas");
    const rCanvas = document.createElement("canvas");
    cCanvas.width = hCanvas.width = rCanvas.width = size;
    cCanvas.height = hCanvas.height = rCanvas.height = size;
    const cCtx = cCanvas.getContext("2d")!;
    const hCtx = hCanvas.getContext("2d")!;
    const rCtx = rCanvas.getContext("2d")!;

    const slatH = 32;
    for (let i = 0; i < size / slatH; i++) {
      const y = i * slatH;
      const shade = 104 + ((i * 11) % 18);
      cCtx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.72)}, ${Math.floor(shade * 0.52)})`;
      cCtx.fillRect(0, y, size, slatH - 3);
      cCtx.fillStyle = "#1e1b18";
      cCtx.fillRect(0, y + slatH - 3, size, 3);

      hCtx.fillStyle = "rgb(215,215,215)";
      hCtx.fillRect(0, y, size, slatH - 3);
      hCtx.fillStyle = "rgb(35,35,35)";
      hCtx.fillRect(0, y + slatH - 3, size, 3);

      rCtx.fillStyle = "rgb(155,155,155)";
      rCtx.fillRect(0, y, size, slatH - 3);
      rCtx.fillStyle = "rgb(235,235,235)";
      rCtx.fillRect(0, y + slatH - 3, size, 3);
    }

    const set: PbrTextureSet = {
      map: this.configureTexture(cCanvas, 2, 1, true),
      normalMap: this.heightToNormalTexture(hCanvas, 2.4, 2, 1),
      roughnessMap: this.configureTexture(rCanvas, 2, 1, false),
    };
    this.pbrCache.set(key, set);
    return set;
  }

  /** Richer environment terrain PBR set (turf meadow, sand ripples, stone pavers). */
  public getGroundPbrMaps(type: "desert" | "beach" | "urban" | "forest"): PbrTextureSet {
    const key = `ground_pbr_${type}`;
    const hit = this.pbrCache.get(key);
    if (hit) return hit;
    if (typeof document === "undefined") {
      const d = this.ssrDummy();
      return { map: d, normalMap: d, roughnessMap: d };
    }

    const size = 512;
    const cCanvas = document.createElement("canvas");
    const hCanvas = document.createElement("canvas");
    const rCanvas = document.createElement("canvas");
    cCanvas.width = hCanvas.width = rCanvas.width = size;
    cCanvas.height = hCanvas.height = rCanvas.height = size;
    const cCtx = cCanvas.getContext("2d")!;
    const hCtx = hCanvas.getContext("2d")!;
    const rCtx = rCanvas.getContext("2d")!;

    if (type === "desert") {
      const g = cCtx.createLinearGradient(0, 0, size, 0);
      g.addColorStop(0, "#cdb089");
      g.addColorStop(0.5, "#dcc19b");
      g.addColorStop(1, "#cdb089");
      cCtx.fillStyle = g;
      cCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = "rgb(135,135,135)";
      hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = "rgb(225,225,225)";
      rCtx.fillRect(0, 0, size, size);

      for (let row = 0; row < 32; row++) {
        const y = row * 16;
        cCtx.strokeStyle = "rgba(175, 138, 92, 0.22)";
        cCtx.lineWidth = 4;
        cCtx.beginPath();
        cCtx.moveTo(0, y);
        cCtx.bezierCurveTo(170, y + 6, 340, y - 6, size, y);
        cCtx.stroke();

        hCtx.strokeStyle = "rgba(180,180,180,0.45)";
        hCtx.lineWidth = 4;
        hCtx.beginPath();
        hCtx.moveTo(0, y);
        hCtx.bezierCurveTo(170, y + 6, 340, y - 6, size, y);
        hCtx.stroke();
      }
    } else if (type === "beach") {
      cCtx.fillStyle = "#dfd1b4";
      cCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = "rgb(135,135,135)";
      hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = "rgb(210,210,210)";
      rCtx.fillRect(0, 0, size, size);
      for (let i = 0; i < 4500; i++) {
        const x = (i * 97) % size;
        const y = (i * 193) % size;
        cCtx.fillStyle = i % 2 === 0 ? "rgba(165, 142, 108, 0.22)" : "rgba(255, 252, 240, 0.25)";
        cCtx.fillRect(x, y, 2, 2);
        const hv = i % 2 === 0 ? 120 : 155;
        hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hCtx.fillRect(x, y, 2, 2);
      }
    } else if (type === "urban") {
      cCtx.fillStyle = "#475569";
      cCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = "rgb(195,195,195)";
      hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = "rgb(175,175,175)";
      rCtx.fillRect(0, 0, size, size);

      const tile = 128;
      for (let gx = 0; gx < size; gx += tile) {
        for (let gy = 0; gy < size; gy += tile) {
          const v = 72 + (((gx + gy) / tile) % 3) * 8;
          cCtx.fillStyle = `rgb(${v},${v + 8},${v + 18})`;
          cCtx.fillRect(gx + 2, gy + 2, tile - 4, tile - 4);
          hCtx.strokeStyle = "rgb(60,60,60)";
          hCtx.lineWidth = 3;
          hCtx.strokeRect(gx, gy, tile, tile);
        }
      }
    } else {
      cCtx.fillStyle = "#476e3a";
      cCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = "rgb(130,130,130)";
      hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = "rgb(230,230,230)";
      rCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 5500; i++) {
        const x = (i * 89 + (i % 7) * 13) % size;
        const y = (i * 151 + (i % 5) * 19) % size;
        const patch = i % 3;
        cCtx.fillStyle =
          patch === 0
            ? "rgba(56, 94, 42, 0.38)"
            : patch === 1
            ? "rgba(96, 138, 72, 0.28)"
            : "rgba(122, 152, 82, 0.18)";
        cCtx.fillRect(x, y, 2, 4);
        const hv = patch === 0 ? 115 : 158;
        hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hCtx.fillRect(x, y, 2, 3);
      }
    }

    const repeat = type === "urban" ? 18 : 22;
    const set: PbrTextureSet = {
      map: this.configureTexture(cCanvas, repeat, repeat, true),
      normalMap: this.heightToNormalTexture(hCanvas, type === "urban" ? 1.8 : 1.35, repeat, repeat),
      roughnessMap: this.configureTexture(rCanvas, repeat, repeat, false),
    };
    this.pbrCache.set(key, set);
    this.cache.set(`ground_${type}`, set.map);
    return set;
  }

  public getGroundTexture(type: "desert" | "beach" | "urban" | "forest"): THREE.CanvasTexture {
    const key = `ground_${type}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (typeof document === "undefined") return this.ssrDummy();
    return this.getGroundPbrMaps(type).map;
  }

  /** Procedural equirectangular sky dome with sunlit haze & natural layered clouds. */
  public getSkyTexture(env: "desert" | "beach" | "urban" | "forest", isNight: boolean): THREE.CanvasTexture {
    const key = `sky_${env}_${isNight ? "night" : "day"}`;
    if (this.cache.has(key)) return this.cache.get(key)!;
    if (typeof document === "undefined") return this.ssrDummy();

    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    if (isNight) {
      grad.addColorStop(0, "#040814");
      grad.addColorStop(0.45, "#0d1b2e");
      grad.addColorStop(0.82, "#1c2d45");
      grad.addColorStop(1, "#0b111c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);

      for (let i = 0; i < 420; i++) {
        const x = (i * 197 + (i % 11) * 29) % 1024;
        const y = (i * 83) % 320;
        const rad = i % 9 === 0 ? 1.5 : 0.8;
        ctx.fillStyle = i % 5 === 0 ? "rgba(219, 234, 254, 0.9)" : "rgba(255, 255, 255, 0.72)";
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      const moon = ctx.createRadialGradient(740, 108, 4, 740, 108, 64);
      moon.addColorStop(0, "rgba(255, 253, 240, 0.95)");
      moon.addColorStop(0.28, "rgba(191, 219, 254, 0.35)");
      moon.addColorStop(1, "rgba(191, 219, 254, 0)");
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(740, 108, 64, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const palette =
        env === "desert"
          ? ["#3a6ea5", "#7aa7d2", "#efe1ce", "#cfb48f"]
          : env === "beach"
          ? ["#1e6bb8", "#6fb0ea", "#e2f2fc", "#d4bf98"]
          : env === "urban"
          ? ["#355c84", "#789ec0", "#cedbe6", "#4b5563"]
          : ["#2364a8", "#6ea6db", "#d7e8df", "#365332"];

      grad.addColorStop(0, palette[0]);
      grad.addColorStop(0.52, palette[1]);
      grad.addColorStop(0.84, palette[2]);
      grad.addColorStop(1, palette[3]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1024, 512);

      // Soft cirrus / cumulus clouds above horizon
      for (let c = 0; c < 18; c++) {
        const cx = (c * 139 + 60) % 1024;
        const cy = 155 + ((c * 37) % 165);
        const rx = 55 + ((c * 17) % 55);
        const cloud = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
        cloud.addColorStop(0, "rgba(255, 255, 255, 0.32)");
        cloud.addColorStop(0.5, "rgba(255, 255, 255, 0.14)");
        cloud.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = cloud;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(2.4, 0.55);
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const sun = ctx.createRadialGradient(250, 130, 8, 250, 130, 150);
      sun.addColorStop(0, "rgba(255, 255, 240, 1)");
      sun.addColorStop(0.18, "rgba(255, 240, 195, 0.65)");
      sun.addColorStop(0.65, "rgba(255, 220, 155, 0.18)");
      sun.addColorStop(1, "rgba(255, 220, 155, 0)");
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(250, 130, 150, 0, Math.PI * 2);
      ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.cache.set(key, tex);
    return tex;
  }
}

export const proceduralTextures = new ProceduralTextureManager();
