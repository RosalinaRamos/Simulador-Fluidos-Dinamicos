import { createIcons, Droplets, Ruler, CircleCheck, OctagonAlert, TriangleAlert, Info, Activity, ArrowRightLeft, ArrowUpFromLine, BadgeCheck, BookOpenText, Box, Calculator, ChartBar, ChartColumn, ChartColumnStacked, ChartNoAxesGantt, ChartScatter, ChartSpline, CheckCheck, ChevronDown, CircleGauge, ClipboardPen, Cylinder, Droplet, Fan, FileChartColumn, FileDown, Flame, FlaskConical, Gauge, GitCompareArrows, GitMerge, House, Layers, LayoutDashboard, Lightbulb, List, ListChecks, Loader, Map, MapPin, Menu, MoveRight, Palette, PanelLeftClose, Pause, Percent, Play, Plus, Power, RotateCcw, Save, Scale, Scale3d, Scan, ScanEye, Scissors, Search, Sheet, Sigma, SlidersHorizontal, Sparkle, Sparkles, Square, Table, Tags, Trash2, Volume2, VolumeX, Waves, Wind, Workflow, X, Zap } from 'lucide';
const icons = { Droplets, Ruler, CircleCheck, OctagonAlert, TriangleAlert, Info, Activity, ArrowRightLeft, ArrowUpFromLine, BadgeCheck, BookOpenText, Box, Calculator, ChartBar, ChartColumn, ChartColumnStacked, ChartNoAxesGantt, ChartScatter, ChartSpline, CheckCheck, ChevronDown, CircleGauge, ClipboardPen, Cylinder, Droplet, Fan, FileChartColumn, FileDown, Flame, FlaskConical, Gauge, GitCompareArrows, GitMerge, House, Layers, LayoutDashboard, Lightbulb, List, ListChecks, Loader, Map, MapPin, Menu, MoveRight, Palette, PanelLeftClose, Pause, Percent, Play, Plus, Power, RotateCcw, Save, Scale, Scale3d, Scan, ScanEye, Scissors, Search, Sheet, Sigma, SlidersHorizontal, Sparkle, Sparkles, Square, Table, Tags, Trash2, Volume2, VolumeX, Waves, Wind, Workflow, X, Zap };
import katex from 'katex';
import { fmt } from './format.js';
import { store } from './store.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function refreshIcons(root) { createIcons({ icons, attrs: { 'stroke-width': 1.8 }, nameAttr: 'data-lucide', root }); }

/** Fórmula KaTeX (modo display por defecto) */
export function tex(src, display = true) { return katex.renderToString(src, { displayMode: display, throwOnError: false, output: 'html' }); }
export function renderTex(root = document) { $$('[data-tex]', root).forEach(n => { n.innerHTML = tex(n.dataset.tex, n.dataset.inline === undefined); }); }

/* ── Notificaciones ── */
const TOAST_ICON = { info: 'info', warn: 'triangle-alert', bad: 'octagon-alert', good: 'circle-check' };
export function toast(msg, type = 'info', ms = 3800) {
  const box = $('#toasts'); if (!box) return;
  const t = h(`<div class="toast ${type}"><i data-lucide="${TOAST_ICON[type]}"></i><div>${msg}</div></div>`);
  box.appendChild(t); refreshIcons(t);
  t.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 250, easing: 'ease-out' });
  setTimeout(() => { t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(6px)' }], { duration: 250 }).onfinish = () => t.remove(); }, ms);
}

/* ── Sonido opcional (síntesis WebAudio, desactivado por defecto) ── */
export const sound = {
  on: false, ctx: null,
  toggle() { this.on = !this.on; if (this.on && !this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); return this.on; },
  blip(f = 660, d = 0.07, v = 0.05) {
    if (!this.on || !this.ctx) return; const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = f; g.gain.value = v; o.connect(g).connect(c.destination);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + d); o.start(); o.stop(c.currentTime + d);
  },
  whoosh() {
    if (!this.on || !this.ctx) return; const c = this.ctx, n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 1.2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    n.buffer = b; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(300, c.currentTime); f.frequency.exponentialRampToValueAtTime(3000, c.currentTime + 1.0);
    const g = c.createGain(); g.gain.value = 0.08; n.connect(f).connect(g).connect(c.destination); n.start();
  },
};

/* ── Efecto de onda en botones ── */
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.btn'); if (!b || document.body.classList.contains('reduce-motion')) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height), sp = document.createElement('span');
  sp.className = 'ripple'; sp.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
  b.appendChild(sp); setTimeout(() => sp.remove(), 650); sound.blip(520 + Math.random() * 120);
});

/** Actualiza el relleno de un deslizador */
export function paintRange(inp) { const p = (inp.value - inp.min) / (inp.max - inp.min) * 100; inp.style.setProperty('--fill', `${p}%`); }

/**
 * Campo deslizador + número con validación.
 * opts: { key, label, unit, min, max, step, decimals, get(), set(v)→error|null, disabled }
 */
export function rangeField(o) {
  const id = `f-${o.key}-${Math.random().toString(36).slice(2, 7)}`;
  const node = h(`<div class="field" data-key="${o.key}">
    <div class="field-top"><label for="${id}">${o.label}</label>
      <span><input class="num" id="${id}" type="number" inputmode="decimal" step="${o.step}" min="${o.min}" max="${o.max}"><span class="unit">${o.unit || ''}</span></span></div>
    <input type="range" min="${o.min}" max="${o.max}" step="${o.step}" aria-label="${o.label}">
    <div class="err" hidden></div></div>`);
  const num = node.querySelector('.num'), rng = node.querySelector('input[type=range]'), err = node.querySelector('.err');
  const show = (v) => { num.value = (+v).toFixed(o.decimals ?? 2).replace(/\.?0+$/, m => m.startsWith('.') ? '' : m) || '0'; rng.value = v; paintRange(rng); };
  const commit = (v, fromRange) => {
    const e = o.set(+v);
    if (e) { num.classList.add('invalid'); err.textContent = e; err.hidden = false; if (fromRange) show(o.get()); }
    else { num.classList.remove('invalid'); err.hidden = true; }
  };
  rng.addEventListener('input', () => { num.value = rng.value; paintRange(rng); commit(rng.value, true); });
  num.addEventListener('change', () => commit(num.value));
  num.addEventListener('keydown', (e) => { if (e.key === 'Enter') commit(num.value); });
  show(o.get());
  node.sync = () => { if (document.activeElement !== num) show(o.get()); };
  node.setDisabled = (d) => { num.disabled = d; rng.disabled = d; node.style.opacity = d ? 0.55 : 1; };
  if (o.disabled) node.setDisabled(true);
  return node;
}

export function selectField(o) {
  const node = h(`<div class="field"><label>${o.label}</label><select>${Object.entries(o.options).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>`);
  const s = node.querySelector('select'); s.value = o.get();
  s.addEventListener('change', () => o.set(s.value));
  node.sync = () => { s.value = o.get(); };
  return node;
}

/** Campo vinculado a un parámetro del almacén global */
export function storeField(key, label, unit, min, max, step, decimals = 2) {
  return rangeField({ key, label, unit, min, max, step, decimals, get: () => store.pending[key] ?? store.params[key], set: (v) => store.setParam(key, v) });
}
export function readout(label, value, unit = '', cls = '') { return `<div class="ro ${cls}"><div class="l">${label}</div><div class="v">${value}<small>${unit}</small></div></div>`; }
export { fmt };
