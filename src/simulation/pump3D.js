/**
 * Bomba centrífuga horizontal de aspiración axial acoplada a un motor eléctrico.
 * Eje de rotación: +X. Aspiración por −X; impulsión tangencial hacia +Y (desplazada +Z).
 * Vista de corte: plano de recorte z ≤ 0 aplicado a la carcasa para mostrar el rodete.
 */
import * as THREE from 'three';
import { cylX, flange } from './materials.js';

export function createPump(M, { clipPlane } = {}) {
  const group = new THREE.Group(); group.name = 'pump-assembly';
  const casingMats = [];
  const casingMat = M.paintBlue.clone(); casingMat.side = THREE.DoubleSide; casingMats.push(casingMat);
  if (clipPlane) casingMat.clippingPlanes = [clipPlane];

  // ── Carcasa (voluta aproximada por un toro + tapas) ──
  const pump = new THREE.Group(); pump.userData.componentId = 'pump';
  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 24, 64), casingMat);
  torus.rotation.y = Math.PI / 2; pump.add(torus);
  const coverF = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 48), casingMat); coverF.geometry.rotateZ(-Math.PI / 2); coverF.position.x = -0.13; pump.add(coverF);
  const coverB = coverF.clone(); coverB.position.x = 0.13; pump.add(coverB);
  // Cuello de voluta y tobera de impulsión (tangencial superior)
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.36, 0.26), casingMat); neck.position.set(0, 0.45, 0.25); pump.add(neck);
  const nozzleD = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.2, 32), casingMat); nozzleD.position.set(0, 0.68, 0.25); pump.add(nozzleD);
  const flD = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 32), M.steel); flD.position.set(0, 0.78, 0.25); pump.add(flD);
  // Tobera de aspiración axial
  const nozzleS = cylX(0.14, 0.17, 0.5, casingMat); nozzleS.position.x = -0.42; pump.add(nozzleS);
  const flS = flange(0.24, 0.04, M.steel); flS.position.x = -0.67; pump.add(flS);
  // Pernos de brida
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 8), M.darkSteel);
    b.rotation.z = Math.PI / 2; b.position.set(-0.67, Math.cos(a) * 0.2, Math.sin(a) * 0.2); pump.add(b);
  }
  // Pie de la bomba
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.5), M.paintBlue); foot.position.set(0, -0.55, 0); pump.add(foot);
  group.add(pump);

  // ── Rodete (visible en vista de corte) ──
  const impeller = new THREE.Group(); impeller.userData.componentId = 'impeller';
  const hub = cylX(0.07, 0.09, 0.2, M.impeller); impeller.add(hub);
  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 64), M.impeller); shroud.geometry.rotateZ(-Math.PI / 2); shroud.position.x = 0.06; impeller.add(shroud);
  const nBlades = 7;
  for (let i = 0; i < nBlades; i++) {
    // Álabe curvado hacia atrás: banda entre dos arcos en el plano (y, z)
    const sh = new THREE.Shape();
    const pts = [];
    for (let k = 0; k <= 12; k++) { const t = k / 12, r = 0.09 + 0.28 * t, a = -1.15 * t; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
    sh.moveTo(pts[0][0], pts[0][1]);
    pts.forEach(([x, y]) => sh.lineTo(x, y));
    for (let k = 12; k >= 0; k--) { const t = k / 12, r = 0.09 + 0.28 * t, a = -1.15 * t + 0.07; sh.lineTo(r * Math.cos(a), r * Math.sin(a)); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false });
    g.rotateY(Math.PI / 2);              // extrusión a lo largo de X
    const blade = new THREE.Mesh(g, M.impeller);
    blade.rotation.x = i / nBlades * Math.PI * 2; blade.position.x = -0.05;
    impeller.add(blade);
  }
  const eye = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.38, 48), M.impeller.clone());
  eye.material.transparent = true; eye.material.opacity = 0.35; eye.rotation.y = Math.PI / 2; eye.position.x = -0.055; impeller.add(eye);
  group.add(impeller);

  // ── Soporte de cojinetes, eje y acoplamiento ──
  const frame = cylX(0.13, 0.13, 0.36, M.paintBlue); frame.position.x = 0.34; group.add(frame);
  const frameFoot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 0.34), M.paintBlue); frameFoot.position.set(0.36, -0.42, 0); group.add(frameFoot);
  const shaft = cylX(0.035, 0.035, 0.42, M.steel); shaft.position.x = 0.62; group.add(shaft);
  const coupling = new THREE.Group();
  const c1 = cylX(0.1, 0.1, 0.07, M.darkSteel); c1.position.x = -0.04; coupling.add(c1);
  const c2 = cylX(0.1, 0.1, 0.07, M.darkSteel); c2.position.x = 0.04; coupling.add(c2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, b = cylX(0.012, 0.012, 0.16, M.brass); b.position.set(0, Math.cos(a) * 0.075, Math.sin(a) * 0.075); coupling.add(b); }
  coupling.position.x = 0.68; group.add(coupling);
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.32, 32, 1, true, 0, Math.PI), M.paintOrange);
  guard.geometry.rotateZ(-Math.PI / 2); guard.position.x = 0.68; group.add(guard);

  // ── Motor eléctrico ──
  const motor = new THREE.Group(); motor.userData.componentId = 'motor';
  const body = cylX(0.33, 0.33, 1.0, M.paintMotor, 48); body.position.x = 1.35; motor.add(body);
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * Math.PI * 2, fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.012), M.paintMotor);
    fin.position.set(1.35, Math.cos(a) * 0.36, Math.sin(a) * 0.36); fin.rotation.x = -a; motor.add(fin);
  }
  const bellF = cylX(0.3, 0.33, 0.08, M.darkSteel, 48); bellF.position.x = 0.82; motor.add(bellF);
  const fanCover = cylX(0.36, 0.34, 0.22, M.darkSteel, 48); fanCover.position.x = 1.96; motor.add(fanCover);
  for (let i = 0; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08 + i * 0.07, 0.008, 6, 40), M.steel); ring.rotation.y = Math.PI / 2; ring.position.x = 2.075; motor.add(ring); }
  const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.26), M.paintMotor); tbox.position.set(1.25, 0.42, 0); motor.add(tbox);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), new THREE.MeshStandardMaterial({ color: 0xd8dee6, metalness: 0.7, roughness: 0.3 })); plate.position.set(1.6, 0.05, 0.341); motor.add(plate);
  for (const x of [1.0, 1.7]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.62), M.paintMotor); f.position.set(x, -0.44, 0); motor.add(f); }
  // Ventilador (gira con el eje, visible a través de la rejilla)
  const fan = new THREE.Group();
  for (let i = 0; i < 6; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.26, 0.07), M.steel); bl.position.y = 0.14; const p = new THREE.Group(); p.add(bl); p.rotation.x = i / 6 * Math.PI * 2; fan.add(p); }
  fan.position.x = 1.98; motor.add(fan);
  group.add(motor);

  // ── Bancada ──
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 0.95), M.darkSteel); base.position.set(0.7, -0.7, 0); base.userData.componentId = 'pump'; group.add(base);

  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  let angle = 0;
  return {
    group, impeller, casingMats, pumpGroup: pump, motor,
    setCut(on) {
      casingMats.forEach(m => { m.transparent = on; m.opacity = on ? 0.9 : 1; m.needsUpdate = true; m.clippingPlanes = on && clipPlane ? [clipPlane] : []; });
    },
    /** Rotación visual: ω_visual = ω_real / 25 (para que el giro sea perceptible) */
    update(dt, rpm) {
      angle += (rpm / 60) * 2 * Math.PI * dt / 25;
      impeller.rotation.x = angle; coupling.rotation.x = angle; fan.rotation.x = angle;
    },
  };
}
