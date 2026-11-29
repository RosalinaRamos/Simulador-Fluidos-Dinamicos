/**
 * Instalación hidráulica 3D: depósitos, tuberías transparentes (diámetro visual ∝ diámetro real),
 * codos, válvulas, manómetros, caudalímetro y estructura soporte.
 * Esquema no a escala: las cotas reales del cálculo se muestran en etiquetas e información técnica.
 */
import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { cylX, flange } from './materials.js';

export const PUMP_POS = new THREE.Vector3(0, 0.7, 0);
export const visualRadius = (D_m) => 0.06 + D_m * 1.1;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const ROUTES = {
  s: [V(-6.42, 0.7, -1.2), V(-2.2, 0.7, -1.2), V(-2.2, 0.7, 0), V(-0.69, 0.7, 0)],
  '1': [V(0, 1.5, 0.25), V(0, 2.4, 0.25), V(6.5, 2.4, 0.25)],
  r: [V(6.5, 2.4, 0.25), V(7.0, 2.4, 0.25)],
  '2': [V(7.0, 2.4, 0.25), V(9.6, 2.4, 0.25), V(9.6, 7.35, 0.25), V(10.8, 7.35, 0.25)],
};

/** Polilínea con esquinas redondeadas → CurvePath parametrizado por longitud de arco */
export function roundedPath(pts, rc = 0.42) {
  const path = new THREE.CurvePath();
  let cur = pts[0].clone();
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (i < pts.length - 1) {
      const dIn = p.clone().sub(pts[i - 1]).normalize(), dOut = pts[i + 1].clone().sub(p).normalize();
      const a = p.clone().addScaledVector(dIn, -rc), b = p.clone().addScaledVector(dOut, rc);
      path.add(new THREE.LineCurve3(cur, a));
      path.add(new THREE.QuadraticBezierCurve3(a, p.clone(), b));
      cur = b;
    } else path.add(new THREE.LineCurve3(cur, p.clone()));
  }
  path.arcLengthDivisions = 800;
  return path;
}

/** Tabla de muestreo (posición, tangente, normal, binormal) a paso uniforme de longitud */
export function buildLUT(path, step = 0.02) {
  const len = path.getLength(), n = Math.max(2, Math.ceil(len / step));
  const P = [], T = [], N = [], B = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = path.getPointAt(u), t = path.getTangentAt(u).normalize();
    const ref = Math.abs(t.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const b = new THREE.Vector3().crossVectors(t, ref).normalize(), nn = new THREE.Vector3().crossVectors(b, t).normalize();
    P.push(p); T.push(t); N.push(nn); B.push(b);
  }
  return { len, n, P, T, N, B, at(s) { const i = Math.min(n, Math.max(0, Math.round(s / len * n))); return i; } };
}

function makeDialTexture(tag, min, max, unit) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f9fc'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#0b1f36'; g.lineWidth = 6; g.stroke();
  // Arco de colores (zona de trabajo)
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  g.lineWidth = 9; g.strokeStyle = '#35D69A'; g.beginPath(); g.arc(128, 128, 100, a0, a0 + (a1 - a0) * 0.7); g.stroke();
  g.strokeStyle = '#FFB454'; g.beginPath(); g.arc(128, 128, 100, a0 + (a1 - a0) * 0.7, a0 + (a1 - a0) * 0.88); g.stroke();
  g.strokeStyle = '#FF5D70'; g.beginPath(); g.arc(128, 128, 100, a0 + (a1 - a0) * 0.88, a1); g.stroke();
  g.fillStyle = '#0b1f36'; g.strokeStyle = '#0b1f36'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ticks = 10;
  for (let i = 0; i <= ticks * 5; i++) {
    const t = i / (ticks * 5), a = a0 + (a1 - a0) * t, major = i % 5 === 0;
    g.lineWidth = major ? 3 : 1.2; const r1 = major ? 84 : 90;
    g.beginPath(); g.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke();
    if (major) { g.font = 'bold 17px Manrope, Arial'; g.fillText(String(Math.round(min + (max - min) * t)), 128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); }
  }
  g.font = 'bold 18px Manrope, Arial'; g.fillText(unit, 128, 170);
  g.font = 'bold 20px Manrope, Arial'; g.fillStyle = '#0879C9'; g.fillText(tag, 128, 196);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

