/**
 * Bomba centrífuga: modelo parabólico documentado y leyes de afinidad.
 *   H_B(Q, N) = H₀ (N/N₀)² − k Q²,  con k = H₀ / Q_max²  (parámetros a N₀)
 * Es un modelo matemático didáctico, consistente con las leyes de semejanza
 * (Q ∝ N, H ∝ N²); NO representa la curva experimental de una bomba comercial.
 */
import { G } from './constants.js';

export function pumpCoeffs(sp) { return { H0: sp.H0, N0: sp.N0, k: sp.H0 / (sp.Qmax * sp.Qmax) }; }

export function pumpHead(sp, Q, N) {
  const r = N / sp.N0;
  return sp.H0 * r * r - (sp.H0 / (sp.Qmax * sp.Qmax)) * Q * Q;
}

/** Velocidad necesaria para que la curva modelo pase por (Q, H) */
export function requiredSpeed(sp, Q, H) {
  const k = sp.H0 / (sp.Qmax * sp.Qmax);
  const s = (H + k * Q * Q) / sp.H0;
  return s > 0 ? sp.N0 * Math.sqrt(s) : 0;
}

/** Leyes de afinidad (mismo rodete, distinta velocidad) */
export function affinity(Q1, H1, P1, N1, N2) {
  const r = N2 / N1;
  return { Q: Q1 * r, H: H1 * r * r, P: P1 * r * r * r };
}

/** Potencias y rendimientos de la bomba y del conjunto motor–bomba */
export function pumpPowers({ rho, g = G, Q, H, etaP, etaM, N }) {
  const Ph = rho * g * Q * H;                    // potencia hidráulica (útil de la bomba) [W]
  const Pshaft = etaP > 0 ? Ph / etaP : 0;       // potencia al eje (entrada a la bomba) [W]
  const Pelec = etaM > 0 ? Pshaft / etaM : 0;    // potencia eléctrica absorbida [W]
  const omega = 2 * Math.PI * N / 60;
  return {
    Ph, Pshaft, Pelec,
    lossPump: Pshaft - Ph, lossMotor: Pelec - Pshaft,
    torque: omega > 0 ? Pshaft / omega : 0, omega,
    etaGroup: etaP * etaM,
    wMass: g * H,          // energía específica por unidad de masa [J/kg]
    wWeight: H,            // energía por unidad de peso [J/N = m]
  };
}

/** Búsqueda del punto de operación: H_B(Q,N) = H_sys(Q). Bisección robusta. */
export function solveOperatingPoint(sp, N, Hsys) {
  const f = (Q) => pumpHead(sp, Q, N) - Hsys(Q);
  if (N <= 0) return { Q: 0, ok: false, reason: 'Bomba detenida (N = 0).' };
  if (f(0) <= 0) return { Q: 0, ok: false, reason: 'La carga de cierre de la bomba no supera la carga estática: no hay flujo (la válvula de retención permanece cerrada).' };
  let lo = 0, hi = sp.Qmax * N / sp.N0;
  let tries = 0;
  while (f(hi) > 0 && tries < 40) { hi *= 1.5; tries++; }
  if (f(hi) > 0) return { Q: 0, ok: false, reason: 'No se encontró intersección entre la curva de la bomba y la del sistema.' };
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (f(mid) > 0) lo = mid; else hi = mid;
    if (hi - lo < 1e-15 * Math.max(1, hi)) break;
  }
  const Q = 0.5 * (lo + hi);
  return { Q, ok: true, iterations: true, residual: f(Q) };
}
