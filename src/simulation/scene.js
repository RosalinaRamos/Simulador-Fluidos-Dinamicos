/**
 * Escena principal 3D: sistema hidráulico industrial interactivo (Three.js / WebGL).
 * Sincronizada con el motor físico mediante el almacén de estado (store).
 */
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeMaterials } from './materials.js';
import { createPump } from './pump3D.js';
import { buildPipeline, PUMP_POS, label } from './pipeline.js';
import { createParticles, COLORMAP_CSS } from './particles.js';
import { createBubbles } from './waterFlow.js';
import { addLighting } from './lighting.js';
import { createCamera } from './camera.js';
import { fmt } from '../core/format.js';

export function createMainScene(container, store, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, reduced ? 1 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !reduced; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  container.appendChild(renderer.domElement);
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
  container.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x081a30);
  scene.fog = new THREE.Fog(0x081a30, 34, 80);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = reduced ? null : envTex;
  scene.environmentIntensity = 0.55;

  const M = makeMaterials();
  const cam = createCamera(renderer.domElement, 1);
  const lights = addLighting(scene, { shadows: !reduced });

  // Suelo y losas
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0x0a1a2e, roughness: 0.95, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(60, 60, 0x1f4a73, 0x123150); grid.material.transparent = true; grid.material.opacity = 0.35; grid.position.y = 0.002; scene.add(grid);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.08, 2.0), M.concrete); pad.position.set(0.7, 0.04, 0); pad.receiveShadow = true; scene.add(pad);
  const padA = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.08, 48), M.concrete); padA.position.set(-8, 0.04, -1.2); padA.receiveShadow = true; scene.add(padA);

  // Bomba
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const pump = createPump(M, { clipPlane });
  pump.group.position.copy(PUMP_POS); pump.group.position.y += 0.0;
  pump.group.traverse(o => { if (o.isMesh && o.position.y < -0.6 && o.geometry.type === 'BoxGeometry') {} });
  scene.add(pump.group);

  let pipe = null, particles = null, bubbles = createBubbles(); scene.add(bubbles.mesh);
  let particleCount = reduced ? 420 : 950;
  const labels = new THREE.Group(); scene.add(labels);
  let selected = null, helper = null, downAt = null;
  const L = {};
  function addLabel(key, html, pos, cls) { const o = label(html, cls); o.position.copy(pos); labels.add(o); L[key] = o; return o; }

  function build(params) {
    const D = { s: params.Ds_mm / 1000, '1': params.D1_mm / 1000, '2': params.D2_mm / 1000 };
    if (pipe) { scene.remove(pipe.root); disposeTree(pipe.root); }
    if (particles) { scene.remove(particles.mesh, particles.arrowMesh); particles.dispose(); }
    pipe = buildPipeline(M, D); scene.add(pipe.root);
    particles = createParticles(pipe.segs, particleCount, D);
    scene.add(particles.mesh, particles.arrowMesh);
    // Etiquetas
    labels.clear(); for (const k in L) delete L[k];
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    addLabel('tankA', 'Depósito A · aspiración', V(-8, 3.55, -1.2));
    addLabel('tankB', 'Depósito B · descarga', V(12, 8.75, 0.25));
    addLabel('pump', 'Bomba centrífuga', V(-0.4, 1.55, -1.1));
    addLabel('motor', 'Motor eléctrico', V(2.0, 1.25, -0.6));
    addLabel('check', 'Retención', V(1.25, 3.05, 0.25), 'label3d small');
    addLabel('valve', 'Válvula de compuerta', V(3.0, 3.85, 0.25), 'label3d small');
    addLabel('fm', 'FIT-01', V(4.7, 3.3, 0.25), 'label3d small');
    addLabel('red', 'Reducción', V(6.75, 2.95, 0.25), 'label3d small');
    addLabel('vS', 'v', V(-4.3, 1.25, -1.2)); addLabel('v1', 'v', V(2.1, 2.95, 0.25)); addLabel('v2', 'v', V(9.6, 4.8, 0.85));
    const goff = { 'PI-01': V(0, 0.32, 0), 'PI-02': V(0.75, 0.15, 0), 'PI-03': V(0.35, 0.42, 0), 'PI-04': V(0.8, 0.1, 0) };
    for (const [tag, g] of Object.entries(pipe.gauges)) addLabel(tag, tag, g.group.position.clone().add(goff[tag]));
    addLabel('zA', 'z', V(-9.7, 2.5, -1.2), 'label3d small'); addLabel('zB', 'z', V(13.6, 7.7, 0.25), 'label3d small');
    if (selected) select(null);
  }
  function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material?.map) c.material.map.dispose(); }); }

  build(store.params);
  let lastD = [store.params.Ds_mm, store.params.D1_mm, store.params.D2_mm].join();

  // Selección de componentes
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const selectCbs = new Set();
  function select(id, obj) {
    if (helper) { scene.remove(helper); helper.dispose?.(); helper = null; }
    selected = id;
    if (id && obj) { helper = new THREE.BoxHelper(obj, 0x27d9f2); helper.material.depthTest = false; helper.renderOrder = 10; scene.add(helper); }
    selectCbs.forEach(f => f(id));
  }
  renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', e => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam.camera);
    const hits = ray.intersectObjects([pipe.root, pump.group], true);
    for (const h of hits) {
      let o = h.object; while (o && !o.userData.componentId) o = o.parent;
      if (o) { select(o.userData.componentId, o); return; }
    }
    select(null);
  });
  renderer.domElement.addEventListener('pointermove', e => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, cam.camera);
    const h = ray.intersectObjects([pipe.root, pump.group], true).find(h => { let o = h.object; while (o && !o.userData.componentId) o = o.parent; return !!o; });
    renderer.domElement.style.cursor = h ? 'pointer' : 'grab';
  });

  // Estado visual
  const opts = { colorMode: 'velocity', profile: false, bubbles: true, labels: true, cut: false };
  let visible = true, time = 0, labelClock = 0, scalarFn = () => 0, pRange = [0, 1];

  function refreshScalars() {
    const r = store.result, sp = r.sp, pts = store.live.profilePts || r.profile.pts;
    const X = { s: [0, sp.Ls], '1': [sp.Ls, sp.Ls + sp.L1], r: [sp.Ls + sp.L1, sp.Ls + sp.L1], '2': [sp.Ls + sp.L1, sp.Ls + sp.L1 + sp.L2] };
    const xs = pts.map(p => p.x), ps = pts.map(p => p.P / 1000);
    pRange = [Math.min(...ps), Math.max(...ps)];
    scalarFn = (k, frac) => {
      const x = X[k][0] + (X[k][1] - X[k][0]) * frac;
      let i = 1; while (i < xs.length - 1 && xs[i] < x) i++;
      const x0 = xs[i - 1], x1 = xs[i], t = x1 > x0 ? (x - x0) / (x1 - x0) : 1;
      return ps[i - 1] + (ps[i] - ps[i - 1]) * Math.min(1, Math.max(0, t));
    };
  }
  refreshScalars();
  store.on('params', () => {
    const d = [store.params.Ds_mm, store.params.D1_mm, store.params.D2_mm].join();
    if (d !== lastD) { lastD = d; build(store.params); }
    refreshScalars();
  });

  function updateLabels() {
    const lv = store.live, r = store.result;
    const set = (k, h) => { if (L[k]) L[k].userData.el.innerHTML = h; };
    set('vS', `v<sub>s</sub> <b>${fmt(lv.vs, 2)}</b> m/s`); set('v1', `v<sub>1</sub> <b>${fmt(lv.v1, 2)}</b> m/s`); set('v2', `v<sub>2</sub> <b>${fmt(lv.v2, 2)}</b> m/s`);
    set('PI-01', `PI-01 <b>${fmt(lv.P1 / 1000, 1)}</b> kPa`); set('PI-02', `PI-02 <b>${fmt(lv.P2 / 1000, 1)}</b> kPa`);
    set('PI-03', `PI-03 <b>${fmt(lv.P3 / 1000, 1)}</b> kPa`); set('PI-04', `PI-04 <b>${fmt(lv.P4 / 1000, 1)}</b> kPa`);
    set('pump', `Bomba · <b>${fmt(lv.N, 0)}</b> rpm · H <b>${fmt(lv.H, 1)}</b> m`);
    set('zA', `z<sub>A</sub> = ${fmt(r.sp.zA, 1)} m`); set('zB', `z<sub>B</sub> = ${fmt(r.sp.zB, 1)} m`);
    set('valve', `Válvula · K = ${fmt(r.sp.Kv, 2)}`);
  }

  function frame(dt) {
    if (!visible) return;
    time += dt;
    const lv = store.live, r = store.result, paused = store.sim.state === 'paused';
    const ddt = paused ? 0 : dt;
    cam.update(dt);
    pump.update(ddt, lv.N);
    const A = (D) => Math.PI * D * D / 4;
    const F = {
      v: { s: lv.vs, '1': lv.v1, '2': lv.v2 },
      vr: (f) => { const D = r.sp.D1 + (r.sp.D2 - r.sp.D1) * f; return lv.Q / A(D); },
      regime: { s: r.segs.s.regime, '1': r.segs.a.regime, '2': r.segs.b.regime },
      profile: opts.profile, colorMode: opts.colorMode, scalar: scalarFn,
      smin: opts.colorMode === 'pressure' ? pRange[0] : 0,
      smax: opts.colorMode === 'pressure' ? pRange[1] : Math.max(1, r.segs.s.v, r.segs.a.v, r.segs.b.v) * (opts.profile ? 1.35 : 1.15),
    };
    particles.update(ddt, F);
    const flow01 = Math.min(1, lv.Q / Math.max(1e-6, r.sp.Qmax * 0.6));
    if (opts.bubbles) bubbles.update(ddt, flow01); bubbles.mesh.visible = opts.bubbles;
    pipe.tankA.wave(time, 0.006 + 0.012 * flow01); pipe.tankB.wave(time, 0.008 + 0.03 * flow01);
    for (const [tag, g] of Object.entries(pipe.gauges)) g.setValue((lv[{ 'PI-01': 'P1', 'PI-02': 'P2', 'PI-03': 'P3', 'PI-04': 'P4' }[tag]] || 0) / 1000, dt);
    pipe.valve.wheel.rotation.y = -Math.log10(1 + r.sp.Kv) * 2.4;
    labelClock += dt;
    if (labelClock > 0.2) { labelClock = 0; updateLabels(); pipe.flowmeter.draw(lv.Q * 1000, lv.v1); if (opts.colorMode === 'pressure') refreshScalars(); }
    if (helper) helper.update();
    renderer.render(scene, cam.camera);
    if (opts.labels) labelRenderer.render(scene, cam.camera);
  }

  function resize() {
    const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); labelRenderer.setSize(w, h);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    cam.camera.aspect = w / h; cam.camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(container); resize();

  return {
    frame, resize, colormapCSS: COLORMAP_CSS,
    get pRange() { return pRange; },
    setVisible(v) { visible = v; if (v) resize(); },
    view: (n) => cam.goTo(n),
    setLabels(on) { opts.labels = on; labelRenderer.domElement.style.display = on ? '' : 'none'; },
    setCut(on) { opts.cut = on; pump.setCut(on); if (on) cam.goTo('pump'); },
    setColorMode(m) { opts.colorMode = m; refreshScalars(); },
    setProfile(on) { opts.profile = on; },
    setBubbles(on) { opts.bubbles = on; },
    setReduced(on) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, on ? 1 : 1.75));
      renderer.shadowMap.enabled = !on; lights.setShadows(!on); scene.environment = on ? null : envTex;
      scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      particleCount = on ? 420 : 950; build(store.params); resize();
    },
    onSelect(cb) { selectCbs.add(cb); },
    clearSelection: () => select(null),
    get opts() { return opts; },
    snapshot() { renderer.render(scene, cam.camera); return renderer.domElement.toDataURL('image/png'); },
  };
}
