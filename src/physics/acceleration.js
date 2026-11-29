/**
 * Aceleración del fluido.
 *  · Aceleración media (temporal) de una partícula: a = (v₂ − v₁)/Δt
 *  · Aceleración convectiva en flujo estacionario: a_c = v ∂v/∂x (∂v/∂t = 0)
 *  · Aceleración local en régimen transitorio de toda la columna: ∂v/∂t (modelo de columna rígida)
 */
import { G } from './constants.js';
import { lossItems, staticHead, fluidInertance } from './energyBalance.js';
import { pumpHead } from './pumpCalculations.js';

export function meanAcceleration(v1, v2, dt) {
  if (!(dt > 0)) throw new RangeError('Δt debe ser positivo');
  const dv = v2 - v1;
  return { dv, a: dv / dt };
}

/** Movimiento uniformemente acelerado de la partícula durante Δt */
export function uniformMotion(v1, v2, dt, n = 60) {
  const a = (v2 - v1) / dt, out = [];
  for (let i = 0; i <= n; i++) { const t = dt * i / n; out.push({ t, v: v1 + a * t, x: v1 * t + 0.5 * a * t * t, a }); }
  return out;
}

/** Tobera cónica de diámetro lineal D(x): campo v(x), a_c(x) y trayectoria de una partícula */
export function nozzleField({ Q_Ls, Din_mm, Dout_mm, Ln }) {
  const Q = Q_Ls / 1000, Din = Din_mm / 1000, Dout = Dout_mm / 1000;
  const dD = (Dout - Din) / Ln;
  const D = (x) => Din + dD * x;
  const v = (x) => Q / (Math.PI * D(x) ** 2 / 4);
  const ac = (x) => -2 * v(x) ** 2 * dD / D(x);          // v dv/dx (analítica)
  const field = [];
  for (let i = 0; i <= 50; i++) { const x = Ln * i / 50; field.push({ x, D: D(x), v: v(x), a: ac(x) }); }
  // Trayectoria de la partícula: dx/dt = v(x), integración RK4
  const traj = [{ t: 0, x: 0, v: v(0), a: ac(0) }];
  let x = 0, t = 0;
  const T0 = Ln / v(0), dt = T0 / 400;
  while (x < Ln && traj.length < 5000) {
    const k1 = v(x), k2 = v(Math.min(Ln, x + dt * k1 / 2)), k3 = v(Math.min(Ln, x + dt * k2 / 2)), k4 = v(Math.min(Ln, x + dt * k3));
    x = Math.min(Ln, x + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6); t += dt;
    traj.push({ t, x, v: v(x), a: ac(x) });
  }
  const tTransit = t;
  return { field, traj, tTransit, vin: v(0), vout: v(Ln), aMeanParticle: (v(Ln) - v(0)) / tTransit, acMax: Math.max(...field.map(f => Math.abs(f.a))) };
}

/**
 * Arranque o parada del sistema principal. Modelo de columna rígida (sin compresibilidad, sin golpe de ariete):
 *   I · dQ/dt = H_B(Q, N(t)) − H_sys(Q),   I = Σ L_i/(g A_i)
 * La válvula de retención impide Q < 0. La rampa del motor es una hipótesis (arranque suave lineal).
 */
export function startupTransient(sp, { Ntarget, Q0 = 0, N0start = 0, tEnd = 12, dt = 0.005, rampUp = 1.2, rampDown = 2.0, stop = false }) {
  const I = fluidInertance(sp);
  const Hs = staticHead(sp);
  const Nof = (t) => stop ? Math.max(0, N0start * (1 - t / rampDown)) : Math.min(Ntarget, Ntarget * t / rampUp);
  const rhs = (Q, t) => {
    const N = Nof(t);
    const Hp = N > 0 ? pumpHead(sp, Math.max(Q, 0), N) : 0;
    const Hsys = Hs + (Q > 0 ? lossItems(sp, Q).hL : 0);
    let d = (Hp - Hsys) / I;
    if (Q <= 0 && d < 0) d = 0;          // válvula de retención cerrada
    return d;
  };
  const A1 = Math.PI * sp.D1 * sp.D1 / 4;
  const out = [];
  let Q = Q0, t = 0, k = 0;
  const every = Math.max(1, Math.round(0.05 / dt));
  while (t <= tEnd + 1e-9) {
    const d = rhs(Q, t);
    if (k % every === 0) out.push({ t, Q, N: Nof(t), v1: Q / A1, a1: d / A1, H: Nof(t) > 0 ? pumpHead(sp, Math.max(Q, 0), Nof(t)) : 0 });
    const k1 = d, k2 = rhs(Q + dt * k1 / 2, t + dt / 2), k3 = rhs(Q + dt * k2 / 2, t + dt / 2), k4 = rhs(Q + dt * k3, t + dt);
    Q = Math.max(0, Q + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6);
    t += dt; k++;
  }
  return { I, series: out };
}

/** Un paso de integración en tiempo real (usado por el lazo de animación) */
export function transientStep(sp, Q, N, dt, I, Hs) {
  const f = (q) => {
    const Hp = N > 0 ? pumpHead(sp, Math.max(q, 0), N) : 0;
    const Hsys = Hs + (q > 0 ? lossItems(sp, q).hL : 0);
    let d = (Hp - Hsys) / I; if (q <= 0 && d < 0) d = 0; return d;
  };
  const k1 = f(Q), k2 = f(Q + dt * k1 / 2), k3 = f(Q + dt * k2 / 2), k4 = f(Q + dt * k3);
  const Qn = Math.max(0, Q + dt * (k1 + 2 * k2 + 2 * k3 + k4) / 6);
  return { Q: Qn, dQdt: k1 };
}
