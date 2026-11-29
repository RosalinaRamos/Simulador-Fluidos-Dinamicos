/** Burbujas en el depósito de descarga (efecto visual opcional; su tasa es proporcional al caudal) */
import * as THREE from 'three';

export function createBubbles(count = 70) {
  const geo = new THREE.SphereGeometry(0.035, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.frustumCulled = false;
  const origin = new THREE.Vector3(11.0, 7.35, 0.25), top = 7.68;
  let seed = 7;
  const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const B = Array.from({ length: count }, () => ({ p: origin.clone().add(new THREE.Vector3(r() * 1.4, r() * 0.3, (r() - 0.5) * 1.2)), v: 0.25 + r() * 0.35, s: 0.4 + r() * 0.9, alive: r() < 0.5 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  function update(dt, flow01) {
    for (let i = 0; i < B.length; i++) {
      const b = B[i];
      if (b.alive) { b.p.y += b.v * dt * (0.4 + flow01); b.p.x += Math.sin(b.p.y * 9 + i) * 0.002; if (b.p.y > top) b.alive = false; }
      else if (r() < flow01 * dt * 2.5) { b.alive = true; b.p.copy(origin).add(new THREE.Vector3(r() * 1.2 * flow01 + 0.05, (r() - 0.5) * 0.15, (r() - 0.5) * 0.25)); }
      const s = b.alive ? b.s : 0; sc.set(s, s, s);
      m4.compose(b.p, q, sc); mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}
