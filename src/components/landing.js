/** Pantalla de inicio cinematográfica: campo de partículas 3D con conexiones, parallax y entrada animada */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { $, h, refreshIcons, tex, sound } from '../core/ui.js';
import { TEAM } from '../core/team.js';

export function createLanding({ onEnter }) {
  const canvas = $('#landing-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x061428, 0.018);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 200); cam.position.set(0, 0, 38);

  // Textura circular luminosa
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(160,240,255,0.85)'); grd.addColorStop(1, 'rgba(39,217,242,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64); const sprite = new THREE.CanvasTexture(c);

  // Polvo luminoso con centelleo (shader)
  const N = 2200, pos = new Float32Array(N * 3), seed = new Float32Array(N), size = new Float32Array(N), col = new Float32Array(N * 3);
  const palette = [new THREE.Color(0x27d9f2), new THREE.Color(0x0879c9), new THREE.Color(0xf5f8fc), new THREE.Color(0x5fb8ff)];
  let s = 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { pos[i * 3] = (rnd() - 0.5) * 120; pos[i * 3 + 1] = (rnd() - 0.5) * 70; pos[i * 3 + 2] = (rnd() - 0.5) * 90; seed[i] = rnd() * 100; size[i] = 0.6 + rnd() * 2.2; const cc = palette[Math.floor(rnd() * palette.length)]; col.set([cc.r, cc.g, cc.b], i * 3); }
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dust.setAttribute('seed', new THREE.BufferAttribute(seed, 1)); dust.setAttribute('size', new THREE.BufferAttribute(size, 1)); dust.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dustMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uTex: { value: sprite }, uPR: { value: renderer.getPixelRatio() }, uWarp: { value: 0 } },
    vertexShader: `attribute float seed; attribute float size; attribute vec3 color; uniform float uTime; uniform float uPR; uniform float uWarp; varying float vA; varying vec3 vC;
      void main(){ vec3 p = position; p.x += sin(uTime*0.07 + seed)*1.6; p.y += cos(uTime*0.05 + seed*1.3)*1.2; p.z += mod(uTime*(0.6+uWarp*40.0) + seed*3.0, 90.0) - 45.0 - position.z*0.0;
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * uPR * (1.0 + uWarp*3.0) * (28.0 / -mv.z); vA = 0.45 + 0.55*sin(uTime*1.6 + seed*7.0); vC = color; }`,
    fragmentShader: `uniform sampler2D uTex; varying float vA; varying vec3 vC; void main(){ vec4 t = texture2D(uTex, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dustPts = new THREE.Points(dust, dustMat); scene.add(dustPts);

  // Nodos con líneas de conexión
  const NN = 120, nodes = [], np = new Float32Array(NN * 3);
  for (let i = 0; i < NN; i++) { nodes.push({ p: new THREE.Vector3((rnd() - 0.5) * 70, (rnd() - 0.5) * 40, (rnd() - 0.5) * 30), v: new THREE.Vector3((rnd() - 0.5) * 1.2, (rnd() - 0.5) * 1.0, (rnd() - 0.5) * 0.8) }); }
  const nodeGeo = new THREE.BufferGeometry(); nodeGeo.setAttribute('position', new THREE.BufferAttribute(np, 3));
  const nodePts = new THREE.Points(nodeGeo, new THREE.PointsMaterial({ size: 0.9, map: sprite, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9fefff })); scene.add(nodePts);
  const maxSeg = NN * 6, lp = new Float32Array(maxSeg * 6), lc = new Float32Array(maxSeg * 6);
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lineGeo.setAttribute('color', new THREE.BufferAttribute(lc, 3));
  const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(lines);

  // Destellos ocasionales
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: 0xbff6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flare.scale.set(6, 6, 1); scene.add(flare);
  let flareT = 0;

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2; });
  const resize = () => { const w = innerWidth, hh = innerHeight; renderer.setSize(w, hh, false); cam.aspect = w / hh; cam.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  let visible = true, t = 0, reduced = false;
  function frame(dt) {
    if (!visible) return;
    t += reduced ? dt * 0.25 : dt; dustMat.uniforms.uTime.value = t;
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    cam.position.x = mouse.x * 4; cam.position.y = -mouse.y * 2.5; cam.lookAt(0, 0, 0);
    let k = 0;
    for (let i = 0; i < NN; i++) {
      const n = nodes[i]; if (!reduced) n.p.addScaledVector(n.v, dt);
      ['x', 'y', 'z'].forEach((a, j) => { const lim = [36, 21, 16][j]; if (Math.abs(n.p[a]) > lim) n.v[a] *= -1; });
      np[i * 3] = n.p.x; np[i * 3 + 1] = n.p.y; np[i * 3 + 2] = n.p.z;
    }
    for (let i = 0; i < NN && k < maxSeg; i++) for (let j = i + 1; j < NN && k < maxSeg; j++) {
      const d = nodes[i].p.distanceTo(nodes[j].p);
      if (d < 9) { const a = 1 - d / 9; lp.set([nodes[i].p.x, nodes[i].p.y, nodes[i].p.z, nodes[j].p.x, nodes[j].p.y, nodes[j].p.z], k * 6); lc.set([0.15 * a, 0.85 * a, 0.95 * a, 0.03 * a, 0.47 * a, 0.79 * a], k * 6); k++; }
    }
    lineGeo.setDrawRange(0, k * 2); lineGeo.attributes.position.needsUpdate = true; lineGeo.attributes.color.needsUpdate = true; nodeGeo.attributes.position.needsUpdate = true;
    flareT -= dt; if (flareT <= 0 && !reduced) { flareT = 2 + Math.random() * 3; const n = nodes[Math.floor(Math.random() * NN)]; flare.position.copy(n.p); gsap.fromTo(flare.material, { opacity: 0 }, { opacity: 0.9, duration: 0.25, yoyo: true, repeat: 1 }); }
    dustPts.rotation.y = t * 0.01;
    renderer.render(scene, cam);
  }

  // Tarjetas del equipo
  $('#team-grid').innerHTML = TEAM.map(m => `<li class="member"><div class="avatar"><img src="${m.photo}" alt="Fotografía de ${m.first} ${m.last}" loading="eager"></div><div class="m-name">${m.first}</div><div class="m-last">${m.last}</div><div class="m-career">Ingeniería Mecánica Eléctrica</div></li>`).join('');
  document.querySelectorAll('.member').forEach(card => {
    card.addEventListener('pointermove', (e) => { if (reduced) return; const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; card.style.transform = `translateY(-6px) rotateX(${-y * 8}deg) rotateY(${x * 10}deg)`; });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  // Título dividido en caracteres
  document.querySelectorAll('[data-split]').forEach(el => { el.innerHTML = [...el.textContent].map(ch => `<span class="ch">${ch}</span>`).join(''); });

  function intro() {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    if (reduced) { gsap.set('.course-chip, .brand .ch, #brand-sub, .tagline span, .btn-primary, .btn-ghost, .team-head, .member', { opacity: 1 }); return; }
    tl.to('.course-chip', { opacity: 1, y: 0, duration: 0.8, startAt: { y: -10 } }, 0.2)
      .from('.brand .ch', { opacity: 0, y: 60, rotateX: -90, z: -80, filter: 'blur(12px)', duration: 1.1, stagger: 0.055, ease: 'expo.out' }, 0.35)
      .to('.brand .ch', { opacity: 1, duration: 0.01 }, 0.35)
      .fromTo('#brand-sub', { opacity: 0, letterSpacing: '0.9em' }, { opacity: 1, letterSpacing: '0.42em', duration: 1.3 }, 1.4)
      .fromTo('.tagline span', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.45 }, 2.0)
      .fromTo('.btn-primary, .btn-ghost', { opacity: 0, y: 18, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, stagger: 0.12 }, 3.1)
      .fromTo('.team-head', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.6 }, 3.4)
      .fromTo('.member', { opacity: 0, y: 30, scale: 0.92 }, { opacity: 1, y: 0, scale: 1, duration: 0.8, stagger: 0.12, ease: 'back.out(1.6)', clearProps: 'transform' }, 3.6);
    gsap.to('.brand .ch', { textShadow: '0 0 30px rgba(39,217,242,.6)', duration: 2.4, repeat: -1, yoyo: true, ease: 'sine.inOut', delay: 4 });
  }

  // Modal «Conocer el proyecto»
  const modal = $('#modal-about');
  $('#about-content').innerHTML = `<div class="about"><h2 id="about-title">HYDROENERGY PRO</h2>
    <p class="lead">Laboratorio virtual tridimensional para estudiar el balance de energía en sistemas fluidodinámicos: cómo una bomba centrífuga accionada por un motor eléctrico transfiere energía al agua y cuánta se pierde en el camino.</p>
    <div class="about-grid">
      <div class="panel"><h3>Descripción</h3><p class="note">Instalación de bombeo entre dos depósitos, con tuberías de distinto diámetro, válvulas, accesorios e instrumentos. Cada valor mostrado procede de un motor de cálculo independiente en JavaScript. La escena 3D, las gráficas y los indicadores se sincronizan en tiempo real.</p></div>
      <div class="panel"><h3>Objetivo general</h3><p class="note">Analizar el balance de energía y el rendimiento de un sistema de bombeo mediante modelamiento matemático y simulación tridimensional interactiva.</p></div>
      <div class="panel"><h3>Alcance</h3><p class="note">Flujo unidimensional, estacionario e incompresible, con un modelo transitorio de columna rígida para el arranque y la parada. No es un solucionador CFD. Las hipótesis se documentan en cada módulo.</p></div></div>
    <h3>Objetivos específicos</h3><ul><li>Aplicar la conservación de la masa a tramos de distinta sección.</li><li>Formular la ecuación general de la energía con bomba, turbina y pérdidas.</li><li>Cuantificar las pérdidas primarias (Darcy–Weisbach y Colebrook) y las secundarias.</li><li>Determinar el punto de operación, las potencias y los rendimientos del conjunto motor–bomba y de la instalación.</li><li>Relacionar la cinemática del curso con la aceleración local y convectiva del fluido.</li></ul>
    <h3>Fundamentos científicos</h3><div class="eqs">
      <div class="formula">${tex('Q=A\\,v,\\qquad A_1v_1=A_2v_2')}</div>
      <div class="formula">${tex('\\tfrac{P_1}{\\rho g}+\\tfrac{v_1^2}{2g}+z_1+h_B=\\tfrac{P_2}{\\rho g}+\\tfrac{v_2^2}{2g}+z_2+h_T+h_L')}</div>
      <div class="formula">${tex('h_f=f\\tfrac{L}{D}\\tfrac{v^2}{2g},\\qquad h_m=K\\tfrac{v^2}{2g}')}</div>
      <div class="formula">${tex('P_h=\\rho g Q H,\\qquad \\eta=\\tfrac{P_{\\acute util}}{P_{entrada}}\\times100')}</div></div>
    <h3>Ficha académica</h3><p class="note">Universidad César Vallejo · Facultad de Ingeniería · Programa de Ingeniería Mecánica Eléctrica · Curso Principios de Máquinas Electromecánicas · Tema: Balance de energía en sistemas fluidodinámicos · Grupo 01.</p></div>`;
  const openModal = () => { modal.hidden = false; gsap.fromTo('.modal-card', { opacity: 0, y: 30, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power3.out' }); modal.querySelector('[data-close]').focus(); };
  const closeModal = () => gsap.to('.modal-card', { opacity: 0, y: 20, duration: 0.25, onComplete: () => { modal.hidden = true; } });
  $('#btn-about').addEventListener('click', openModal);
  modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });

  $('#btn-enter').addEventListener('click', () => {
    const b = $('#btn-enter'); b.classList.add('loading'); sound.whoosh();
    gsap.to(dustMat.uniforms.uWarp, { value: 1, duration: 1.1, ease: 'power2.in' });
    gsap.to('.landing-center, .landing-top, .landing-foot', { opacity: 0, scale: 1.04, filter: 'blur(6px)', duration: 0.8, ease: 'power2.in', delay: 0.15, onComplete: () => onEnter() });
  });
  refreshIcons();
  return {
    frame, intro,
    setReduced(v) { reduced = v; },
    hide() { visible = false; $('#landing').hidden = true; },
    show() {
      visible = true; $('#landing').hidden = false; dustMat.uniforms.uWarp.value = 0; $('#btn-enter').classList.remove('loading');
      gsap.set('.landing-center, .landing-top, .landing-foot', { opacity: 1, scale: 1, filter: 'none' });
    },
  };
}
