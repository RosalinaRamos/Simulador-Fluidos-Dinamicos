/**
 * Balance de energía mecánica en flujo estacionario e incompresible (ecuación general de la energía):
 *   P₁/ρg + v₁²/2g + z₁ + h_B = P₂/ρg + v₂²/2g + z₂ + h_T + h_L
 * Aplicado entre la superficie libre del depósito A (aspiración) y la del depósito B (descarga).
 *
 * Trazado hidráulico (simplificado, documentado):
 *   A ─ entrada ─ aspiración (Ds, Ls) ─ codo ─ BOMBA ─ codo ─ retención ─ tramo 1 (D1, L1, válvula) ─ reducción
 *     ─ tramo 2 (D2, L2, n codos, ΣK extra) ─ salida ─ B
 *   · Toma de aspiración a z = min(z_A − 0,5 m; 0); eje de la bomba en z = 0.
 *   · Tramo 1 horizontal a la cota del eje; tramo 2 asciende linealmente hasta z_B − 0,5 m.
 */
import { G, P_ATM, FITTINGS } from './constants.js';
import { pipeSegment, minorHead, contractionK, expansionK, darcyHead, frictionFactor, reynolds } from './frictionLosses.js';
import { pumpHead, requiredSpeed, solveOperatingPoint, pumpPowers } from './pumpCalculations.js';

/** Convierte parámetros de interfaz (unidades de usuario) a SI */
export function toSI(p) {
  const fit = FITTINGS;
  return {
    mode: p.mode,
    rho: +p.rho, nu: p.nu_e6 * 1e-6, pv: p.pv_kPa * 1e3, g: G,
    eps: p.eps_mm / 1000,
    zA: +p.zA, zB: +p.zB, PA: p.PA_kPa * 1e3, PB: p.PB_kPa * 1e3,
    Ds: p.Ds_mm / 1000, Ls: +p.Ls, D1: p.D1_mm / 1000, L1: +p.L1, D2: p.D2_mm / 1000, L2: +p.L2,
    Kent: fit.entrance[p.entrance]?.K ?? 0.5,
    Kel: fit.elbow[p.elbowType]?.K ?? 0.3, nEl: Math.round(p.nElbows),
    Kv: +p.Kvalve, Kchk: fit.checkSwing, Kextra: +p.Kextra, Kexit: fit.exit,
    N0: +p.N0, H0: +p.H0, Qmax: p.Qmax_Ls / 1000,
    etaP: p.etaPump / 100, etaM: p.etaMotor / 100,
    Qset: p.Q_Ls / 1000, Nset: +p.N_rpm,
  };
}

