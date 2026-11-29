/** Conservación de la masa: Q = A·v, A = πD²/4, A₁v₁ = A₂v₂ */
export const area = (D) => Math.PI * D * D / 4;
export const velocity = (Q, D) => Q / area(D);
export const flowFromVelocity = (v, D) => v * area(D);
export const massFlow = (rho, Q) => rho * Q;

/**
 * Analiza dos secciones de un conducto en flujo estacionario incompresible.
 * @param {object} p {Q (m³/s) | v1 (m/s), D1, D2 (m), rho}
 */
export function continuityAnalysis({ Q, v1, D1, D2, rho = 998.2 }) {
  const A1 = area(D1), A2 = area(D2);
  const Qn = Q ?? flowFromVelocity(v1, D1);
  const V1 = Qn / A1, V2 = Qn / A2;
  const Q1 = A1 * V1, Q2 = A2 * V2;
  return {
    A1, A2, v1: V1, v2: V2, Q1, Q2, Q: Qn,
    mdot: rho * Qn,
    ratioV: V2 / V1, ratioA: A1 / A2,
    residual: Math.abs(Q1 - Q2) / Math.max(Qn, 1e-30), // verificación A₁v₁ = A₂v₂
  };
}
