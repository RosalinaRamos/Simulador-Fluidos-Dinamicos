/** Escena 3D dedicada a la bomba centrífuga (vista de corte con rodete en rotación) */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeMaterials } from './materials.js';
import { createPump } from './pump3D.js';

export function createPumpScene(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true; renderer.shadowMap.enabled = true;
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a1d36);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
  scene.add(new THREE.HemisphereLight(0xbfe6ff, 0x0a1626, 0.7));
  const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(-3, 5, 4); d.castShadow = true; scene.add(d);
  const rim = new THREE.DirectionalLight(0x27d9f2, 0.7); rim.position.set(4, 2, -4); scene.add(rim);
  const M = makeMaterials();
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  const pump = createPump(M, { clipPlane: clip }); scene.add(pump.group); pump.setCut(true);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ color: 0x0c2240, roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.77; floor.receiveShadow = true; scene.add(floor);
  // Flechas de flujo: entrada axial y salida tangencial
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0x27d9f2 });
  const aIn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 16), arrowMat); aIn.rotation.z = -Math.PI / 2; aIn.position.set(-0.95, 0, 0); scene.add(aIn);
  const aOut = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 16), arrowMat.clone()); aOut.material.color.set(0x35d69a); aOut.position.set(0, 1.0, 0.25); scene.add(aOut);
  const cam = new THREE.PerspectiveCamera(38, 1, 0.05, 50); cam.position.set(-1.6, 1.2, 3.0);
  const ctr = new OrbitControls(cam, renderer.domElement); ctr.target.set(0.5, 0.1, 0); ctr.enableDamping = true; ctr.minDistance = 1; ctr.maxDistance = 8;
  let visible = false, t = 0;
  const resize = () => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(container); resize();
  return {
    setVisible(v) { visible = v; if (v) resize(); },
    setCut: (on) => pump.setCut(on),
    frame(dt, rpm, paused) {
      if (!visible) return; t += dt;
      pump.update(paused ? 0 : dt, rpm);
      const k = rpm > 0 ? 1 : 0; aIn.position.x = -0.95 + Math.sin(t * 3) * 0.05 * k; aOut.position.y = 1.0 + Math.sin(t * 3) * 0.05 * k;
      ctr.update(); renderer.render(scene, cam);
    },
  };
}
