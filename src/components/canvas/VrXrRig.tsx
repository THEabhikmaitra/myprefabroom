"use client";

import React, { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Lightweight headset controller rig active only during an active WebXR VR/AR session. */
export const VrXrRig: React.FC<{ active: boolean }> = ({ active }) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const added: THREE.Object3D[] = [];

    import("three/examples/jsm/webxr/XRControllerModelFactory.js")
      .then(({ XRControllerModelFactory }) => {
        if (cancelled) return;
        const factory = new XRControllerModelFactory();

        for (let i = 0; i < 2; i++) {
          const controller = gl.xr.getController(i);
          const grip = gl.xr.getControllerGrip(i);
          grip.add(factory.createControllerModel(grip));

          const rayGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(0, 0, -4),
          ]);
          const rayMat = new THREE.LineBasicMaterial({ color: 0x34d399 });
          controller.add(new THREE.Line(rayGeo, rayMat));

          scene.add(controller);
          scene.add(grip);
          added.push(controller, grip);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      for (const obj of added) {
        scene.remove(obj);
      }
    };
  }, [active, gl, scene]);

  return null;
};
