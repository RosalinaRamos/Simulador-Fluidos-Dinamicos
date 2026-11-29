import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

export const C = { navy: '#071426', blue: '#0879C9', cyan: '#27D9F2', white: '#F5F8FC', muted: '#9AAFC4', green: '#35D69A', orange: '#FFB454', red: '#FF5D70', violet: '#B9A7FF' };
Chart.defaults.font.family = "'Manrope', system-ui, sans-serif";
Chart.defaults.font.size = 11.5;
Chart.defaults.color = C.muted;
Chart.defaults.borderColor = 'rgba(154,175,196,0.12)';
Chart.defaults.locale = 'es-ES';
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.animation.duration = 650;
Chart.defaults.animation.easing = 'easeOutQuart';
Chart.defaults.plugins.legend.labels.boxWidth = 12;
Chart.defaults.plugins.legend.labels.boxHeight = 12;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(9,26,48,0.95)';
Chart.defaults.plugins.tooltip.borderColor = 'rgba(39,217,242,0.35)';
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.titleColor = C.white;
Chart.defaults.plugins.tooltip.bodyColor = '#d4e2ef';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.elements.line.borderWidth = 2.2;
Chart.defaults.elements.point.radius = 0;
Chart.defaults.elements.point.hoverRadius = 4;

export function axis(title, extra = {}) {
  return { title: { display: !!title, text: title, color: C.muted, font: { weight: 600 } }, grid: { color: 'rgba(154,175,196,0.09)' }, ticks: { color: C.muted }, ...extra };
}
export function grad(ctx, area, c0, c1) {
  const g = ctx.createLinearGradient(0, area.top, 0, area.bottom); g.addColorStop(0, c0); g.addColorStop(1, c1); return g;
}
/** Crea o reutiliza un gráfico sobre un canvas */
export function mount(canvas, config) {
  const prev = Chart.getChart(canvas); if (prev) prev.destroy();
  return new Chart(canvas, config);
}
/** Renderiza un gráfico fuera de pantalla y devuelve PNG (para el informe PDF) */
export function renderToImage(config, w = 1100, h = 520) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  cv.style.cssText = `position:fixed;left:-9999px;top:0;width:${w}px;height:${h}px;`;
  document.body.appendChild(cv);
  const cfg = structuredCloneSafe(config);
  cfg.options = { ...(cfg.options || {}), responsive: false, animation: false, devicePixelRatio: 1 };
  cfg.plugins = [...(cfg.plugins || []), { id: 'bg', beforeDraw(c) { const x = c.ctx; x.save(); x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.restore(); } }];
  const light = (o) => { if (!o) return; for (const k in o) { if (o[k] && typeof o[k] === 'object') light(o[k]); } };
  light(cfg.options);
  const ch = new Chart(cv, cfg);
  ch.options.scales && Object.values(ch.options.scales).forEach(s => { if (s.ticks) s.ticks.color = '#33475b'; if (s.title) s.title.color = '#33475b'; if (s.grid) s.grid.color = 'rgba(0,0,0,0.08)'; });
  if (ch.options.plugins?.legend?.labels) ch.options.plugins.legend.labels.color = '#33475b';
  ch.update('none');
  const url = cv.toDataURL('image/png');
  ch.destroy(); cv.remove();
  return url;
}
function structuredCloneSafe(cfg) {
  // Copia superficial de datos (las funciones de callbacks se conservan)
  return { type: cfg.type, data: { labels: cfg.data.labels ? [...cfg.data.labels] : undefined, datasets: cfg.data.datasets.map(d => ({ ...d, data: [...d.data] })) }, options: JSON.parse(JSON.stringify(cfg.options || {}, (k, v) => typeof v === 'function' ? undefined : v)), plugins: cfg.plugins };
}
export { Chart };
