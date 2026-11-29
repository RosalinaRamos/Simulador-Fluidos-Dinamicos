/**
 * Pérdidas de energía: Darcy–Weisbach (primarias) y K·v²/2g (secundarias).
 * Factor de fricción:
 *   · laminar (Re ≤ 2300): f = 64/Re
 *   · turbulento (Re ≥ 4000): ecuación implícita de Colebrook–White, resuelta por Newton–Raphson
 *   · transición (2300 < Re < 4000): interpolación lineal entre f(2300) laminar y f(4000) de Colebrook
 *     (hipótesis de ingeniería documentada; el régimen real es inestable en esta zona).
 */
import { G, RE_LAMINAR, RE_TURBULENT } from './constants.js';

export const reynolds = (v, D, nu) => Math.abs(v) * D / nu;

export function regime(Re) {
  if (Re <= RE_LAMINAR) return 'laminar';
  if (Re < RE_TURBULENT) return 'transición';
  return 'turbulento';
}

/** Swamee–Jain (explícita), usada como semilla y como contraste */
export function swameeJain(Re, rr) {
  return 0.25 / Math.pow(Math.log10(rr / 3.7 + 5.74 / Math.pow(Re, 0.9)), 2);
}

/** Haaland (explícita), solo como contraste */
export function haaland(Re, rr) {
  const t = -1.8 * Math.log10(Math.pow(rr / 3.7, 1.11) + 6.9 / Re);
  return 1 / (t * t);
}

/** Colebrook–White: 1/√f = −2 log10( ε/(3,7D) + 2,51/(Re√f) ) */
export function colebrook(Re, rr, tol = 1e-14, maxIt = 60) {
  let x = 1 / Math.sqrt(swameeJain(Re, rr));           // x = 1/√f
  const LN10 = Math.LN10;
  for (let i = 0; i < maxIt; i++) {
    const arg = rr / 3.7 + 2.51 * x / Re;
    const F = x + 2 * Math.log10(arg);
    const dF = 1 + (2 / LN10) * (2.51 / Re) / arg;
    const dx = F / dF;
    x -= dx;
    if (Math.abs(dx) < tol * Math.abs(x)) break;
  }
  return 1 / (x * x);
}

export function frictionFactor(Re, rr) {
  if (!(Re > 0)) return 0;
  if (Re <= RE_LAMINAR) return 64 / Re;
  if (Re >= RE_TURBULENT) return colebrook(Re, rr);
  const fl = 64 / RE_LAMINAR, ft = colebrook(RE_TURBULENT, rr);
  const t = (Re - RE_LAMINAR) / (RE_TURBULENT - RE_LAMINAR);
  return fl + t * (ft - fl);
}

/** hf = f (L/D) v²/2g */
export const darcyHead = (f, L, D, v, g = G) => f * (L / D) * v * v / (2 * g);
/** hm = K v²/2g */
export const minorHead = (K, v, g = G) => K * v * v / (2 * g);

/** Coeficientes de cambio de sección (referidos a la velocidad del tramo indicado) */
export function contractionK(Dup, Ddown) {   // contracción brusca, ref. velocidad aguas abajo
  const b = (Ddown / Dup) ** 2; return 0.42 * (1 - b);
}
export function expansionK(Dup, Ddown) {     // expansión brusca (Borda–Carnot), ref. velocidad aguas arriba
  const b = (Dup / Ddown) ** 2; return (1 - b) ** 2;
}

/** Cálculo completo de un tramo recto */
export function pipeSegment({ Q, D, L, eps, nu, g = G }) {
  const A = Math.PI * D * D / 4, v = Q / A;
  const Re = reynolds(v, D, nu), rr = eps / D;
  const f = frictionFactor(Re, rr);
  return {
    A, v, Re, rr, f, regime: regime(Re),
    fSJ: Re >= RE_TURBULENT ? swameeJain(Re, rr) : f,
    fH: Re >= RE_TURBULENT ? haaland(Re, rr) : f,
    hf: darcyHead(f, L, D, v, g), hv: v * v / (2 * g),
  };
}