/** Lista detallada de pérdidas para un caudal Q */
export function lossItems(sp, Q) {
  const { g, nu, eps } = sp;
  const s = pipeSegment({ Q, D: sp.Ds, L: sp.Ls, eps, nu, g });
  const a = pipeSegment({ Q, D: sp.D1, L: sp.L1, eps, nu, g });
  const b = pipeSegment({ Q, D: sp.D2, L: sp.L2, eps, nu, g });
  let Kred, vRed, redLabel;
  if (sp.D2 < sp.D1) { Kred = contractionK(sp.D1, sp.D2); vRed = b.v; redLabel = 'Reducción (contracción)'; }
  else if (sp.D2 > sp.D1) { Kred = expansionK(sp.D1, sp.D2); vRed = a.v; redLabel = 'Ampliación (expansión)'; }
  else { Kred = 0; vRed = a.v; redLabel = 'Unión sin cambio de sección'; }
  const items = [
    { id: 'ent',  seg: 's', type: 'minor', label: 'Entrada a la aspiración', K: sp.Kent, v: s.v, h: minorHead(sp.Kent, s.v, g) },
    { id: 'fs',   seg: 's', type: 'major', label: 'Fricción aspiración', f: s.f, Re: s.Re, v: s.v, h: s.hf },
    { id: 'els',  seg: 's', type: 'minor', label: 'Codo de aspiración', K: sp.Kel, v: s.v, h: minorHead(sp.Kel, s.v, g) },
    { id: 'chk',  seg: '1', type: 'minor', label: 'Válvula de retención', K: sp.Kchk, v: a.v, h: minorHead(sp.Kchk, a.v, g) },
    { id: 'el1',  seg: '1', type: 'minor', label: 'Codo de la columna de impulsión', K: sp.Kel, v: a.v, h: minorHead(sp.Kel, a.v, g) },
    { id: 'f1',   seg: '1', type: 'major', label: 'Fricción tramo 1', f: a.f, Re: a.Re, v: a.v, h: a.hf },
    { id: 'val',  seg: '1', type: 'minor', label: 'Válvula de regulación', K: sp.Kv, v: a.v, h: minorHead(sp.Kv, a.v, g) },
    { id: 'red',  seg: 'r', type: 'minor', label: redLabel, K: Kred, v: vRed, h: minorHead(Kred, vRed, g) },
    { id: 'f2',   seg: '2', type: 'major', label: 'Fricción tramo 2', f: b.f, Re: b.Re, v: b.v, h: b.hf },
    { id: 'el2',  seg: '2', type: 'minor', label: `Codos de impulsión (${sp.nEl})`, K: sp.Kel * sp.nEl, v: b.v, h: minorHead(sp.Kel * sp.nEl, b.v, g) },
    { id: 'ext',  seg: '2', type: 'minor', label: 'Accesorios adicionales (ΣK)', K: sp.Kextra, v: b.v, h: minorHead(sp.Kextra, b.v, g) },
    { id: 'exit', seg: '2', type: 'minor', label: 'Salida al depósito B', K: sp.Kexit, v: b.v, h: minorHead(sp.Kexit, b.v, g) },
  ];
  const hMajor = s.hf + a.hf + b.hf;
  const hMinor = items.filter(i => i.type === 'minor').reduce((t, i) => t + i.h, 0);
  return { items, segs: { s, a, b }, hMajor, hMinor, hL: hMajor + hMinor };
}

export const staticHead = (sp) => (sp.PB - sp.PA) / (sp.rho * sp.g) + (sp.zB - sp.zA);
export const systemHead = (sp, Q) => staticHead(sp) + lossItems(sp, Q).hL;

/** Inercia del fluido para el modelo transitorio de columna rígida: Σ L/(g·A) */
export function fluidInertance(sp) {
  const A = (D) => Math.PI * D * D / 4;
  return (sp.Ls / A(sp.Ds) + sp.L1 / A(sp.D1) + sp.L2 / A(sp.D2)) / sp.g;
}

/**
 * Perfil de energía a lo largo del recorrido (marcha estación por estación).
 * Devuelve estaciones notables y puntos densos para gráficas.
 */
