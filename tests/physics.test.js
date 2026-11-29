/**
 * Pruebas del motor físico (node tests/physics.test.js).
 * Contrastan el código con valores de referencia de la literatura y con identidades de conservación.
 */
import * as P from '../src/physics/index.js';
let ok = 0, fail = 0;
const check = (name, cond, info = '') => { if (cond) { ok++; console.log(`  ✓ ${name} ${info}`); } else { fail++; console.log(`  ✗ ${name} ${info}`); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

console.log('Continuidad');
const c = P.continuityAnalysis({ Q: 0.012, D1: 0.1, D2: 0.05 });
check('v2/v1 = (D1/D2)^2 = 4', near(c.ratioV, 4, 1e-12), `(${c.ratioV})`);
check('A1·v1 = A2·v2', c.residual < 1e-14, `(residuo ${c.residual})`);

console.log('Factor de fricción');
check('Laminar f = 64/Re (Re = 1000)', near(P.frictionFactor(1000, 0.001), 0.064, 1e-15));
const fc = P.colebrook(1e5, 1e-4);
check('Colebrook Re=1e5, ε/D=1e-4 ≈ 0,0185 (Moody)', near(fc, 0.0185, 3e-4), `(${fc.toFixed(5)})`);
const resid = 1 / Math.sqrt(fc) + 2 * Math.log10(1e-4 / 3.7 + 2.51 / (1e5 * Math.sqrt(fc)));
check('Residuo de la ecuación de Colebrook < 1e-12', Math.abs(resid) < 1e-12, `(${resid.toExponential(2)})`);
check('Swamee–Jain dentro del 2 % de Colebrook', Math.abs(P.swameeJain(1e5, 1e-4) / fc - 1) < 0.02);
check('Tubería lisa Re=1e6 ≈ 0,0116', near(P.colebrook(1e6, 0), 0.0116, 2e-4), `(${P.colebrook(1e6, 0).toFixed(5)})`);

console.log('Potencia de un salto (Sesión 12, ejemplo: Hu = 10 m, Q = 10 m³/s, η = 0,8)');
const Pk = 0.8 * 1000 * 9.81 * 10 * 10 / 1000;
check('P = 784,8 kW', near(Pk, 784.8, 1e-9));

console.log('Sistema de bombeo (escenario base)');
const r = P.solveSystem({ ...P.DEFAULT_PARAMS });
check('Punto de operación: H_B(Q) = H_sys(Q)', Math.abs(P.pumpHead(r.sp, r.Q, r.N) - P.systemHead(r.sp, r.Q)) < 1e-9);
check('Balance de energía E_A + h_B = E_B + h_L', Math.abs(r.balanceResidual) < 1e-9, `(residuo ${r.balanceResidual.toExponential(2)} m)`);
const pf = P.powerFlows(r);
check('Cierre del balance de potencia', Math.abs(pf.closure) < 1e-8, `(${pf.closure.toExponential(2)} W)`);
check('Carga a partir de manómetros = h_B', Math.abs(r.Hgauges - r.H) < 1e-9);
check('η instalación = η_M·η_B·H_est/h_B', near(r.etaInstall, r.sp.etaM * r.sp.etaP * r.Hs / r.H, 1e-12));
const rf = P.solveSystem({ ...P.DEFAULT_PARAMS, mode: 'flow', Q_Ls: r.Q * 1000 });
check('Modo caudal especificado recupera N', near(rf.N, r.N, 1e-6), `(${rf.N.toFixed(6)} rpm)`);
check('Afinidad: H_B(0, 2N0) = 4 H0', near(P.pumpHead(r.sp, 0, 2 * r.sp.N0), 4 * r.sp.H0, 1e-12));

console.log('Bernoulli');
const b = P.bernoulliAll(P.DEFAULT_BERNOULLI);
check('Residuo nulo en los 4 casos', b.every(k => Math.abs(k.residual) < 1e-9));
check('Ideal: E1 = E2', near(b[0].E1, b[0].E2, 1e-9));

console.log('Aceleración');
check('a = (v2 − v1)/Δt', near(P.meanAcceleration(1, 3, 4).a, 0.5, 1e-15));
const tr = P.startupTransient(r.sp, { Ntarget: r.N, tEnd: 20 });
check('El transitorio converge al punto de operación', near(tr.series.at(-1).Q, r.Q, 1e-6 * r.Q), `(${(tr.series.at(-1).Q * 1000).toFixed(4)} L/s)`);

console.log(`\n${ok} pruebas superadas, ${fail} fallidas`);
process.exit(fail ? 1 : 0);
