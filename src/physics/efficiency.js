/**
 * Rendimiento energético: η = P_útil / P_entrada × 100
 * Distingue: rendimiento de la bomba (η_B = P_h/P_eje), del motor (η_M = P_eje/P_el),
 * del grupo motor–bomba (η_B·η_M) y de la instalación (P_útil/P_el, descuenta pérdidas en tuberías).
 */
import { solveSystem } from './energyBalance.js';

export const efficiency = (Pout, Pin) => (Pin > 0 ? (Pout / Pin) * 100 : 0);

export function efficiencySet(r) {
  return {
    pump: efficiency(r.Ph, r.Pshaft),
    motor: efficiency(r.Pshaft, r.Pelec),
    group: efficiency(r.Ph, r.Pelec),
    install: efficiency(r.Puseful, r.Pelec),
    hydraulicSystem: efficiency(r.Puseful, r.Ph),
  };
}

/** Flujos de potencia para el diagrama de Sankey (W) */
export function powerFlows(r) {
  return {
    Pelec: r.Pelec, lossMotor: r.lossMotor, Pshaft: r.Pshaft, lossPump: r.lossPump,
    Ph: r.Ph, lossMajor: r.PlossMajor, lossMinor: r.PlossMinor, useful: r.Puseful,
    closure: r.Pelec - (r.lossMotor + r.lossPump + r.PlossMajor + r.PlossMinor + r.Puseful),
  };
}

/** Curva de rendimiento de la instalación al variar la velocidad de la bomba */
export function performanceCurve(params, nPts = 26) {
  const out = [];
  const N0 = +params.N0;
  for (let i = 0; i <= nPts; i++) {
    const N = N0 * (0.55 + 0.65 * i / nPts);
    const r = solveSystem({ ...params, mode: 'operating', N_rpm: N });
    if (r.Q > 0) out.push({ N, Q: r.Q * 1000, H: r.H, Ph: r.Ph / 1000, Pel: r.Pelec / 1000, Pu: r.Puseful / 1000, eta: r.etaInstall * 100, hL: r.hL });
  }
  return out;
}
