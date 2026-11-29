/** Indicadores: tarjetas KPI con minigráficas, medidores circulares SVG y diagrama de Sankey */
import { fmt } from '../core/format.js';

export function kpiCard({ id, label, icon, unit, accent = 'var(--cyan)' }) {
  return `<div class="kpi" id="kpi-${id}" style="--accent:${accent}">
    <div class="kpi-l"><i data-lucide="${icon}"></i>${label}</div>
    <div class="kpi-v"><span class="val">—</span><small>${unit}</small></div>
    <canvas class="spark" width="200" height="26"></canvas></div>`;
}

export function setKpi(root, id, value, digits = 2) {
  const n = root.querySelector(`#kpi-${id} .val`); if (!n) return;
  const txt = typeof value === 'string' ? value : fmt(value, digits);
  if (n.textContent !== txt) n.textContent = txt;
}

export function sparkline(canvas, values, color = '#27D9F2') {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 160, hgt = canvas.clientHeight || 26;
  if (canvas.width !== Math.round(w * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(hgt * dpr); }
  const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, hgt);
  if (values.length < 2) return;
  const mn = Math.min(...values), mx = Math.max(...values), span = mx - mn || Math.abs(mx) || 1;
  const X = (i) => i / (values.length - 1) * w, Y = (v) => hgt - 3 - (v - mn) / span * (hgt - 6);
  const grd = g.createLinearGradient(0, 0, 0, hgt); grd.addColorStop(0, color + '55'); grd.addColorStop(1, color + '00');
  g.beginPath(); values.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)));
  g.lineTo(w, hgt); g.lineTo(0, hgt); g.closePath(); g.fillStyle = grd; g.fill();
  g.beginPath(); values.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v)));
  g.strokeStyle = color; g.lineWidth = 1.6; g.stroke();
}

/** Medidor semicircular (0–100 %) */
export function gaugeSVG(pct, label, color = '#27D9F2') {
  const p = Math.max(0, Math.min(100, pct)), a = Math.PI * (1 - p / 100);
  const R = 52, cx = 70, cy = 66, x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);
  const large = 0;
  return `<div class="gauge"><svg viewBox="0 0 140 84" role="img" aria-label="${label}: ${fmt(p, 1)} %">
    <path d="M18 66 A52 52 0 0 1 122 66" fill="none" stroke="rgba(154,175,196,.18)" stroke-width="10" stroke-linecap="round"/>
    <path d="M18 66 A52 52 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" style="filter:drop-shadow(0 0 6px ${color}88)"/>
    <text x="70" y="62" text-anchor="middle" fill="#F5F8FC" font-size="20" font-weight="800">${fmt(p, 1)}<tspan font-size="11" fill="#9AAFC4"> %</tspan></text>
  </svg><div class="gl">${label}</div></div>`;
}

/** Diagrama de Sankey del flujo de potencia (W) */
export function sankeySVG(f) {
  const W = 900, H = 300, total = Math.max(f.Pelec, 1e-9);
  const sc = (H - 80) / total;
  const col = { in: '#0879C9', motor: '#7d8fa6', pump: '#B9A7FF', major: '#FF5D70', minor: '#FFB454', useful: '#35D69A' };
  const x = [40, 250, 470, 690], top = 30;
  const node = (xx, y, hgt, c) => `<rect x="${xx}" y="${y}" width="14" height="${Math.max(1, hgt)}" rx="3" fill="${c}"/>`;
  const band = (x0, y0, h0, x1, y1, c, op = 0.45) => {
    const m = (x0 + x1) / 2;
    return `<path d="M${x0} ${y0} C${m} ${y0} ${m} ${y1} ${x1} ${y1} L${x1} ${y1 + h0} C${m} ${y1 + h0} ${m} ${y0 + h0} ${x0} ${y0 + h0}Z" fill="${c}" opacity="${op}"/>`;
  };
  const hIn = f.Pelec * sc, hShaft = f.Pshaft * sc, hHyd = f.Ph * sc, hMotL = f.lossMotor * sc, hPumpL = f.lossPump * sc, hMaj = f.lossMajor * sc, hMin = f.lossMinor * sc, hUse = f.useful * sc;
  let s = `<svg class="sankey" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Flujo de potencia del sistema">`;
  // Columna 0 → 1
  s += node(x[0], top, hIn, col.in);
  s += band(x[0] + 14, top, hShaft, x[1], top, col.in) + band(x[0] + 14, top + hShaft, hMotL, x[1], top + hShaft + 18, col.motor);
  s += node(x[1], top, hShaft, col.in) + node(x[1], top + hShaft + 18, hMotL, col.motor);
  // 1 → 2
  s += band(x[1] + 14, top, hHyd, x[2], top, col.in) + band(x[1] + 14, top + hHyd, hPumpL, x[2], top + hHyd + 18, col.pump);
  s += node(x[2], top, hHyd, col.cyan || '#27D9F2') + node(x[2], top + hHyd + 18, hPumpL, col.pump);
  // 2 → 3
  s += band(x[2] + 14, top, hUse, x[3], top, col.useful, 0.5) + band(x[2] + 14, top + hUse, hMaj, x[3], top + hUse + 14, col.major) + band(x[2] + 14, top + hUse + hMaj, hMin, x[3], top + hUse + hMaj + 28, col.minor);
  s += node(x[3], top, hUse, col.useful) + node(x[3], top + hUse + 14, hMaj, col.major) + node(x[3], top + hUse + hMaj + 28, hMin, col.minor);
  const t = (xx, y, a, b, anchor = 'start') => `<text x="${xx}" y="${y}" text-anchor="${anchor}">${a}</text><text class="sub" x="${xx}" y="${y + 14}" text-anchor="${anchor}">${b}</text>`;
  const kw = (w) => `${fmt(w / 1000, 3)} kW · ${fmt(100 * w / total, 1)} %`;
  s += t(x[0], top + hIn + 22, 'P eléctrica', kw(f.Pelec));
  s += t(x[1] + 20, top + 12, 'P al eje', kw(f.Pshaft)) + t(x[1] + 20, top + hShaft + 18 + Math.max(8, hMotL / 2), 'Pérdidas motor', kw(f.lossMotor));
  s += t(x[2] + 20, top + 12, 'P hidráulica ρgQH', kw(f.Ph)) + t(x[2] + 20, top + hHyd + 18 + Math.max(8, hPumpL / 2), 'Pérdidas bomba', kw(f.lossPump));
  s += t(x[3] + 20, top + Math.max(10, hUse / 2), 'P útil (elevación)', kw(f.useful));
  s += t(x[3] + 20, top + hUse + 14 + Math.max(8, hMaj / 2), 'Fricción tuberías', kw(f.lossMajor));
  s += t(x[3] + 20, top + hUse + hMaj + 28 + Math.max(8, hMin / 2), 'Accesorios', kw(f.lossMinor));
  return s + '</svg>';
}
