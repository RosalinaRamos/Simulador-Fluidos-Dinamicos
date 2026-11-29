/** Gráficas 3, 4 y 5: distribución de energía, balance energético y pérdidas de carga */
import { C, axis } from './theme.js';

export function distributionConfig(result) {
  const st = result.profile.pts.filter(p => p.tag && !/Antes del codo|Codo$|Accesorios/.test(p.tag));
  const short = (t) => t.replace('Superficie depósito', 'Sup.').replace('Entrada aspiración', 'Entrada asp.').replace(' (PI-0', '\n(PI-0').replace('Válvula de ', 'V. ').replace('Después de la reducción', 'Tras reducción').replace('Antes de la reducción', 'Antes red.').replace('Final del tramo 2', 'Fin tramo 2');
  return {
    type: 'bar',
    data: { labels: st.map(p => short(p.tag).split('\n')), datasets: [
      { label: 'Carga de presión P/ρg', data: st.map(p => p.hp), backgroundColor: 'rgba(39,217,242,0.75)', stack: 'e' },
      { label: 'Carga cinética v²/2g', data: st.map(p => p.hv), backgroundColor: 'rgba(53,214,154,0.85)', stack: 'e' },
      { label: 'Carga potencial z', data: st.map(p => p.z), backgroundColor: 'rgba(8,121,201,0.8)', stack: 'e' },
    ] },
    options: { scales: { x: axis('', { stacked: true, ticks: { color: C.muted, font: { size: 10 } } }), y: axis('Carga [m] (energía por unidad de peso)', { stacked: true }) },
      plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y.toFixed(3)} m` } } } },
  };
}

/** Balance tipo cascada: E_A + H_B − Σh = E_B */
export function balanceConfig(result) {
  const r = result, steps = [];
  let acc = r.EA;
  steps.push({ l: 'E_A', a: 0, b: r.EA, c: C.blue });
  steps.push({ l: '+ h_B (bomba)', a: acc, b: acc + r.H, c: C.green }); acc += r.H;
  const groups = [['Fricción', r.hMajor, C.red], ['Accesorios', r.hMinor, C.orange]];
  for (const [l, h, c] of groups) { steps.push({ l: `− h (${l})`, a: acc - h, b: acc, c }); acc -= h; }
  steps.push({ l: 'E_B', a: 0, b: r.EB, c: C.cyan });
  return {
    type: 'bar',
    data: { labels: steps.map(s => s.l), datasets: [{ label: 'Carga total [m]', data: steps.map(s => [s.a, s.b]), backgroundColor: steps.map(s => s.c), borderRadius: 4, borderSkipped: false }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => { const [a, b] = c.raw; return `${(b - a).toFixed(3)} m (de ${a.toFixed(2)} a ${b.toFixed(2)} m)`; } } } },
      scales: { x: axis(''), y: axis('Energía por unidad de peso [m]') } },
  };
}

export function lossesConfig(result) {
  const it = result.losses.items.filter(i => i.h > 1e-9);
  return {
    type: 'bar',
    data: { labels: it.map(i => i.label), datasets: [{ label: 'Pérdida de carga [m] (calculada)', data: it.map(i => i.h), backgroundColor: it.map(i => i.type === 'major' ? 'rgba(255,93,112,0.8)' : 'rgba(255,180,84,0.8)'), borderRadius: 4 }] },
    options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => `${c.parsed.x.toFixed(4)} m · ${(100 * c.parsed.x / result.hL).toFixed(1)} % de h_L` } } },
      scales: { x: axis('h [m]'), y: axis('', { ticks: { color: C.muted, font: { size: 10.5 } } }) } },
  };
}
