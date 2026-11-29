/**
 * Almacén de estado central: parámetros, resultados estacionarios del motor físico,
 * estado transitorio de la bomba (modelo de columna rígida) y bus de eventos.
 */
import * as P from '../physics/index.js';

const listeners = new Map();
const A = (D) => Math.PI * D * D / 4;

export const store = {
  params: { ...P.DEFAULT_PARAMS },
  pending: {},
  autoApply: true,
  result: null,
  sim: { state: 'stopped', Q: 0, N: 0, t: 0, dQdt: 0, resumeState: 'running' },
  live: {},
  history: [],
  cache: {},

  on(evt, fn) { if (!listeners.has(evt)) listeners.set(evt, new Set()); listeners.get(evt).add(fn); return () => listeners.get(evt).delete(fn); },
  emit(evt, data) { (listeners.get(evt) || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); },

  /** Cambia un parámetro (validado). Si la aplicación automática está activa, recalcula al instante. */
  setParam(key, value) {
    const num = typeof P.DEFAULT_PARAMS[key] === 'number';
    const v = num ? +value : value;
    if (num) { const err = P.validateValue(key, v); if (err) return err; }
    if (this.autoApply) { this.params[key] = v; this.commit(); }
    else { this.pending[key] = v; this.emit('pending', this.pending); }
    return null;
  },
  setParams(obj, { silent = false } = {}) {
    for (const [k, v] of Object.entries(obj)) this.params[k] = v;
    this.pending = {}; this.commit(silent);
  },
  apply() {
    if (!Object.keys(this.pending).length) return false;
    Object.assign(this.params, this.pending); this.pending = {}; this.emit('pending', this.pending); this.commit();
    return true;
  },
  reset() {
    this.params = { ...P.DEFAULT_PARAMS }; this.pending = {};
    this.sim = { state: 'stopped', Q: 0, N: 0, t: 0, dQdt: 0, resumeState: 'running' };
    this.history = []; this.commit(); this.emit('state', this.sim.state); this.emit('pending', this.pending);
  },
  commit(silent = false) {
    this.result = P.solveSystem(this.params);
    const sp = this.result.sp;
    this.cache = { sp, I: P.fluidInertance(sp), Hs: P.staticHead(sp) };
    this.updateLive(true);
    if (!silent) this.emit('params', this.result);
  },

  /* ── Control de la bomba ── */
  start() {
    if (this.sim.state === 'paused') { this.sim.state = this.sim.resumeState; this.emit('state', this.sim.state); return; }
    if (['starting', 'running', 'noflow'].includes(this.sim.state)) return;
    this.sim.state = 'starting'; this.emit('state', this.sim.state);
  },
  stop() {
    if (this.sim.state === 'stopped') return;
    this.sim.state = 'stopping'; this.emit('state', this.sim.state);
  },
  pause() {
    if (this.sim.state === 'paused') { this.start(); return; }
    if (this.sim.state === 'stopped') return;
    this.sim.resumeState = this.sim.state; this.sim.state = 'paused'; this.emit('state', this.sim.state);
  },
  get Ntarget() { return this.result.N; },

  /** Integración en tiempo real (RK4 con subpasos de 10 ms) */
  tick(dt) {
    const s = this.sim;
    if (s.state === 'paused' || s.state === 'stopped') return;
    dt = Math.min(dt, 0.1);
    const { sp, I, Hs } = this.cache, N0 = sp.N0;
    const Nt = this.Ntarget;
    const steps = Math.max(1, Math.ceil(dt / 0.01)), h = dt / steps;
    for (let i = 0; i < steps; i++) {
      if (s.state === 'stopping') s.N = Math.max(0, s.N - (N0 / 2.0) * h);
      else { const rate = (Math.max(Nt, N0) / 1.2) * h; s.N += Math.max(-rate, Math.min(rate, Nt - s.N)); }
      const r = P.transientStep(sp, s.Q, s.N, h, I, Hs);
      s.Q = r.Q; s.dQdt = r.dQdt; s.t += h;
    }
    const prev = s.state;
    if (s.state === 'stopping' && s.N <= 0 && s.Q < 1e-7) { s.state = 'stopped'; s.Q = 0; s.N = 0; }
    if (s.state === 'starting' && Math.abs(s.N - Nt) < 0.5 && Math.abs(s.dQdt) < 1e-5) s.state = this.result.Q > 0 ? 'running' : 'noflow';
    if (s.state === 'running' && this.result.Q <= 0 && s.Q < 1e-7) s.state = 'noflow';
    if (s.state === 'noflow' && this.result.Q > 0) s.state = 'starting';
    if (s.state === 'running' && (Math.abs(s.N - Nt) > 0.5 || Math.abs(s.Q - this.result.Q) > 1e-4 * Math.max(1e-3, this.result.Q))) s.state = 'starting';
    if (prev !== s.state) this.emit('state', s.state);
    this._acc = (this._acc || 0) + dt;
    if (this._acc >= 0.1) { this._acc = 0; this.updateLive(); }
  },

  /** Valores instantáneos (cuasiestacionarios) para indicadores, manómetros y etiquetas */
  updateLive(force = false) {
    const s = this.sim, r = this.result, sp = r.sp;
    const Q = s.Q, N = s.N;
    const H = N > 0 ? Math.max(0, P.pumpHead(sp, Q, N)) : 0;
    const prof = P.energyProfile(sp, Q, H);
    // Durante transitorios (o con la válvula de retención cerrada) el lado de impulsión aguas abajo de la
    // retención se refiere al depósito B: se marcha hacia atrás desde E_B. En régimen estacionario el
    // desfase es nulo y ambos sentidos de cálculo coinciden.
    const xChk = sp.Ls + 0.1 * sp.L1, off = prof.residual;
    if (Math.abs(off) > 1e-9) prof.pts = prof.pts.map(p => p.x > xChk + 1e-9 || (p.x >= xChk - 1e-9 && p.tag === 'Válvula de retención')
      ? { ...p, E: p.E - off, HGL: p.HGL - off, hp: p.hp - off, P: (p.hp - off) * sp.rho * sp.g } : p);
    const tag = (t) => prof.pts.find(p => p.tag && p.tag.startsWith(t));
    const gq = sp.rho * sp.g * Q;
    const Ph = gq * H, Pel = (N > 0 && Q > 0) ? Ph / sp.etaP / sp.etaM : 0;
    this.live = {
      Q, N, H, t: s.t,
      vs: Q / A(sp.Ds), v1: Q / A(sp.D1), v2: Q / A(sp.D2),
      P1: tag('Entrada bomba').P, P2: tag('Salida bomba').P, P3: tag('Antes de la reducción').P, P4: tag('Final del tramo 2').P,
      hL: prof.losses.hL, Ph, Pel, eta: Pel > 0 ? gq * this.cache.Hs / Pel : 0,
      a1: s.dQdt / A(sp.D1), profilePts: prof.pts,
    };
    const last = this.history.at(-1);
    if (force || !last || s.t - last.t >= 0.25) {
      this.history.push({ t: s.t, Q: Q * 1000, Pin: this.live.P1 / 1000, Pout: this.live.P2 / 1000, v: this.live.v1, Ph: Ph / 1000, hL: this.live.hL, eta: this.live.eta * 100, N });
      if (this.history.length > 240) this.history.shift();
    }
    this.emit('live', this.live);
  },
};
store.commit(true);
