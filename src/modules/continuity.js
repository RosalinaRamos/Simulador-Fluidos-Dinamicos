/** Módulo 2 · Laboratorio de continuidad: Q = A·v, A₁v₁ = A₂v₂ */
import { continuityAnalysis, area } from '../physics/continuity.js';
import { rangeField, readout, renderTex, $ } from '../core/ui.js';
import { fmt, sci } from '../core/format.js';
import { mount } from '../charts/theme.js';
import { C, axis } from '../charts/theme.js';
import { fitCanvas, arrow, rnd, text } from './common.js';

const S = { mode: 'Q', Q_Ls: 12, v1: 1.5, D1_mm: 100, D2_mm: 60, P1_kPa: 120, rho: 998.2 };

export const continuityModule = {
  id: 'continuity', title: 'Laboratorio de continuidad', desc: 'Conservación de la masa en un conducto de sección variable', icon: 'waves',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>En flujo estacionario e incompresible la masa que entra por la sección 1 sale por la sección 2. Si el área disminuye, la velocidad aumenta en la misma proporción. Modifique el caudal o los diámetros y observe la velocidad de las partículas y la verificación numérica.</p></div>
      <div class="grid g-3">
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>Datos de entrada</h3><span class="sub tag input">introducidos</span></div><div class="panel-b" id="ct-ctrl">
          <div class="field"><label>Dato conocido</label><div class="seg"><button data-m="Q">Caudal Q</button><button data-m="v1">Velocidad v₁</button></div></div>
        </div></div>
        <div class="panel span-2"><div class="panel-h"><i data-lucide="scan-eye"></i><h3>Conducto con reducción · trazadores de flujo</h3><span class="sub tag sim">animación sincronizada con v(x) = Q/A(x)</span></div><div class="panel-b"><canvas class="canvas2d" id="ct-cv"></canvas></div></div>
      </div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="calculator"></i><h3>Resultados</h3><span class="sub tag calc">calculados</span></div><div class="panel-b"><div class="readouts" id="ct-ro"></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sigma"></i><h3>Ecuaciones aplicadas</h3></div><div class="panel-b">
          <div class="formula" data-tex="A=\\dfrac{\\pi D^{2}}{4}\\qquad Q=A\\,v"></div>
          <div class="formula" data-tex="\\dot m=\\rho A_1 v_1=\\rho A_2 v_2\\;\\Rightarrow\\; A_1v_1=A_2v_2"></div>
          <div class="formula" data-tex="\\dfrac{v_2}{v_1}=\\dfrac{A_1}{A_2}=\\left(\\dfrac{D_1}{D_2}\\right)^{2}"></div>
          <div class="formula" data-tex="P_2=P_1+\\tfrac{1}{2}\\rho\\,(v_1^{2}-v_2^{2})\\quad\\text{(Bernoulli ideal, misma cota)}"></div>
          <p class="note" id="ct-sub"></p></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Velocidad frente a posición</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ct-ch"></canvas></div></div></div>
      </div>`;
    const ctrl = $('#ct-ctrl', el);
    const mk = (key, label, unit, min, max, step, d) => rangeField({ key, label, unit, min, max, step, decimals: d, get: () => S[key], set: (v) => { if (!(v >= min && v <= max)) return `Valor fuera del dominio [${min}; ${max}] ${unit}`; S[key] = v; this.update(); return null; } });
    this.fQ = mk('Q_Ls', 'Caudal volumétrico Q', 'L/s', 0.5, 60, 0.1, 2); this.fv = mk('v1', 'Velocidad inicial v₁', 'm/s', 0.1, 6, 0.01, 2);
    [this.fQ, this.fv, mk('D1_mm', 'Diámetro de entrada D₁', 'mm', 20, 300, 1, 0), mk('D2_mm', 'Diámetro de salida D₂', 'mm', 20, 300, 1, 0), mk('P1_kPa', 'Presión en la sección 1', 'kPa', 0, 500, 1, 0), mk('rho', 'Densidad ρ', 'kg/m³', 600, 1600, 0.1, 1)].forEach(f => ctrl.appendChild(f));
    ctrl.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { S.mode = b.dataset.m; this.update(); }));
    renderTex(el);
    const r = rnd(42); this.parts = Array.from({ length: 260 }, () => ({ x: r(), y: r() * 2 - 1 }));
    this.update();
  },
  calc() {
    const c = continuityAnalysis({ Q: S.mode === 'Q' ? S.Q_Ls / 1000 : undefined, v1: S.v1, D1: S.D1_mm / 1000, D2: S.D2_mm / 1000, rho: S.rho });
    c.P2 = S.P1_kPa * 1000 + 0.5 * S.rho * (c.v1 ** 2 - c.v2 ** 2);
    return c;
  },
  update() {
    const el = this.el, c = this.calc(); this.c = c;
    el.querySelectorAll('.seg button').forEach(b => b.classList.toggle('on', b.dataset.m === S.mode));
    this.fQ.setDisabled(S.mode !== 'Q'); this.fv.setDisabled(S.mode === 'Q');
    if (S.mode === 'Q') this.fv.querySelector('.num').value = c.v1.toFixed(3); else this.fQ.querySelector('.num').value = (c.Q * 1000).toFixed(3);
    $('#ct-ro', el).innerHTML = [
      readout('Área A₁', fmt(c.A1 * 1e4, 3), 'cm²'), readout('Área A₂', fmt(c.A2 * 1e4, 3), 'cm²'),
      readout('Velocidad v₁', fmt(c.v1, 3), 'm/s'), readout('Velocidad v₂', fmt(c.v2, 3), 'm/s'),
      readout('Q₁ = A₁v₁', fmt(c.Q1 * 1000, 4), 'L/s'), readout('Q₂ = A₂v₂', fmt(c.Q2 * 1000, 4), 'L/s'),
      readout('Flujo másico ṁ', fmt(c.mdot, 3), 'kg/s'), readout('Relación v₂/v₁', fmt(c.ratioV, 3), ''),
      readout('P₂ (ideal)', fmt(c.P2 / 1000, 2), 'kPa'),
      readout('Verificación |Q₁−Q₂|/Q', c.residual === 0 ? '0' : sci(c.residual, 1), c.residual < 1e-12 ? ' ✓' : '', 'good'),
    ].join('');
    $('#ct-sub', el).innerHTML = `Sustitución: v₂ = v₁ (D₁/D₂)² = ${fmt(c.v1, 3)} × (${fmt(S.D1_mm, 0)}/${fmt(S.D2_mm, 0)})² = <b>${fmt(c.v2, 3)} m/s</b>. ${c.P2 < 0 ? '<span class="bad">La presión ideal en 2 resulta negativa (manométrica): posible cavitación.</span>' : ''}`;
    // Gráfica v(x)
    const L = 1.0, D = (x) => x < 0.35 ? S.D1_mm : x > 0.55 ? S.D2_mm : S.D1_mm + (S.D2_mm - S.D1_mm) * (x - 0.35) / 0.2;
    const pts = []; for (let i = 0; i <= 80; i++) { const x = L * i / 80; pts.push({ x, y: c.Q / area(D(x) / 1000) }); }
    mount($('#ct-ch', el), { type: 'line', data: { datasets: [{ label: 'v(x) = Q/A(x) (calculada)', data: pts, borderColor: C.green, backgroundColor: 'rgba(53,214,154,0.12)', fill: 'origin' }] },
      options: { parsing: false, animation: false, scales: { x: axis('Posición relativa x/L', { type: 'linear', min: 0, max: 1 }), y: axis('Velocidad [m/s]', { beginAtZero: true }) } } });
  },
  frame(dt) {
    const cv = this.el.querySelector('#ct-cv'), fc = fitCanvas(cv); if (!fc) return;
    const { g, w, h } = fc, c = this.c;
    g.clearRect(0, 0, w, h);
    const x0 = 30, x1 = w - 30, cy = h * 0.62, Hmax = h * 0.42, Dm = Math.max(S.D1_mm, S.D2_mm);
    const half = (fx) => { const D = fx < 0.35 ? S.D1_mm : fx > 0.55 ? S.D2_mm : S.D1_mm + (S.D2_mm - S.D1_mm) * (fx - 0.35) / 0.2; return D / Dm * Hmax / 2; };
    // Pared
    g.beginPath(); for (let i = 0; i <= 100; i++) { const f = i / 100, x = x0 + (x1 - x0) * f; i ? g.lineTo(x, cy - half(f)) : g.moveTo(x, cy - half(f)); }
    for (let i = 100; i >= 0; i--) { const f = i / 100; g.lineTo(x0 + (x1 - x0) * f, cy + half(f)); } g.closePath();
    const grd = g.createLinearGradient(0, cy - Hmax / 2, 0, cy + Hmax / 2); grd.addColorStop(0, 'rgba(39,217,242,0.10)'); grd.addColorStop(0.5, 'rgba(8,121,201,0.22)'); grd.addColorStop(1, 'rgba(39,217,242,0.10)');
    g.fillStyle = grd; g.fill(); g.strokeStyle = 'rgba(191,239,255,0.7)'; g.lineWidth = 2; g.stroke();
    // Partículas: avance proporcional a v(x)
    const vmax = Math.max(c.v1, c.v2), pxPerS = (x1 - x0) / 3.2 / Math.max(vmax, 0.5);
    for (const p of this.parts) {
      const D = half(p.x) * 2 / Hmax * Dm; const v = c.Q / area(D / 1000);
      p.x += v * pxPerS * dt / (x1 - x0); if (p.x > 1) p.x -= 1;
      const x = x0 + (x1 - x0) * p.x, y = cy + p.y * half(p.x) * 0.9;
      const t = Math.min(1, v / Math.max(vmax, 1e-6));
      g.fillStyle = `rgba(${Math.round(39 + 216 * t * 0.6)},${Math.round(217 - 40 * t)},242,0.95)`; g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
    }
    // Vectores de velocidad y etiquetas
    const sx = (f) => x0 + (x1 - x0) * f;
    const vs = 70 / Math.max(vmax, 0.1);
    arrow(g, sx(0.12), cy, sx(0.12) + c.v1 * vs, cy, '#35D69A', 3); arrow(g, sx(0.72), cy, sx(0.72) + c.v2 * vs, cy, '#35D69A', 3);
    text(g, `v₁ = ${fmt(c.v1, 2)} m/s`, sx(0.12), cy + half(0.12) + 20, { color: '#35D69A' });
    text(g, `v₂ = ${fmt(c.v2, 2)} m/s`, sx(0.72), cy + half(0.72) + 20, { color: '#35D69A' });
    text(g, `A₁ = ${fmt(c.A1 * 1e4, 1)} cm²`, sx(0.12), cy - half(0.12) - 10, { color: '#9AAFC4', size: 11 });
    text(g, `A₂ = ${fmt(c.A2 * 1e4, 1)} cm²`, sx(0.72), cy - half(0.72) - 10, { color: '#9AAFC4', size: 11 });
    // Piezómetros (presión ideal)
    const pScale = (h * 0.42) / Math.max(S.P1_kPa, c.P2 / 1000, 1);
    [[0.22, S.P1_kPa], [0.82, c.P2 / 1000]].forEach(([f, P], i) => {
      const x = sx(f), base = cy - half(f), top = base - Math.max(0, P) * pScale * 0.9;
      g.fillStyle = 'rgba(191,239,255,0.12)'; g.fillRect(x - 6, 14, 12, base - 14);
      g.fillStyle = 'rgba(8,121,201,0.75)'; g.fillRect(x - 5, top, 10, base - top);
      text(g, `P${i + 1} = ${fmt(P, 1)} kPa`, x + 12, Math.max(26, top + 4), { color: '#FFB454', size: 11 });
    });
    text(g, `Q = ${fmt(c.Q * 1000, 2)} L/s constante`, w / 2, 20, { align: 'center', color: '#27D9F2', size: 12.5 });
  },
};
