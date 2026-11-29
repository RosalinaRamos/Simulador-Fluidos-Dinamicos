import * as THREE from 'three';
export function addLighting(scene, { shadows = true } = {}) {
  const hemi = new THREE.HemisphereLight(0xbfe6ff, 0x0a1626, 0.65); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-10, 18, 12); sun.castShadow = shadows;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const c = sun.shadow.camera; c.left = -16; c.right = 18; c.top = 14; c.bottom = -10; c.near = 1; c.far = 50;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x27d9f2, 0.55); rim.position.set(14, 6, -12); scene.add(rim);
  const fill = new THREE.PointLight(0x0879c9, 18, 22, 2); fill.position.set(0, 4, 6); scene.add(fill);
  return { hemi, sun, rim, fill, setShadows(on) { sun.castShadow = on; } };
}
