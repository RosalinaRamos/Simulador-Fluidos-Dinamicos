/** Gráficas 1 y 2: presión y velocidad frente a la distancia; líneas de energía y piezométrica */
import { C, axis } from './theme.js';

export function profileConfig(result, { show = 'pressure' } = {}) {
  const pts = result.profile.pts.slice(1, -1);       // puntos dentro de la tubería
  const xy = (f) => pts.map(p => ({ x: p.x, y: f(p) }));
  const tags = result.profile.pts.filter(p => p.tag && /PI-0\d/.test(p.tag));
  if (show === 'pressure') return {
    type: 'line',
    data: { datasets: [
      { label: 'Presión manométrica (calculada)', data: xy(p => p.P / 1000), borderColor: C.cyan, backgroundColor: 'rgba(39,217,242,0.12)', fill: 'origin', tension: 0 },
      { label: 'Manómetros PI (calculado)', data: tags.map(p => ({ x: p.x, y: p.P / 1000 })), showLine: false, pointRadius: 5, pointStyle: 'circle', borderColor: C.orange, backgroundColor: C.orange },
    ] },
    options: { parsing: false, interaction: { mode: 'nearest', intersect: false }, scales: { x: axis('Distancia a lo largo de la tubería [m]', { type: 'linear' }), y: axis('Presión [kPa]') },
      plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${c.parsed.y.toFixed(2)} kPa` } } } },
  };
  if (show === 'velocity') return {
    type: 'line',
    data: { datasets: [{ label: 'Velocidad media v = Q/A (calculada)', data: xy(p => p.v), borderColor: C.green, backgroundColor: 'rgba(53,214,154,0.12)', fill: 'origin', stepped: true }] },
    options: { parsing: false, scales: { x: axis('Distancia [m]', { type: 'linear' }), y: axis('Velocidad [m/s]', { beginAtZero: true }) } },
  };
  // Líneas de energía (EGL) y piezométrica (HGL)
  return {
    type: 'line',
    data: { datasets: [
      { label: 'Línea de energía E = P/ρg + v²/2g + z', data: xy(p => p.E), borderColor: C.cyan, tension: 0 },
      { label: 'Línea piezométrica P/ρg + z', data: xy(p => p.HGL), borderColor: C.orange, borderDash: [6, 4], tension: 0 },
      { label: 'Cota del eje z', data: xy(p => p.z), borderColor: C.muted, borderWidth: 1.5, tension: 0 },
    ] },
    options: { parsing: false, interaction: { mode: 'nearest', intersect: false }, scales: { x: axis('Distancia [m]', { type: 'linear' }), y: axis('Carga [m]') } },
  };
}
