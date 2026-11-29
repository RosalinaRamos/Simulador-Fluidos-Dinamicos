/**
 * Ecuación de Bernoulli (modelo ideal) y ecuación de la energía (modelo extendido)
 * entre las secciones 1 y 2 de un conducto de dos tramos (D1 → D2) con reducción intermedia.
 *   Ideal:     P₁/ρg + v₁²/2g + z₁ = P₂/ρg + v₂²/2g + z₂
 *   Extendido: P₁/ρg + v₁²/2g + z₁ + h_B = P₂/ρg + v₂²/2g + z₂ + h_T + h_L
 */
import { G } from './constants.js';
import { pipeSegment, minorHead, contractionK, expansionK } from './frictionLosses.js';

export function heads(P, v, z, rho, g = G) {
  const hp = P / (rho * g), hv = v * v / (2 * g);
  return { hp, hv, z, E: hp + hv + z };
}

export const SCENARIOS = {
  ideal:   { label: 'Ideal (sin pérdidas)', losses: false, pump: false, turbine: false },
  real:    { label: 'Real (con pérdidas)',  losses: true,  pump: false, turbine: false },
  pump:    { label: 'Real con bomba',       losses: true,  pump: true,  turbine: false },
  turbine: { label: 'Real con turbina',     losses: true,  pump: false, turbine: true },
};

/**
 * @param {object} p {P1_kPa, z1, z2, D1_mm, D2_mm, L, Q_Ls, eps_mm, rho, nu_e6, hB, hT, etaB, etaT}
 */
export function bernoulliCase(p, key) {
  const sc = SCENARIOS[key];
  const g = G, rho = p.rho, nu = p.nu_e6 * 1e-6, eps = p.eps_mm / 1000;
  const Q = p.Q_Ls / 1000, D1 = p.D1_mm / 1000, D2 = p.D2_mm / 1000, L = p.L;
  const half = L / 2;
  const s1 = pipeSegment({ Q, D: D1, L: half, eps, nu, g });
  const s2 = pipeSegment({ Q, D: D2, L: half, eps, nu, g });
  const Kr = D2 < D1 ? contractionK(D1, D2) : expansionK(D1, D2);
  const vr = D2 < D1 ? s2.v : s1.v;
  const hRed = minorHead(Kr, vr, g);
  const hB = sc.pump ? p.hB : 0, hT = sc.turbine ? p.hT : 0;
  const P1 = p.P1_kPa * 1e3;
  const E1 = P1 / (rho * g) + s1.hv + p.z1;
  const pts = [];
  const zAt = (x) => p.z1 + (p.z2 - p.z1) * x / L;
  const add = (x, v, E, tag) => {
    const hv = v * v / (2 * g), z = zAt(x);
    pts.push({ x, z, v, E, HGL: E - hv, P: (E - hv - z) * rho * g, tag });
  };
  // La bomba/turbina se ubica en x = L/4 (dentro del tramo 1)
  const xDev = L / 4;
  let E = E1;
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const x = half * i / n;
    if (i > 0) { const dx = half / n; if (sc.losses) E -= s1.hf * dx / half; }
    if (Math.abs(x - xDev) < 1e-9 && (hB || hT)) { add(x, s1.v, E, null); E += hB - hT; }
    add(x, s1.v, E, i === 0 ? 'Sección 1' : null);
  }
  if (sc.losses) E -= hRed;
  add(half, s2.v, E, 'Después de la reducción');
  for (let i = 1; i <= n; i++) {
    const x = half + half * i / n;
    if (sc.losses) E -= s2.hf / n;
    add(x, s2.v, E, i === n ? 'Sección 2' : null);
  }
  const end = pts[pts.length - 1];
  const hL = sc.losses ? s1.hf + s2.hf + hRed : 0;
  const PB = rho * g * Q * hB, PT = rho * g * Q * hT;
  return {
    key, label: sc.label, pts, P2: end.P, v1: s1.v, v2: s2.v, E1, E2: end.E, hL, hB, hT,
    hf1: s1.hf, hf2: s2.hf, hRed, Re1: s1.Re, Re2: s2.Re, f1: s1.f, f2: s2.f,
    powerPumpShaft: p.etaB > 0 ? PB / (p.etaB / 100) : 0, powerPumpHyd: PB,
    powerTurbineHyd: PT, powerTurbineShaft: PT * (p.etaT / 100),
    // Verificación: E1 + hB = E2 + hT + hL
    residual: E1 + hB - (end.E + hT + hL),
  };
}

export function bernoulliAll(p) {
  return Object.keys(SCENARIOS).map(k => bernoulliCase(p, k));
}

export const DEFAULT_BERNOULLI = Object.freeze({
  P1_kPa: 250, z1: 0, z2: 8, D1_mm: 100, D2_mm: 70, L: 60, Q_Ls: 15,
  eps_mm: 0.045, rho: 998.2, nu_e6: 1.004, hB: 15, hT: 6, etaB: 75, etaT: 85,
});
