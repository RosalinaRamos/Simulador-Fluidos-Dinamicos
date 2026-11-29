/** Módulo 3 · Balance energético y Bernoulli: ideal, real, con bomba y con turbina */
import { bernoulliAll, DEFAULT_BERNOULLI, SCENARIOS } from '../physics/bernoulli.js';
import { rangeField, readout, renderTex, $ } from '../core/ui.js';
import { fmt, sci } from '../core/format.js';
import { mount, C, axis } from '../charts/theme.js';
import { fitCanvas, text, rnd } from './common.js';

const S = { ...DEFAULT_BERNOULLI };
const COLORS = { ideal: C.muted, real: C.orange, pump: C.green, turbine: C.violet };

export const bernoulliModule = {
  id: 'bernoulli', title: 'Balance energético y Bernoulli', desc: 'Cargas de presión, cinética y potencial entre dos secciones', icon: 'activity',
  sel: 'real',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>La ecuación de Bernoulli es válida sin fricción, sin máquinas y sin transferencia de calor. La ecuación general de la energía añade la carga de la bomba h<sub>B</sub>, la extraída por una turbina h<sub>T</sub> y las pérdidas h<sub>L</sub>. Compare los cuatro casos sobre el mismo conducto.</p>
        <div class="actions"><div class="seg" id="bn-seg">${Object.entries(SCENARIOS).map(([k, v]) => `<button data-k="${k}">${v.label}</button>`).join('')}</div></div></div>
      <div class="grid g-3">
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>Datos del conducto</h3><span class="sub tag input">introducidos</span></div><div class="panel-b" id="bn-ctrl"></div></div>
        <div class="panel span-2"><div class="panel-h"><i data-lucide="scan-eye"></i><h3>Piezómetros, línea de energía y línea piezométrica</h3><span class="sub tag sim" id="bn-tag"></span></div><div class="panel-b"><canvas class="canvas2d tall" id="bn-cv"></canvas><div class="readouts" id="bn-ro" style="margin-top:12px"></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Presión frente a distancia · 4 casos</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="bn-chp"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="chart-column"></i><h3>Energía total específica por caso</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="bn-che"></canvas></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="table"></i><h3>Comparación de casos</h3></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl" id="bn-tbl"></table></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sigma"></i><h3>Modelos y unidades</h3></div><div class="panel-b">
          <div class="formula" data-tex="\\text{Ideal: }\\;\\frac{P_1}{\\rho g}+\\frac{v_1^2}{2g}+z_1=\\frac{P_2}{\\rho g}+\\frac{v_2^2}{2g}+z_2"></div>
          <div class="formula" data-tex="\\text{Extendido: }\\;\\frac{P_1}{\\rho g}+\\frac{v_1^2}{2g}+z_1+h_B=\\frac{P_2}{\\rho g}+\\frac{v_2^2}{2g}+z_2+h_T+h_L"></div>
          <table class="units"><tr><td>Por unidad de peso</td><td>H [m] = [J/N]</td></tr><tr><td>Por unidad de masa</td><td>e = gH [J/kg]</td></tr><tr><td>Potencia</td><td>P = ρ g Q H [W]</td></tr></table>
          <p class="note" style="margin-top:8px">Hipótesis: flujo estacionario, incompresible y unidimensional (α = 1). La bomba o la turbina se sitúa a L/4; la reducción, a L/2.</p></div></div>
      </div>`;
    const ctrl = $('#bn-ctrl', el);
    const mk = (key, label, unit, min, max, step, d) => rangeField({ key, label, unit, min, max, step, decimals: d, get: () => S[key], set: (v) => { if (!(v >= min && v <= max)) return `Fuera del dominio [${min}; ${max}]`; S[key] = v; this.update(); return null; } });
    [mk('Q_Ls', 'Caudal Q', 'L/s', 0.5, 60, 0.1, 2), mk('P1_kPa', 'Presión P₁ (manométrica)', 'kPa', 0, 800, 1, 0), mk('z1', 'Cota z₁', 'm', -10, 40, 0.1, 1), mk('z2', 'Cota z₂', 'm', -10, 40, 0.1, 1),
      mk('D1_mm', 'Diámetro D₁', 'mm', 20, 300, 1, 0), mk('D2_mm', 'Diámetro D₂', 'mm', 20, 300, 1, 0), mk('L', 'Longitud total L', 'm', 2, 500, 1, 0), mk('eps_mm', 'Rugosidad ε', 'mm', 0, 3, 0.001, 3),
      mk('hB', 'Carga de la bomba h_B', 'm', 0, 80, 0.5, 1), mk('hT', 'Carga extraída por la turbina h_T', 'm', 0, 80, 0.5, 1), mk('etaB', 'η bomba', '%', 20, 95, 1, 0), mk('etaT', 'η turbina', '%', 20, 95, 1, 0)].forEach(f => ctrl.appendChild(f));
    el.querySelectorAll('#bn-seg button').forEach(b => b.addEventListener('click', () => { this.sel = b.dataset.k; this.update(true); }));
    renderTex(el);
    this.cols = {}; const r = rnd(9); this.parts = Array.from({ length: 160 }, () => ({ x: r(), y: r() * 2 - 1 }));
    this.update();
  },
  update(selOnly = false) {
    const el = this.el; this.all = bernoulliAll(S); const c = this.all.find(x => x.key === this.sel); this.c = c;
    el.querySelectorAll('#bn-seg button').forEach(b => b.classList.toggle('on', b.dataset.k === this.sel));
    $('#bn-tag', el).textContent = SCENARIOS[this.sel].label;
    const hp1 = S.P1_kPa * 1000 / (S.rho * 9.80665), hv1 = c.v1 ** 2 / 19.6133, hv2 = c.v2 ** 2 / 19.6133;
    $('#bn-ro', el).innerHTML = [readout('v₁', fmt(c.v1, 3), 'm/s'), readout('v₂', fmt(c.v2, 3), 'm/s'), readout('E₁', fmt(c.E1, 3), 'm'), readout('E₂', fmt(c.E2, 3), 'm'),
      readout('h_L', fmt(c.hL, 3), 'm'), readout('P₂', fmt(c.P2 / 1000, 2), 'kPa', c.P2 < 0 ? '' : ''), readout('Residuo del balance', Math.abs(c.residual) < 1e-12 ? '0' : sci(Math.abs(c.residual), 1), ' m', 'good'),
      c.hB ? readout('Potencia hidráulica bomba', fmt(c.powerPumpHyd / 1000, 3), 'kW') : c.hT ? readout('Potencia al eje turbina', fmt(c.powerTurbineShaft / 1000, 3), 'kW') : readout('Carga cinética v₂²/2g', fmt(hv2, 3), 'm')].join('');
    if (selOnly && this.chP) return;
    const ds = this.all.map(k => ({ label: k.label, data: k.pts.map(p => ({ x: p.x, y: p.P / 1000 })), borderColor: COLORS[k.key], borderDash: k.key === 'ideal' ? [6, 4] : [], tension: 0 }));
    this.chP = mount($('#bn-chp', el), { type: 'line', data: { datasets: ds }, options: { parsing: false, interaction: { mode: 'nearest', intersect: false }, scales: { x: axis('Distancia [m]', { type: 'linear' }), y: axis('Presión manométrica [kPa]') } } });
    this.chE = mount($('#bn-che', el), { type: 'bar', data: { labels: this.all.map(k => k.label), datasets: [
      { label: 'E₁ [m]', data: this.all.map(k => k.E1), backgroundColor: 'rgba(8,121,201,0.8)' },
      { label: '+ h_B [m]', data: this.all.map(k => k.hB), backgroundColor: 'rgba(53,214,154,0.8)' },
      { label: '− h_T [m]', data: this.all.map(k => k.hT), backgroundColor: 'rgba(185,167,255,0.8)' },
      { label: '− h_L [m]', data: this.all.map(k => k.hL), backgroundColor: 'rgba(255,180,84,0.8)' },
      { label: 'E₂ [m]', data: this.all.map(k => k.E2), backgroundColor: 'rgba(39,217,242,0.85)' }] }, options: { scales: { x: axis(''), y: axis('Carga [m]', { beginAtZero: true }) } } });
    $('#bn-tbl', el).innerHTML = `<tr><th>Caso</th><th class="n">P₂ [kPa]</th><th class="n">E₂ [m]</th><th class="n">h_L [m]</th><th class="n">h_B [m]</th><th class="n">h_T [m]</th><th class="n">Residuo [m]</th></tr>` +
      this.all.map(k => `<tr><td>${k.label}</td><td class="n">${fmt(k.P2 / 1000, 2)}</td><td class="n">${fmt(k.E2, 3)}</td><td class="n">${fmt(k.hL, 3)}</td><td class="n">${fmt(k.hB, 2)}</td><td class="n">${fmt(k.hT, 2)}</td><td class="n">${Math.abs(k.residual) < 1e-12 ? '0' : sci(Math.abs(k.residual), 1)}</td></tr>`).join('');
  },
  frame(dt) {
    const cv = this.el.querySelector('#bn-cv'), fc = fitCanvas(cv); if (!fc || !this.c) return;
    const { g, w, h } = fc, c = this.c, pts = c.pts;
    g.clearRect(0, 0, w, h);
    const allE = this.all.flatMap(k => k.pts.map(p => p.E)), allz = pts.map(p => p.z);
    const hmin = Math.min(0, ...allz, ...this.all.flatMap(k => k.pts.map(p => p.HGL))) - 1, hmax = Math.max(...allE) * 1.06 + 1;
    const X = (x) => 46 + (w - 80) * x / S.L, Y = (v) => h - 40 - (h - 70) * (v - hmin) / (hmax - hmin);
    // Ejes
    g.strokeStyle = 'rgba(154,175,196,0.18)'; g.lineWidth = 1;
    for (let k = 0; k <= 5; k++) { const v = hmin + (hmax - hmin) * k / 5; g.beginPath(); g.moveTo(40, Y(v)); g.lineTo(w - 20, Y(v)); g.stroke(); text(g, `${fmt(v, 0)} m`, 6, Y(v) + 4, { color: '#9AAFC4', size: 10, weight: 600 }); }
    // Conducto
    const rpx = (D) => 6 + D / Math.max(S.D1_mm, S.D2_mm) * 10;
    g.lineWidth = 1;
    g.beginPath(); pts.forEach((p, i) => { const r = rpx(p.x < S.L / 2 ? S.D1_mm : S.D2_mm); i ? g.lineTo(X(p.x), Y(p.z) - r) : g.moveTo(X(p.x), Y(p.z) - r); });
    [...pts].reverse().forEach(p => { const r = rpx(p.x < S.L / 2 ? S.D1_mm : S.D2_mm); g.lineTo(X(p.x), Y(p.z) + r); }); g.closePath();
    g.fillStyle = 'rgba(8,121,201,0.35)'; g.fill(); g.strokeStyle = 'rgba(191,239,255,0.6)'; g.stroke();
    // Partículas dentro del conducto
    const vmax = Math.max(c.v1, c.v2);
    for (const p of this.parts) {
      const x = p.x * S.L, v = x < S.L / 2 ? c.v1 : c.v2; p.x += v * dt / 9 / Math.max(vmax, 0.5) * 2.2; if (p.x > 1) p.x -= 1;
      const z = S.z1 + (S.z2 - S.z1) * p.x, r = rpx(x < S.L / 2 ? S.D1_mm : S.D2_mm) * 0.8;
      g.fillStyle = 'rgba(191,239,255,0.9)'; g.beginPath(); g.arc(X(x), Y(z) + p.y * r, 1.8, 0, 7); g.fill();
    }
    // Máquina
    if (c.hB || c.hT) { const xd = X(S.L / 4), zd = Y(S.z1 + (S.z2 - S.z1) / 4); g.fillStyle = c.hB ? '#35D69A' : '#B9A7FF'; g.beginPath(); g.arc(xd, zd, 13, 0, 7); g.fill(); text(g, c.hB ? 'B' : 'T', xd, zd + 4, { align: 'center', color: '#071426' }); }
    // Líneas EGL y HGL
    const line = (key, color, dash) => { g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = 2.2; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p[key])) : g.moveTo(X(p.x), Y(p[key]))); g.stroke(); g.setLineDash([]); };
    line('E', '#27D9F2', []); line('HGL', '#FFB454', [6, 4]);
    // Piezómetros con columnas animadas
    const xs = [0.05, 0.4, 0.6, 0.95].map(f => f * S.L);
    xs.forEach((x, i) => {
      const p = pts.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a);
      const target = Y(p.HGL); this.cols[i] = this.cols[i] === undefined ? target : this.cols[i] + (target - this.cols[i]) * Math.min(1, dt * 4);
      const xx = X(p.x), base = Y(p.z) - rpx(S.D1_mm);
      g.fillStyle = 'rgba(191,239,255,0.10)'; g.fillRect(xx - 5, 24, 10, base - 24); g.strokeStyle = 'rgba(191,239,255,0.4)'; g.strokeRect(xx - 5, 24, 10, base - 24);
      const top = Math.max(24, Math.min(base, this.cols[i]));
      g.fillStyle = 'rgba(8,121,201,0.85)'; g.fillRect(xx - 4, top, 8, base - top);
      text(g, `${fmt(p.P / 1000, 0)} kPa`, xx + 8, top - 4, { color: '#FFB454', size: 10.5 });
    });
    text(g, 'Línea de energía', w - 24, Math.min(Y(pts.at(-1).E), Y(pts.at(-1).HGL) - 18) - 8, { align: 'right', color: '#27D9F2', size: 11 });
    text(g, 'Línea piezométrica', w - 24, Y(pts.at(-1).HGL) + 16, { align: 'right', color: '#FFB454', size: 11 });
    text(g, '1', X(0) - 12, Y(S.z1) + 4, { color: '#9AAFC4' }); text(g, '2', X(S.L) + 6, Y(S.z2) + 4, { color: '#9AAFC4' });
  },
};