export function energyProfile(sp, Q, H) {
  const { rho, g } = sp;
  const L = lossItems(sp, Q);
  const { s, a, b } = L.segs;
  const it = Object.fromEntries(L.items.map(i => [i.id, i]));
  const zin = Math.min(sp.zA - 0.5, 0), zout = sp.zB - 0.5;
  const EA = sp.PA / (rho * g) + sp.zA, EB = sp.PB / (rho * g) + sp.zB;
  const pts = [];
  const push = (x, z, v, E, tag) => {
    const hv = v * v / (2 * g), hp = E - hv - z;
    pts.push({ x, z, v, E, HGL: E - hv, hp, hv, P: hp * rho * g, tag });
  };
  // Superficie A (x = 0, v = 0) y entrada
  let E = EA, x = 0;
  push(0, sp.zA, 0, E, 'Superficie depósito A');
  E -= it.ent.h; push(0, zin, s.v, E, 'Entrada aspiración');
  const nS = 12;
  for (let i = 1; i <= nS; i++) { const t = i / nS; push(sp.Ls * t, zin + (0 - zin) * t, s.v, E - s.hf * t, i === nS ? 'Antes del codo' : null); }
  E -= s.hf; E -= it.els.h; x = sp.Ls;
  push(x, 0, s.v, E, 'Entrada bomba (PI-01)');
  const Ein = E;
  E += H; push(x, 0, a.v, E, 'Salida bomba (PI-02)');
  const Eout = E;
  // Tramo 1
  const x1 = x;
  const pos1 = [[0.04, 'el1', 'Codo de impulsión'], [0.1, 'chk', 'Válvula de retención'], [0.4, 'val', 'Válvula de regulación']];
  let lastT = 0;
  for (const [t, id, tag] of pos1) {
    for (let k = 1; k <= 4; k++) { const tt = lastT + (t - lastT) * k / 4; push(x1 + sp.L1 * tt, 0, a.v, E - a.hf * (tt - lastT), null); }
    E -= a.hf * (t - lastT); E -= it[id].h; push(x1 + sp.L1 * t, 0, a.v, E, tag); lastT = t;
  }
  for (let k = 1; k <= 8; k++) { const tt = lastT + (1 - lastT) * k / 8; push(x1 + sp.L1 * tt, 0, a.v, E - a.hf * (tt - lastT), k === 8 ? 'Antes de la reducción (PI-03)' : null); }
  E -= a.hf * (1 - lastT);
  E -= it.red.h; x = x1 + sp.L1;
  push(x, 0, b.v, E, 'Después de la reducción');
  // Tramo 2 (asciende de 0 a zout)
  const x2 = x, n = sp.nEl;
  const marks = [];
  for (let i = 1; i <= n; i++) marks.push([i / (n + 1), sp.Kel, 'Codo']);
  if (sp.Kextra > 0) marks.push([0.5, sp.Kextra, 'Accesorios ΣK']);
  marks.sort((p, q) => p[0] - q[0]);
  lastT = 0;
  const zAt = (t) => zout * t;
  for (const [t, K, tag] of marks) {
    for (let k = 1; k <= 4; k++) { const tt = lastT + (t - lastT) * k / 4; push(x2 + sp.L2 * tt, zAt(tt), b.v, E - b.hf * (tt - lastT), null); }
    E -= b.hf * (t - lastT); E -= minorHead(K, b.v, g); push(x2 + sp.L2 * t, zAt(t), b.v, E, tag); lastT = t;
  }
  for (let k = 1; k <= 8; k++) { const tt = lastT + (1 - lastT) * k / 8; push(x2 + sp.L2 * tt, zAt(tt), b.v, E - b.hf * (tt - lastT), k === 8 ? 'Final del tramo 2 (PI-04)' : null); }
  E -= b.hf * (1 - lastT);
  const Eend = E;
  E -= it.exit.h;
  push(x2 + sp.L2, sp.zB, 0, E, 'Superficie depósito B');
  const residual = E - EB;                       // verificación del balance
  return { pts, EA, EB, Ein, Eout, Eend, residual, zin, zout, losses: L };
}