function makeGauge(M, tag, min, max) {
  const grp = new THREE.Group(); grp.userData.componentId = tag;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 40), M.darkSteel); body.rotation.x = Math.PI / 2; grp.add(body);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.014, 10, 40), M.steel); bezel.position.z = 0.04; grp.add(bezel);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.155, 48), new THREE.MeshBasicMaterial({ map: makeDialTexture(tag, min, max, 'kPa') })); face.position.z = 0.041; grp.add(face);
  const ng = new THREE.BoxGeometry(0.012, 0.12, 0.006); ng.translate(0, 0.05, 0);
  const needle = new THREE.Mesh(ng, M.needle); needle.position.z = 0.047; grp.add(needle);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.016, 16), M.black); cap.position.z = 0.051; grp.add(cap);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.158, 40), M.glass); glass.position.z = 0.055; grp.add(glass);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 12), M.brass); stem.position.y = -0.27; grp.add(stem);
  const hexn = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 6), M.brass); hexn.position.y = -0.36; grp.add(hexn);
  let shown = (min + max) / 2;
  return {
    group: grp, needle, min, max,
    setValue(kPa, dt = 1 / 60) {
      shown += (kPa - shown) * Math.min(1, dt * 6);         // amortiguación visual de la aguja
      const fr = Math.min(1.03, Math.max(-0.03, (shown - min) / (max - min)));
      needle.rotation.z = THREE.MathUtils.degToRad(135 - fr * 270);
    },
  };
}

function makeFlowmeter(M, r) {
  const grp = new THREE.Group(); grp.userData.componentId = 'flowmeter';
  const body = cylX(r + 0.06, r + 0.06, 0.55, M.paintBlue); grp.add(body);
  for (const x of [-0.29, 0.29]) { const f = flange(r + 0.12, 0.05, M.steel); f.position.x = x; grp.add(f); }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16), M.paintBlue); neck.position.y = r + 0.15; grp.add(neck);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.24), M.paintMotor); head.position.y = r + 0.38; grp.add(head);
  const c = document.createElement('canvas'); c.width = 256; c.height = 160;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.225), new THREE.MeshBasicMaterial({ map: tex })); screen.position.set(0, r + 0.38, 0.121); grp.add(screen);
  const draw = (Q_Ls, v) => {
    const g = c.getContext('2d');
    g.fillStyle = '#04121f'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#27D9F2'; g.font = 'bold 20px Manrope, Arial'; g.fillText('FIT-01  CAUDAL', 14, 30);
    g.fillStyle = '#e9fbff'; g.font = 'bold 58px Manrope, Arial'; g.fillText(Q_Ls.toFixed(2), 14, 98);
    g.fillStyle = '#9AAFC4'; g.font = 'bold 20px Manrope, Arial'; g.fillText('L/s', 196, 98);
    g.fillStyle = '#35D69A'; g.font = 'bold 19px Manrope, Arial'; g.fillText(`v = ${v.toFixed(2)} m/s`, 14, 138);
    tex.needsUpdate = true;
  };
  draw(0, 0);
  return { group: grp, draw };
}

function makeGateValve(M, r) {
  const grp = new THREE.Group(); grp.userData.componentId = 'valve';
  const body = new THREE.Mesh(new THREE.SphereGeometry(r + 0.12, 24, 16), M.paintRed); body.scale.set(1.2, 1.1, 0.9); grp.add(body);
  for (const x of [-0.24, 0.24]) { const f = flange(r + 0.12, 0.05, M.steel); f.position.x = x; grp.add(f); }
  const bonnet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.38, 20), M.paintRed); bonnet.position.y = r + 0.3; grp.add(bonnet);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 10), M.steel); stem.position.y = r + 0.62; grp.add(stem);
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.022, 10, 36), M.paintRed); rim.rotation.x = Math.PI / 2; wheel.add(rim);
  for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.018, 0.018), M.paintRed); sp.rotation.y = i * Math.PI / 4; wheel.add(sp); }
  wheel.position.y = r + 0.72; grp.add(wheel);
  return { group: grp, wheel };
}

function makeCheckValve(M, r) {
  const grp = new THREE.Group(); grp.userData.componentId = 'check';
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, r * 2 + 0.16, r * 2 + 0.12), M.darkSteel); grp.add(body);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), M.steel); cover.position.y = r + 0.12; grp.add(cover);
  for (const x of [-0.24, 0.24]) { const f = flange(r + 0.12, 0.05, M.steel); f.position.x = x; grp.add(f); }
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 3), M.emissiveCyan); arrow.rotation.z = -Math.PI / 2; arrow.position.set(0.02, 0, r + 0.065); grp.add(arrow);
  return { group: grp };
}

