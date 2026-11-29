/** Gráficas 6 y 8 y curvas de la bomba / sistema / diagrama de Moody */
import { C, axis } from './theme.js';
import { colebrook, frictionFactor } from '../physics/frictionLosses.js';

export function pumpCurvesConfig(cv, experimental = []) {
  const ds = [];
  const fam = Object.entries(cv.family);
  fam.forEach(([N, pts]) => ds.push({ label: `Bomba modelo a ${N} rpm`, data: pts, borderColor: 'rgba(154,175,196,0.45)', borderDash: [4, 4], borderWidth: 1.3, tension: 0.3 }));
  ds.push({ label: `Curva de la bomba a ${Math.round(cv.N)} rpm (modelo)`, data: cv.pump, borderColor: C.cyan, borderWidth: 2.8, tension: 0.3 });
  ds.push({ label: 'Curva del sistema (calculada)', data: cv.sys, borderColor: C.orange, borderWidth: 2.6, tension: 0.3 });
  ds.push({ label: 'Punto de operación', data: [cv.op], showLine: false, pointRadius: 7, pointHoverRadius: 9, pointStyle: 'circle', backgroundColor: C.green, borderColor: '#fff', borderWidth: 2 });
  if (experimental.length) ds.push({ label: 'Datos experimentales (introducidos por el usuario)', data: experimental, showLine: false, pointRadius: 6, pointStyle: 'rectRot', backgroundColor: C.violet, borderColor: '#fff', borderWidth: 1 });
  return { type: 'line', data: { datasets: ds }, options: { parsing: false, interaction: { mode: 'nearest', intersect: false },
    scales: { x: axis('Caudal Q [L/s]', { type: 'linear', min: 0 }), y: axis('Carga H [m]', { min: 0 }) },
    plugins: { legend: { labels: { filter: (i) => !i.text.startsWith('Bomba modelo a') || i.datasetIndex === 0 } } } } };
}

export function performanceCurveConfig(curve, current) {
  return { type: 'line', data: { datasets: [
    { label: 'P eléctrica [kW]', data: curve.map(p => ({ x: p.Q, y: p.Pel })), borderColor: C.red, yAxisID: 'y', tension: 0.3 },
    { label: 'P hidráulica [kW]', data: curve.map(p => ({ x: p.Q, y: p.Ph })), borderColor: C.cyan, yAxisID: 'y', tension: 0.3 },
    { label: 'P útil (elevación) [kW]', data: curve.map(p => ({ x: p.Q, y: p.Pu })), borderColor: C.blue, yAxisID: 'y', tension: 0.3 },
    { label: 'η instalación [%]', data: curve.map(p => ({ x: p.Q, y: p.eta })), borderColor: C.green, borderDash: [6, 4], yAxisID: 'y2', tension: 0.3 },
    ...(current ? [{ label: 'Estado actual', data: [{ x: current.Q, y: current.eta }], yAxisID: 'y2', showLine: false, pointRadius: 7, backgroundColor: C.green, borderColor: '#fff', borderWidth: 2 }] : []),
  ] }, options: { parsing: false, interaction: { mode: 'nearest', intersect: false },
    scales: { x: axis('Caudal Q [L/s] (variando la velocidad de la bomba)', { type: 'linear' }), y: axis('Potencia [kW]', { min: 0 }), y2: axis('Rendimiento [%]', { position: 'right', min: 0, max: 100, grid: { drawOnChartArea: false } }) } } };
}

export function moodyConfig(points) {
  const rrs = [0, 1e-5, 1e-4, 5e-4, 1e-3, 5e-3, 0.01, 0.05];
  const ds = [];
  const lam = []; for (let e = 2.7; e <= 3.36; e += 0.02) { const Re = 10 ** e; lam.push({ x: Re, y: 64 / Re }); }
  ds.push({ label: 'Laminar f = 64/Re', data: lam, borderColor: C.green, borderWidth: 1.6 });
  rrs.forEach((rr, i) => {
    const d = []; for (let e = 3.6; e <= 8; e += 0.05) { const Re = 10 ** e; d.push({ x: Re, y: colebrook(Re, rr) }); }
    ds.push({ label: `ε/D = ${rr}`, data: d, borderColor: `rgba(154,175,196,${0.35 + i * 0.07})`, borderWidth: 1.2 });
  });
  const cols = [C.cyan, C.orange, C.red, C.violet];
  points.forEach((p, i) => ds.push({ label: p.label, data: [{ x: p.Re, y: p.f }], showLine: false, pointRadius: 7, backgroundColor: cols[i % 4], borderColor: '#fff', borderWidth: 2 }));
  return { type: 'line', data: { datasets: ds }, options: { parsing: false,
    scales: { x: axis('Número de Reynolds Re', { type: 'logarithmic', min: 500, max: 1e8 }), y: axis('Factor de fricción f', { type: 'logarithmic', min: 0.007, max: 0.12 }) },
    plugins: { legend: { labels: { filter: (i) => !i.text.startsWith('ε/D') || ['ε/D = 0', 'ε/D = 0.001', 'ε/D = 0.05'].includes(i.text) } } } } };
}

export function scenariosConfig(scens) {
  const metrics = [['Q [L/s]', s => s.Q], ['H [m]', s => s.H], ['h_L [m]', s => s.hL], ['P_el [kW]', s => s.Pel], ['η inst. [%]', s => s.eta]];
  const cols = [C.cyan, C.orange, C.green, C.violet, C.red, C.blue];
  return { type: 'bar', data: { labels: metrics.map(m => m[0]), datasets: scens.map((s, i) => ({ label: s.name, data: metrics.map(m => m[1](s)), backgroundColor: cols[i % cols.length], borderRadius: 4 })) },
    options: { scales: { x: axis(''), y: axis('Valor (unidades indicadas en el eje X)', { beginAtZero: true }) } } };
}
export { frictionFactor };
