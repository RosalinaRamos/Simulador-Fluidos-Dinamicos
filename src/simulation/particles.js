/**
 * Partículas trazadoras del fluido. Cada partícula se advecta a lo largo del eje de la tubería con la
 * velocidad local calculada por el motor físico (v = Q/A en cada tramo); la densidad lineal de partículas
 * resulta ∝ A, de modo que la continuidad (A₁v₁ = A₂v₂) se aprecia visualmente.
 * Perfil de velocidad opcional: laminar u/V = 2(1 − r²) · turbulento u/V = (1 − r)^(1/7) / 0,8167.
 * La posición radial y angular inicial de cada partícula es un dato puramente gráfico.
 */
import * as THREE from 'three';

export const ORDER = ['s', '1', 'r', '2'];
export const VIS_SCALE = 0.9;      // 1 m/s real → 0,9 unidades de escena por segundo

const STOPS = [[0, 0x0879c9], [0.33, 0x27d9f2], [0.6, 0x35d69a], [0.8, 0xffb454], [1, 0xff5d70]].map(([t, c]) => [t, new THREE.Color(c)]);
export function colormap(t, out = new THREE.Color()) {
  t = Math.min(1, Math.max(0, t));
  for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) { const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i]; return out.copy(c0).lerp(c1, (t - t0) / (t1 - t0)); }
  return out.copy(STOPS.at(-1)[1]);
}
export const COLORMAP_CSS = 'linear-gradient(90deg,#0879C9,#27D9F2 33%,#35D69A 60%,#FFB454 80%,#FF5D70)';

// Generador pseudoaleatorio determinista (solo para la distribución gráfica inicial)
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function createParticles(segs, count, D) {
  const geo = new THREE.SphereGeometry(0.03, 8, 6);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  const rnd = mulberry32(20261127);
  const len = Object.fromEntries(ORDER.map(k => [k, segs[k].lut.len]));
  const w = { s: len.s * D.s * D.s, '1': len['1'] * D['1'] * D['1'], r: len.r * D['1'] * D['2'], '2': len['2'] * D['2'] * D['2'] };
  const wSum = ORDER.reduce((t, k) => t + w[k], 0);
  const P = [];
  for (let i = 0; i < count; i++) {
    let u = rnd() * wSum, k = 's';
    for (const kk of ORDER) { if (u <= w[kk]) { k = kk; break; } u -= w[kk]; }
    P.push({ k, s: rnd() * len[k], rr: Math.sqrt(rnd()) * 0.86, a: rnd() * Math.PI * 2 });
  }
  // Flechas de dirección de flujo
  const arrowGeo = new THREE.ConeGeometry(0.055, 0.17, 12); arrowGeo.translate(0, 0.0, 0);
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x27d9f2, transparent: true, opacity: 0.6, depthWrite: false });
  const arrows = [];
  for (const k of ['s', '1', '2']) { const n = Math.max(2, Math.floor(len[k] / 1.25)); for (let i = 0; i < n; i++) arrows.push({ k, s: (i + 0.5) * len[k] / n }); }
  const arrowMesh = new THREE.InstancedMesh(arrowGeo, arrowMat, arrows.length); arrowMesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  const next = { s: '1', '1': 'r', r: '2', '2': 's' };

  function radiusAt(k, s) { const sg = segs[k]; return k === 'r' ? sg.r0 + (sg.r1 - sg.r0) * (s / sg.lut.len) : sg.radius; }

  function update(dt, F) {
    // F: { v:{s,'1','2'}, vr(frac), regime:{s,'1','2'}, profile:bool, colorMode, scalar(k, frac), smin, smax }
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      const frac = p.s / len[p.k];
      let v = p.k === 'r' ? F.vr(frac) : F.v[p.k];
      if (F.profile) {
        const reg = F.regime[p.k === 'r' ? '2' : p.k];
        v *= reg === 'laminar' ? 2 * (1 - p.rr * p.rr) : Math.pow(Math.max(1e-4, 1 - p.rr), 1 / 7) / 0.8167;
      }
      p.s += v * VIS_SCALE * dt;
      while (p.s > len[p.k]) { p.s -= len[p.k]; p.k = next[p.k]; }
      const L = segs[p.k].lut, idx = L.at(p.s), R = radiusAt(p.k, p.s) * 0.86;
      pos.copy(L.P[idx]).addScaledVector(L.N[idx], Math.cos(p.a) * p.rr * R).addScaledVector(L.B[idx], Math.sin(p.a) * p.rr * R);
      m4.makeTranslation(pos.x, pos.y, pos.z); mesh.setMatrixAt(i, m4);
      const val = F.colorMode === 'pressure' ? F.scalar(p.k, p.s / len[p.k]) : (p.k === 'r' ? F.vr(p.s / len.r) : F.v[p.k]) * (F.profile ? (F.regime[p.k === 'r' ? '2' : p.k] === 'laminar' ? 2 * (1 - p.rr * p.rr) : Math.pow(Math.max(1e-4, 1 - p.rr), 1 / 7) / 0.8167) : 1);
      mesh.setColorAt(i, colormap((val - F.smin) / Math.max(1e-9, F.smax - F.smin), col));
    }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    for (let i = 0; i < arrows.length; i++) {
      const a = arrows[i]; a.s += F.v[a.k] * VIS_SCALE * dt * 0.8;
      if (a.s > len[a.k]) a.s -= len[a.k];
      const L = segs[a.k].lut, idx = L.at(a.s);
      q.setFromUnitVectors(up, L.T[idx]);
      const s = segs[a.k].radius / 0.17; sc.set(s, s, s);
      m4.compose(L.P[idx], q, sc); arrowMesh.setMatrixAt(i, m4);
    }
    arrowMesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, arrowMesh, update, dispose() { geo.dispose(); mat.dispose(); arrowGeo.dispose(); arrowMat.dispose(); } };
}
