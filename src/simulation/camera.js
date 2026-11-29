import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const VIEWS = {
  general: { pos: [-3.2, 8.6, 19.5], target: [2.4, 3.2, 0] },
  pump: { pos: [-1.6, 2.4, 4.4], target: [0.5, 0.9, 0] },
  tank: { pos: [5.5, 9.5, 8.5], target: [11.5, 6.0, 0.2] },
  top: { pos: [2.0, 24, 0.5], target: [2.0, 0, 0] },
};

export function createCamera(dom, aspect) {
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 200);
  camera.position.set(...VIEWS.general.pos);
  const controls = new OrbitControls(camera, dom);
  controls.target.set(...VIEWS.general.target);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 1.5; controls.maxDistance = 55;
  controls.screenSpacePanning = true;
  let tween = null;
  function goTo(name, dur = 1.1) {
    const v = VIEWS[name]; if (!v) return;
    tween = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v.pos), t1: new THREE.Vector3(...v.target) };
  }
  function update(dt) {
    if (tween) {
      tween.t += dt; const k = Math.min(1, tween.t / tween.dur), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e);
      if (k >= 1) tween = null;
    }
    controls.update();
  }
  return { camera, controls, goTo, update };
}