function makeTank(M, { radius, height, waterLevel, id }) {
  const grp = new THREE.Group(); grp.userData.componentId = id;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 64, 1, true), M.tankShell); shell.position.y = height / 2; grp.add(shell);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.06, 64), M.darkSteel); bottom.position.y = 0.03; grp.add(bottom);
  for (const y of [0.06, height * 0.5, height]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.035, 10, 64), M.steel); ring.rotation.x = Math.PI / 2; ring.position.y = y; grp.add(ring); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rib = new THREE.Mesh(new THREE.BoxGeometry(0.04, height, 0.04), M.steel); rib.position.set(Math.cos(a) * radius, height / 2, Math.sin(a) * radius); grp.add(rib); }
  const water = new THREE.Mesh(new THREE.CylinderGeometry(radius - 0.03, radius - 0.03, waterLevel, 64), M.water); water.position.y = waterLevel / 2 + 0.06; grp.add(water);
  const sg = new THREE.CircleGeometry(radius - 0.03, 64, 0); sg.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(sg, M.waterSurface); surface.position.y = waterLevel + 0.06; grp.add(surface);
  const base = sg.attributes.position.array.slice();
  return {
    group: grp, surface,
    wave(t, amp) {
      const pos = sg.attributes.position, arr = pos.array;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], z = base[i * 3 + 2], d = Math.hypot(x, z);
        arr[i * 3 + 1] = amp * (Math.sin(d * 7 - t * 3.2) * 0.6 + Math.sin(x * 4 + t * 1.7) * 0.4);
      }
      pos.needsUpdate = true;
    },
  };
}

export function label(html, cls = 'label3d') {
  const el = document.createElement('div'); el.className = cls; el.innerHTML = html;
  const o = new CSS2DObject(el); o.userData.el = el; return o;
}

/**
 * Construye la instalación completa. `D` = diámetros reales (m) para el radio visual.
 */
