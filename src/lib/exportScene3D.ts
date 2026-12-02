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
      if (mat && !Array.isArray(mat) && (mat as THREE.Material).type === "MeshBasicMaterial") {
        const basic = mat as THREE.MeshBasicMaterial;
        if (basic.wireframe) {
          toRemove.push(obj);
          return;
        }
        mesh.material = new THREE.MeshStandardMaterial({
          color: basic.color.clone(),
          transparent: basic.transparent,
          opacity: basic.opacity,
          roughness: 0.5,
          metalness: 0.1,
        });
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
