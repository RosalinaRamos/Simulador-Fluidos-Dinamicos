/** Materiales PBR compartidos de la escena industrial */
import * as THREE from 'three';

export function makeMaterials() {
  const M = {
    steel: new THREE.MeshStandardMaterial({ color: 0xaab7c6, metalness: 0.85, roughness: 0.32 }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x4a5a6c, metalness: 0.8, roughness: 0.4 }),
    paintBlue: new THREE.MeshStandardMaterial({ color: 0x0b6fb8, metalness: 0.55, roughness: 0.38 }),
    paintMotor: new THREE.MeshStandardMaterial({ color: 0x2c4a6b, metalness: 0.5, roughness: 0.45 }),
    paintOrange: new THREE.MeshStandardMaterial({ color: 0xffb454, metalness: 0.2, roughness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    paintRed: new THREE.MeshStandardMaterial({ color: 0xe0465a, metalness: 0.4, roughness: 0.45 }),
    paintYellow: new THREE.MeshStandardMaterial({ color: 0xf2c14e, metalness: 0.3, roughness: 0.5 }),
    concrete: new THREE.MeshStandardMaterial({ color: 0x1a2c44, metalness: 0.1, roughness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd6a85a, metalness: 0.9, roughness: 0.3 }),
    impeller: new THREE.MeshStandardMaterial({ color: 0xc9a46a, metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xbfefff, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1, clearcoatRoughness: 0.1 }),
    tankShell: new THREE.MeshPhysicalMaterial({ color: 0x9fd8ff, metalness: 0.1, roughness: 0.15, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, clearcoat: 1 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x1e88e5, metalness: 0, roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false }),
    waterPipe: new THREE.MeshBasicMaterial({ color: 0x1aa7e6, transparent: true, opacity: 0.12, depthWrite: false }),
    waterSurface: new THREE.MeshPhysicalMaterial({ color: 0x5fc8ff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide, clearcoat: 1 }),
    dial: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    needle: new THREE.MeshBasicMaterial({ color: 0xff3b4e }),
    black: new THREE.MeshStandardMaterial({ color: 0x0b1424, metalness: 0.4, roughness: 0.6 }),
    emissiveCyan: new THREE.MeshBasicMaterial({ color: 0x27d9f2 }),
  };
  return M;
}

/** Utilidad: cilindro orientado a lo largo del eje X */
export function cylX(r1, r2, len, mat, seg = 32) {
  const g = new THREE.CylinderGeometry(r1, r2, len, seg);
  g.rotateZ(-Math.PI / 2);
  return new THREE.Mesh(g, mat);
}
export function flange(r, thick, mat, axis = 'x') {
  const g = new THREE.CylinderGeometry(r, r, thick, 32);
  if (axis === 'x') g.rotateZ(-Math.PI / 2);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return new THREE.Mesh(g, mat);
}
