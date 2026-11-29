/** Menú lateral y enrutado de módulos (hash) con transiciones */
import { gsap } from 'gsap';
import { $, h, refreshIcons, sound } from '../core/ui.js';

const registry = [];
let current = null;

export function registerModule(mod) { registry.push(mod); }
export function modules() { return registry; }

export function buildNav() {
  const nav = $('#nav');
  nav.innerHTML = registry.map((m, i) => `<a href="#${m.id}" data-id="${m.id}" title="${m.title}"><span class="n">${i + 1}</span><i data-lucide="${m.icon}"></i><span class="lbl">${m.title}</span></a>`).join('');
  const views = $('#views');
  registry.forEach(m => { const v = h(`<section class="view" id="view-${m.id}" aria-label="${m.title}"></section>`); views.appendChild(v); m.el = v; });
  refreshIcons();
  window.addEventListener('hashchange', () => go(location.hash.slice(1)));
  $('#sb-collapse').addEventListener('click', () => $('#app').classList.toggle('collapsed'));
  $('#menu-btn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  nav.addEventListener('click', () => $('#sidebar').classList.remove('open'));
}

export function go(id) {
  const m = registry.find(x => x.id === id) || registry[0];
  if (current === m) return;
  const prev = current; current = m;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.id === m.id));
  $('#module-title').textContent = m.title; $('#module-desc').textContent = m.desc;
  if (!m.mounted) { m.mount(m.el); m.mounted = true; refreshIcons(); }
  if (prev) { prev.el.classList.remove('on'); prev.onHide?.(); }
  m.el.classList.add('on');
  if (!document.body.classList.contains('reduce-motion')) {
    gsap.fromTo(m.el, { opacity: 0, y: 14, filter: 'blur(4px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out', clearProps: 'filter,transform' });
    gsap.fromTo(m.el.querySelectorAll('.panel, .kpi'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.035, ease: 'power2.out', clearProps: 'transform' });
  }
  m.onShow?.();
  if (location.hash.slice(1) !== m.id) history.replaceState(null, '', `#${m.id}`);
  document.querySelector('.views').scrollTop = 0;
  sound.blip(880, 0.05, 0.03);
}
export const currentModule = () => current;
