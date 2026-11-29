/**
 * HYDROENERGY PRO · punto de entrada.
 * UCV · Ingeniería Mecánica Eléctrica · Principios de Máquinas Electromecánicas · Grupo 01
 */
import '@fontsource/manrope/400.css';
import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/unbounded/300.css';
import '@fontsource/unbounded/600.css';
import '@fontsource/unbounded/700.css';
import 'katex/dist/katex.min.css';
import './styles/global.css';
import './styles/landing.css';
import './styles/dashboard.css';
import './styles/animations.css';
import './styles/responsive.css';
import { gsap } from 'gsap';
import { store } from './core/store.js';
import { $, refreshIcons, sound, toast } from './core/ui.js';
import { createLanding } from './components/landing.js';
import { registerModule, buildNav, go, currentModule } from './components/navigation.js';
import { dashboardModule, STATE_TXT } from './components/dashboard.js';
import { continuityModule } from './modules/continuity.js';
import { bernoulliModule } from './modules/bernoulli.js';
import { pumpingModule } from './modules/pumping.js';
import { lossesModule } from './modules/losses.js';
import { accelerationModule } from './modules/acceleration.js';
import { performanceModule } from './modules/performance.js';
import { experimentsModule } from './modules/experiments.js';
import { resultsModule } from './modules/results.js';
import { theoryModule } from './modules/theory.js';

const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) document.body.classList.add('reduce-motion');

[dashboardModule, continuityModule, bernoulliModule, pumpingModule, lossesModule, accelerationModule, performanceModule, experimentsModule, resultsModule, theoryModule].forEach(registerModule);

let appReady = false;
const landing = createLanding({ onEnter: enterLab });
landing.setReduced(prefersReduced);
refreshIcons();
landing.intro();

async function enterLab() {
  const loader = $('#loader'), fill = $('#loader-fill'), step = $('#loader-step'), pct = $('#loader-pct');
  loader.hidden = false; gsap.fromTo(loader, { opacity: 0 }, { opacity: 1, duration: 0.3 });
  const steps = [['Inicializando motor físico…', () => store.commit(true)], ['Resolviendo el punto de operación…', () => store.updateLive(true)],
    ['Construyendo la navegación…', () => { if (!appReady) buildNav(); }], ['Construyendo la escena hidráulica 3D…', () => { $('#app').hidden = false; if (!appReady) go(location.hash.slice(1) || 'dashboard'); }],
    ['Compilando sombreadores y materiales…', () => {}], ['Preparando gráficas dinámicas…', () => {}]];
  for (let i = 0; i < steps.length; i++) {
    step.textContent = steps[i][0];
    await new Promise(r => requestAnimationFrame(() => setTimeout(r, 60)));
    try { steps[i][1](); } catch (e) { console.error(e); toast(`Error al inicializar: ${e.message}`, 'bad'); }
    const p = Math.round(100 * (i + 1) / steps.length); fill.style.width = p + '%'; pct.textContent = `${p} %`;
    await new Promise(r => setTimeout(r, document.body.classList.contains('reduce-motion') ? 20 : 160));
  }
  appReady = true; landing.hide();
  gsap.to(loader, { opacity: 0, duration: 0.45, onComplete: () => { loader.hidden = true; } });
  gsap.fromTo('#app', { opacity: 0, scale: 1.02 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out', clearProps: 'transform' });
  currentModule()?.onShow?.();
  setTimeout(() => toast('Laboratorio listo. Pulse «Iniciar simulación» para arrancar la bomba.', 'info', 5000), 700);
}

// Barra superior: estado de la bomba, reloj, sonido, movimiento reducido, portada
const pill = $('#pump-pill');
const setPill = (st) => { pill.className = 'pump-pill ' + ({ running: 'run', starting: 'ramp', stopping: 'ramp', paused: 'pause', noflow: 'noflow' }[st] || ''); $('#pump-pill-text').textContent = `Bomba ${STATE_TXT[st].toLowerCase()}`; };
store.on('state', setPill); setPill(store.sim.state);
store.on('state', (st) => { if (st === 'noflow') toast(store.result.note || 'No hay caudal en las condiciones actuales.', 'warn', 6000); });
setInterval(() => { $('#clock').textContent = new Date().toLocaleTimeString('es-PE'); }, 1000);
const soundBtns = [$('#btn-sound'), $('#btn-sound-app')];
soundBtns.forEach(b => b.addEventListener('click', () => {
  const on = sound.toggle();
  soundBtns.forEach(x => { x.setAttribute('aria-pressed', on); x.title = on ? 'Sonido (activado)' : 'Sonido (desactivado)'; x.innerHTML = `<i data-lucide="${on ? 'volume-2' : 'volume-x'}"></i>`; });
  refreshIcons(); if (on) sound.blip(740, 0.1, 0.05);
}));
const motionBtns = [$('#btn-motion'), $('#btn-motion-landing')];
const setReduced = (on) => {
  document.body.classList.toggle('reduce-motion', on); motionBtns.forEach(x => x.setAttribute('aria-pressed', on));
  landing.setReduced(on); dashboardModule.scene?.setReduced(on);
};
motionBtns.forEach(b => b.addEventListener('click', () => { const on = !document.body.classList.contains('reduce-motion'); setReduced(on); toast(on ? 'Efectos visuales reducidos.' : 'Efectos visuales completos.'); }));
if (prefersReduced) motionBtns.forEach(x => x.setAttribute('aria-pressed', true));
$('#btn-home').addEventListener('click', () => { $('#app').hidden = true; landing.show(); });

// Lazo principal de animación
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  store.tick(dt);
  landing.frame(dt);
  if (appReady && !$('#app').hidden) { const m = currentModule(); m?.frame?.(dt); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.__HEP__ = { store, modules: { dashboardModule, pumpingModule, experimentsModule }, go };
