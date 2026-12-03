"use client";

import * as THREE from "three";

export interface SceneExportBridge {
  getExportGroup: () => THREE.Group | null;
  getRenderer: () => THREE.WebGLRenderer | null;
}

const bridge: SceneExportBridge = {
  getExportGroup: () => null,
  getRenderer: () => null,
};

export function registerSceneExportBridge(next: Partial<SceneExportBridge>): void {
  if (next.getExportGroup) bridge.getExportGroup = next.getExportGroup;
  if (next.getRenderer) bridge.getRenderer = next.getRenderer;
}

export function getRegisteredExportGroup(): THREE.Group | null {
  return bridge.getExportGroup();
}

export function getRegisteredRenderer(): THREE.WebGLRenderer | null {
  return bridge.getRenderer();
}

function isRenderableTextureImage(img: unknown): boolean {
  if (!img || typeof img !== "object") return false;
  const candidate = img as { width?: number; height?: number; complete?: boolean };
  if (typeof candidate.complete === "boolean" && !candidate.complete) return false;
  return Number(candidate.width) > 0 && Number(candidate.height) > 0;
}

function sanitizeExportMaterial(mat: THREE.Material): THREE.Material {
  if (mat.type === "MeshBasicMaterial") {
    const basic = mat as THREE.MeshBasicMaterial;
    return new THREE.MeshStandardMaterial({
      color: basic.color.clone(),
      transparent: basic.transparent,
      opacity: basic.opacity,
      roughness: 0.5,
      metalness: 0.1,
    });
  }

  const cloned = mat.clone() as THREE.MeshStandardMaterial & Record<string, any>;
  const mapKeys = ["map", "normalMap", "roughnessMap", "bumpMap", "metalnessMap", "emissiveMap", "alphaMap", "aoMap"];
  for (const key of mapKeys) {
    const tex = cloned[key] as THREE.Texture | null | undefined;
    if (tex && !isRenderableTextureImage(tex.image)) {
      cloned[key] = null;
      cloned.needsUpdate = true;
    }
  }
  return cloned;
}

/** Clones design meshes cleanly for AR/VR export, excluding UI wireframes & site backdrop. */
export function cloneCleanExportRoot(source: THREE.Object3D, scaleFactor = 1): THREE.Group {
  source.updateMatrixWorld(true);
  const cloned = source.clone(true);

  const toRemove: THREE.Object3D[] = [];
  cloned.traverse((obj) => {
    if (obj.userData?.excludeFromExport) {
      toRemove.push(obj);
      return;
    }
    if ((obj as THREE.Light).isLight) {
      toRemove.push(obj);
      return;
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material;
      if (mat && !Array.isArray(mat)) {
        if (mat.type === "MeshBasicMaterial" && (mat as THREE.MeshBasicMaterial).wireframe) {
          toRemove.push(obj);
          return;
        }
        mesh.material = sanitizeExportMaterial(mat);
      } else if (Array.isArray(mat)) {
        mesh.material = mat.map((m) => sanitizeExportMaterial(m));
      }
    }
  });

  for (const node of toRemove) {
    node.parent?.remove(node);
  }

  const root = new THREE.Group();
  root.name = "MyPrefabRoomDesign";
  root.add(cloned);
  root.scale.setScalar(scaleFactor);
  root.updateMatrixWorld(true);

  // Center horizontally around [0, 0] and rest base on y = 0 for clean tabletop AR placement
  const box = new THREE.Box3().setFromObject(root);
  if (!box.isEmpty()) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    root.position.set(-center.x, -box.min.y, -center.z);
    root.updateMatrixWorld(true);
  }

  return root;
}

/** Measure exported design bounding dimensions in meters at the given scale factor. */
export function measureExportDimensionsMeters(
  source: THREE.Object3D,
  scaleFactor = 1
): { width: number; height: number; depth: number } {
  const root = cloneCleanExportRoot(source, scaleFactor);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return { width: 0, height: 0, depth: 0 };
  const size = new THREE.Vector3();
  box.getSize(size);
  return { width: size.x, height: size.y, depth: size.z };
}

/** Normalize tabletop AR scale so any cabin fits cleanly inside a ~28cm desk footprint for iOS Quick Look. */
export function computeTabletopScaleFactor(
  source: THREE.Object3D,
  targetMaxSpanMeters = 0.28
): number {
  const dims = measureExportDimensionsMeters(source, 1);
  const maxHorizontalSpan = Math.max(dims.width, dims.depth);
  if (!Number.isFinite(maxHorizontalSpan) || maxHorizontalSpan <= 0.1) {
    return 0.05;
  }
  return Math.min(0.08, Math.max(0.015, targetMaxSpanMeters / maxHorizontalSpan));
}

export async function exportObjectToGlbBlob(
  source: THREE.Object3D,
  scaleFactor = 1
): Promise<Blob> {
  const { GLTFExporter } = await import("three/examples/jsm/exporters/GLTFExporter.js");
  const exporter = new GLTFExporter();
  const root = cloneCleanExportRoot(source, scaleFactor);
  const buffer = await exporter.parseAsync(root, { binary: true, onlyVisible: true });
  if (buffer instanceof ArrayBuffer) {
    return new Blob([buffer], { type: "model/gltf-binary" });
  }
  return new Blob([JSON.stringify(buffer)], { type: "model/gltf+json" });
}

export async function exportObjectToUsdzBlob(
  source: THREE.Object3D,
  scaleFactor = 1
): Promise<Blob> {
  const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
  const exporter = new USDZExporter();
  const root = cloneCleanExportRoot(source, scaleFactor);
  const arraybuffer = await exporter.parse(root, { quickLookCompatible: true });
  return new Blob([new Uint8Array(arraybuffer)], { type: "model/vnd.usdz+zip" });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