export function buildPipeline(M, D) {
  const root = new THREE.Group(); root.name = 'pipeline';
  const r = { s: visualRadius(D.s), '1': visualRadius(D['1']), '2': visualRadius(D['2']) };
  const segs = {};
  const shellMat = M.glass, waterMat = M.waterPipe;
  for (const key of ['s', '1', '2']) {
    const path = roundedPath(ROUTES[key]);
    const len = path.getLength(), tubSeg = Math.ceil(len * 14);
    const grp = new THREE.Group(); grp.userData.componentId = key === 's' ? 'suction' : key === '1' ? 'seg1' : 'seg2';
    const shell = new THREE.Mesh(new THREE.TubeGeometry(path, tubSeg, r[key], 28, false), shellMat); grp.add(shell);
    const water = new THREE.Mesh(new THREE.TubeGeometry(path, tubSeg, r[key] * 0.9, 20, false), waterMat); grp.add(water);
    // Bridas en extremos y juntas cada ~2,2 m de recorrido
    const nJ = Math.max(2, Math.floor(len / 2.2));
    for (let j = 0; j <= nJ; j++) {
      const u = j / nJ, p = path.getPointAt(u), t = path.getTangentAt(u);
      const fl = new THREE.Mesh(new THREE.CylinderGeometry(r[key] + 0.06, r[key] + 0.06, 0.05, 32), M.steel);
      fl.position.copy(p); fl.quaternion.setFromUnitVectors(V(0, 1, 0), t.clone().normalize()); fl.castShadow = true; grp.add(fl);
    }
    root.add(grp);
    segs[key] = { path, lut: buildLUT(path), group: grp, radius: r[key] };
  }
  // Reducción concéntrica (cono)
  const red = new THREE.Group(); red.userData.componentId = 'reducer';
  const cone = cylX(r['1'], r['2'], 0.5, M.glass, 32); cone.position.set(6.75, 2.4, 0.25); red.add(cone);
  const coneW = cylX(r['1'] * 0.9, r['2'] * 0.9, 0.5, M.waterPipe, 24); coneW.position.copy(cone.position); red.add(coneW);
  for (const [x, rr] of [[6.5, r['1']], [7.0, r['2']]]) { const f = flange(rr + 0.07, 0.05, M.steel); f.position.set(x, 2.4, 0.25); red.add(f); }
  root.add(red);
  segs.r = { path: roundedPath(ROUTES.r), radius: (r['1'] + r['2']) / 2, r0: r['1'], r1: r['2'] };
  segs.r.lut = buildLUT(segs.r.path);

  // Válvulas, caudalímetro y manómetros
  const check = makeCheckValve(M, r['1']); check.group.position.set(1.25, 2.4, 0.25); root.add(check.group);
  const valve = makeGateValve(M, r['1']); valve.group.position.set(3.0, 2.4, 0.25); root.add(valve.group);
  const fm = makeFlowmeter(M, r['1']); fm.group.position.set(4.7, 2.4, 0.25); root.add(fm.group);
  const gauges = {
    'PI-01': makeGauge(M, 'PI-01', -100, 200),
    'PI-02': makeGauge(M, 'PI-02', 0, 500),
    'PI-03': makeGauge(M, 'PI-03', 0, 500),
    'PI-04': makeGauge(M, 'PI-04', 0, 500),
  };
  gauges['PI-01'].group.position.set(-1.35, 0.7 + r.s + 0.4, 0);
  gauges['PI-02'].group.position.set(0, 2.0, 0.25 + r['1'] + 0.05); gauges['PI-02'].group.rotation.x = 0; // montaje lateral
  gauges['PI-02'].group.children.at(-1).visible = gauges['PI-02'].group.children.at(-2).visible = false;
  gauges['PI-03'].group.position.set(6.15, 2.4 + r['1'] + 0.4, 0.25);
  gauges['PI-04'].group.position.set(9.6, 6.3, 0.25 + r['2'] + 0.05);
  gauges['PI-04'].group.children.at(-1).visible = gauges['PI-04'].group.children.at(-2).visible = false;
  Object.values(gauges).forEach(g => root.add(g.group));

  // Depósitos
  const tankA = makeTank(M, { radius: 1.55, height: 3.0, waterLevel: 2.35, id: 'tankA' });
  tankA.group.position.set(-8, 0, -1.2); root.add(tankA.group);
  const tankB = makeTank(M, { radius: 1.25, height: 3.2, waterLevel: 2.65, id: 'tankB' });
  tankB.group.position.set(12, 5.0, 0.25); root.add(tankB.group);
  // Torre del depósito elevado
  const tower = new THREE.Group(); tower.userData.componentId = 'tankB';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5.0, 0.16), M.darkSteel); leg.position.set(12 + x * 0.95, 2.5, 0.25 + z * 0.95); tower.add(leg); }
  for (const y of [1.2, 2.5, 3.8]) for (const [a, b, rot] of [[0, -0.95, 0], [0, 0.95, 0], [-0.95, 0, Math.PI / 2], [0.95, 0, Math.PI / 2]]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.07), M.darkSteel); br.position.set(12 + a, y, 0.25 + b); br.rotation.y = rot; tower.add(br);
  }
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.1, 2.9), M.steel); deck.position.set(12, 4.97, 0.25); tower.add(deck);
  for (let i = 0; i < 17; i++) { const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), M.paintYellow); rung.rotation.z = Math.PI / 2; rung.position.set(12, 0.3 + i * 0.29, 1.32); tower.add(rung); }
  for (const x of [-0.25, 0.25]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 5.0, 0.04), M.paintYellow); rail.position.set(12 + x, 2.5, 1.32); tower.add(rail); }
  root.add(tower);
  // Soportes de tubería
  for (const x of [2.1, 5.6, 8.3]) {
    const s = new THREE.Group(); s.userData.componentId = 'seg1';
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4 - r['1'], 0.1), M.darkSteel); col.position.set(x, (2.4 - r['1']) / 2, 0.25); s.add(col);
    const sad = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.4), M.darkSteel); sad.position.set(x, 2.4 - r['1'] - 0.03, 0.25); s.add(sad);
    root.add(s);
  }
  for (const y of [3.8, 5.6]) { const cl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.0), M.darkSteel); cl.position.set(9.6, y, 0.25 - 0.5); root.add(cl); }
  const pipeSupportS = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7 - r.s, 0.12), M.darkSteel); pipeSupportS.position.set(-4.2, (0.7 - r.s) / 2, -1.2); root.add(pipeSupportS);

  root.traverse(o => { if (o.isMesh && o.material !== M.glass && o.material !== M.waterPipe && o.material !== M.tankShell && o.material !== M.water) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, segs, gauges, flowmeter: fm, valve, check, tankA, tankB };
}