/** Resuelve el estado estacionario completo del sistema */
export function solveSystem(params) {
  const sp = toSI(params);
  const Hs = staticHead(sp);
  const Hsys = (Q) => Hs + lossItems(sp, Q).hL;
  let Q, N, H, status = 'ok', note = '';
  if (sp.mode === 'flow') {
    Q = sp.Qset; H = Hsys(Q); N = requiredSpeed(sp, Q, H);
    if (N === 0) { status = 'warn'; note = 'La carga requerida es negativa: el flujo podría producirse por gravedad.'; }
  } else {
    N = sp.Nset;
    const op = solveOperatingPoint(sp, N, Hsys);
    Q = op.Q; if (!op.ok) { status = 'noflow'; note = op.reason; }
    H = Q > 0 ? pumpHead(sp, Q, N) : 0;
  }
  const prof = energyProfile(sp, Q, H);
  const L = prof.losses;
  const pw = pumpPowers({ rho: sp.rho, g: sp.g, Q, H, etaP: sp.etaP, etaM: sp.etaM, N });
  const gq = sp.rho * sp.g * Q;
  const Puseful = gq * Hs;                         // aumento de energía estática del fluido entre A y B
  const PlossMajor = gq * L.hMajor, PlossMinor = gq * L.hMinor;
  const station = (tag) => prof.pts.find(p => p.tag && p.tag.startsWith(tag));
  const pin = station('Entrada bomba'), pout = station('Salida bomba');
  const pAbsIn = P_ATM + pin.P;
  const NPSHa = pAbsIn / (sp.rho * sp.g) + pin.hv - sp.pv / (sp.rho * sp.g);
  const minP = prof.pts.reduce((m, p) => Math.min(m, p.P), Infinity);
  const warnings = [];
  if (pAbsIn <= sp.pv) warnings.push('La presión absoluta en la entrada de la bomba es menor que la presión de vapor: cavitación.');
  else if (NPSHa < 2) warnings.push(`NPSH disponible reducido (${NPSHa.toFixed(2)} m): riesgo de cavitación.`);
  if (P_ATM + minP <= sp.pv) warnings.push('En algún punto del trazado la presión absoluta cae por debajo de la presión de vapor.');
  const vmax = Math.max(L.segs.s.v, L.segs.a.v, L.segs.b.v);
  if (vmax > 3) warnings.push(`Velocidad máxima de ${vmax.toFixed(2)} m/s: superior a la recomendada (≈ 3 m/s) para impulsión.`);
  if (L.segs.s.v > 1.8) warnings.push(`Velocidad en la aspiración de ${L.segs.s.v.toFixed(2)} m/s: se recomienda ≤ 1,8 m/s.`);
  // Comprobación independiente: carga de la bomba a partir de las lecturas de manómetros
  const Hgauges = (pout.P - pin.P) / (sp.rho * sp.g) + (pout.hv - pin.hv) + (0 - 0);
  return {
    sp, params: { ...params }, Q, N, H, Hs, status, note, warnings,
    hL: L.hL, hMajor: L.hMajor, hMinor: L.hMinor, losses: L,
    profile: prof, balanceResidual: prof.residual, Hgauges,
    segs: L.segs,
    Pin: pin.P, Pout: pout.P, NPSHa, pAbsIn,
    ...pw, Puseful, PlossMajor, PlossMinor,
    etaInstall: pw.Pelec > 0 ? Puseful / pw.Pelec : 0,
    etaSystem: pw.Ph > 0 ? Puseful / pw.Ph : 0,
    EA: prof.EA, EB: prof.EB,
  };
}

/** Curva del sistema y curvas de la bomba para graficar */
export function curves(params, Npoints = 60) {
  const sp = toSI(params);
  const res = solveSystem(params);
  const N = res.N || sp.Nset;
  const Qtop = Math.max(sp.Qmax * Math.max(N, sp.N0) / sp.N0 * 1.05, res.Q * 1.3);
  const Hs = staticHead(sp);
  const sys = [], pump = [], family = {};
  for (let i = 0; i <= Npoints; i++) {
    const Q = Qtop * i / Npoints;
    sys.push({ x: Q * 1000, y: Hs + lossItems(sp, Q).hL });
    const h = pumpHead(sp, Q, N); if (h >= 0) pump.push({ x: Q * 1000, y: h });
  }
  for (const r of [0.6, 0.8, 1.0, 1.15]) {
    const Nr = sp.N0 * r; family[Math.round(Nr)] = [];
    for (let i = 0; i <= Npoints; i++) { const Q = Qtop * i / Npoints, h = pumpHead(sp, Q, Nr); if (h >= 0) family[Math.round(Nr)].push({ x: Q * 1000, y: h }); }
  }
  return { sys, pump, family, op: { x: res.Q * 1000, y: res.H }, N, res };
}
