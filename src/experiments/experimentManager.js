/** Gestión de escenarios guardados (persistencia local opcional) y ejecución de experimentos */
import { solveSystem } from '../physics/index.js';

const KEY = 'hydroenergy.scenarios.v1';
let list = [];
try { list = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { list = []; }
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* almacenamiento no disponible */ } };

export function summarize(r) {
  return { Q: r.Q * 1000, H: r.H, hL: r.hL, Pel: r.Pelec / 1000, Ph: r.Ph / 1000, eta: r.etaInstall * 100, N: r.N, v2: r.segs.b.v, Pout: r.Pout / 1000 };
}
export function saveScenario(name, params) {
  const r = solveSystem(params);
  const s = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name || `Escenario ${list.length + 1}`, date: new Date().toISOString(), params: { ...params }, ...summarize(r) };
  list.push(s); if (list.length > 12) list.shift(); persist(); return s;
}
export const scenarios = () => list;
export function removeScenario(id) { list = list.filter(s => s.id !== id); persist(); }
export function clearScenarios() { list = []; persist(); }

/** Datos experimentales introducidos por el usuario (pares Q–H medidos). Nunca se generan automáticamente. */
const EKEY = 'hydroenergy.experimental.v1';
let exp = [];
try { exp = JSON.parse(localStorage.getItem(EKEY) || '[]'); } catch { exp = []; }
export const experimentalData = () => exp;
export function addExperimental(Q, H, note = '') { exp.push({ x: +Q, y: +H, note, date: new Date().toISOString() }); try { localStorage.setItem(EKEY, JSON.stringify(exp)); } catch {} }
export function clearExperimental() { exp = []; try { localStorage.setItem(EKEY, '[]'); } catch {} }

/** Ejecuta un barrido paramétrico: devuelve filas calculadas */
export function runSweep(base, key, values, extra = {}) {
  return values.map(v => { const p = { ...base, ...extra, [key]: v }; const r = solveSystem(p); return { x: v, r }; });
}
