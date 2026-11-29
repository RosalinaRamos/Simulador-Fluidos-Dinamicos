/** Gráfica 7: velocidad frente al tiempo */
import { C, axis } from './theme.js';
export function vtConfig(series, { label = 'Velocidad (calculada)', color = C.green, accel = null } = {}) {
  const ds = [{ label, data: series.map(p => ({ x: p.t, y: p.v })), borderColor: color, backgroundColor: 'rgba(53,214,154,0.1)', fill: 'origin', tension: 0.25, yAxisID: 'y' }];
  if (accel) ds.push({ label: 'Aceleración (calculada)', data: series.map(p => ({ x: p.t, y: p.a })), borderColor: C.orange, borderDash: [5, 4], tension: 0.25, yAxisID: 'y2' });
  return { type: 'line', data: { datasets: ds }, options: { parsing: false, interaction: { mode: 'nearest', intersect: false },
    scales: { x: axis('Tiempo [s]', { type: 'linear' }), y: axis('Velocidad [m/s]', { beginAtZero: true }), ...(accel ? { y2: axis('Aceleración [m/s²]', { position: 'right', grid: { drawOnChartArea: false } }) } : {}) } } };
}
