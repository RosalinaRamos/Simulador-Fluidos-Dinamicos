/** Módulo 6 · Laboratorio de aceleración: temporal (media y transitoria) y convectiva */
import { store } from '../core/store.js';
import { rangeField, readout, renderTex, $ } from '../core/ui.js';
import { fmt } from '../core/format.js';
import { mount } from '../charts/theme.js';
import { vtConfig } from '../charts/velocityChart.js';
import { meanAcceleration, uniformMotion, nozzleField, startupTransient } from '../physics/acceleration.js';
import { fitCanvas, arrow, text, rnd } from './common.js';

const A = { v1: 0.8, v2: 3.2, dt: 4 };
const N = { Q_Ls: 8, Din_mm: 100, Dout_mm: 45, Ln: 0.6 };

export const accelerationModule = {
  id: 'acceleration', title: 'Laboratorio de aceleración', desc: 'Cinemática del fluido: aceleración media, local y convectiva', icon: 'gauge',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>Una partícula de fluido puede acelerarse de dos maneras. Lo hace cuando el flujo cambia con el tiempo (aceleración local ∂v/∂t), como en el arranque de una bomba. También lo hace cuando avanza hacia una zona donde la velocidad es mayor aunque el flujo sea estacionario (aceleración convectiva v·∂v/∂x), como en una tobera.</p></div>
      <div class="grid g-3">
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>A · Aceleración media</h3><span class="sub tag input">introducidos</span></div><div class="panel-b" id="ac-a"></div></div>
        <div class="panel span-2"><div class="panel-h"><i data-lucide="move-right"></i><h3>Partícula con aceleración uniforme · vectores v y a</h3><span class="sub tag sim">animación</span></div><div class="panel-b"><canvas class="canvas2d" id="ac-cva" style="height:200px"></canvas><div class="readouts" id="ac-roa" style="margin-top:12px"></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Velocidad frente al tiempo (caso A)</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ac-cha"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sigma"></i><h3>Definiciones</h3></div><div class="panel-b">
          <div class="formula" data-tex="a_{media}=\\frac{v_2-v_1}{\\Delta t}=\\frac{\\Delta v}{\\Delta t}"></div>
          <div class="formula" data-tex="\\vec a=\\frac{D\\vec v}{Dt}=\\underbrace{\\frac{\\partial \\vec v}{\\partial t}}_{\\text{local}}+\\underbrace{(\\vec v\\cdot\\nabla)\\vec v}_{\\text{convectiva}}\\;\\xrightarrow{\\;1D\\;}\\;a=\\frac{\\partial v}{\\partial t}+v\\frac{\\partial v}{\\partial x}"></div>
          <div class="formula" data-tex="\\text{Tobera: } v(x)=\\frac{Q}{A(x)},\\quad a_c=v\\frac{dv}{dx}=-\\frac{2v^2}{D}\\frac{dD}{dx}"></div>
          <div class="formula" data-tex="\\text{Arranque: } \\sum\\frac{L_i}{gA_i}\\,\\frac{dQ}{dt}=H_B(Q,N)-H_{sys}(Q)"></div></div></div>
      </div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>B · Tobera en flujo estacionario</h3><span class="sub tag input">introducidos</span></div><div class="panel-b" id="ac-b"></div></div>
        <div class="panel span-2"><div class="panel-h"><i data-lucide="scan-eye"></i><h3>Aceleración convectiva: la partícula marcada se acelera aunque ∂v/∂t = 0</h3><span class="sub tag sim">animación</span></div><div class="panel-b"><canvas class="canvas2d" id="ac-cvb" style="height:220px"></canvas><div class="readouts" id="ac-rob" style="margin-top:12px"></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Partícula en la tobera: v(t) y a(t)</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ac-chb"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="power"></i><h3>C · Arranque y parada de la instalación (aceleración local)</h3>
          <span class="sub"><button class="btn" data-c="start"><i data-lucide="play"></i>Simular arranque</button> <button class="btn" data-c="stop"><i data-lucide="square"></i>Simular parada</button></span></div>
          <div class="panel-b"><div class="chart-box"><canvas id="ac-chc"></canvas></div><div class="readouts" id="ac-roc" style="margin-top:12px"></div>
          <p class="note" style="margin-top:8px">Modelo de columna rígida (sin compresibilidad ni golpe de ariete) con los parámetros actuales del laboratorio. Supone una rampa de arranque suave del motor de 1,2 s y una parada en 2 s. La válvula de retención impide el flujo inverso.</p></div></div>
      </div>`;
    const mk = (S, key, label, unit, min, max, step, d, cb) => rangeField({ key, label, unit, min, max, step, decimals: d, get: () => S[key], set: (v) => { if (!(v >= min && v <= max)) return `Fuera del dominio [${min}; ${max}]`; S[key] = v; cb(); return null; } });
    [mk(A, 'v1', 'Velocidad inicial v₁', 'm/s', 0, 10, 0.05, 2, () => this.calcA()), mk(A, 'v2', 'Velocidad final v₂', 'm/s', 0, 10, 0.05, 2, () => this.calcA()), mk(A, 'dt', 'Intervalo de tiempo Δt', 's', 0.1, 30, 0.1, 1, () => this.calcA())].forEach(f => $('#ac-a', el).appendChild(f));
    [mk(N, 'Q_Ls', 'Caudal Q', 'L/s', 0.5, 40, 0.1, 1, () => this.calcB()), mk(N, 'Din_mm', 'Diámetro de entrada', 'mm', 20, 300, 1, 0, () => this.calcB()), mk(N, 'Dout_mm', 'Diámetro de salida', 'mm', 10, 300, 1, 0, () => this.calcB()), mk(N, 'Ln', 'Longitud de la tobera', 'm', 0.05, 5, 0.01, 2, () => this.calcB())].forEach(f => $('#ac-b', el).appendChild(f));
    el.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => this.calcC(b.dataset.c === 'stop')));
    renderTex(el);
    const r = rnd(5); this.pb = Array.from({ length: 120 }, () => ({ x: r(), y: r() * 2 - 1 })); this.tA = 0; this.tB = 0;
    this.calcA(); this.calcB(); this.calcC(false);
  },
  calcA() {
    const m = meanAcceleration(A.v1, A.v2, A.dt); this.mA = m; const s = uniformMotion(A.v1, A.v2, A.dt);
    $('#ac-roa', this.el).innerHTML = [readout('Δv = v₂ − v₁', fmt(m.dv, 3), 'm/s'), readout('a media', fmt(m.a, 4), 'm/s²', 'good'), readout('Distancia recorrida', fmt(s.at(-1).x, 3), 'm'), readout('Tipo', m.a > 0 ? 'Aceleración' : m.a < 0 ? 'Desaceleración' : 'Velocidad constante', '')].join('');
    mount($('#ac-cha', this.el), vtConfig(s, { accel: true }));
  },
  calcB() {
    const f = nozzleField(N); this.f = f;
    $('#ac-rob', this.el).innerHTML = [readout('v entrada', fmt(f.vin, 3), 'm/s'), readout('v salida', fmt(f.vout, 3), 'm/s'), readout('Tiempo de tránsito', fmt(f.tTransit * 1000, 1), 'ms'),
      readout('a media de la partícula', fmt(f.aMeanParticle, 2), 'm/s²'), readout('a convectiva máxima', fmt(f.acMax, 2), 'm/s²', 'good'), readout('Aceleración local ∂v/∂t', '0', 'm/s²')].join('');
    mount($('#ac-chb', this.el), vtConfig(f.traj.map(p => ({ t: p.t * 1000, v: p.v, a: p.a })), { accel: true, label: 'Velocidad de la partícula (calculada)' }));
  },
  calcC(stop) {
    const r = store.result, sp = r.sp;
    const tr = stop ? startupTransient(sp, { Ntarget: 0, Q0: r.Q, N0start: r.N, stop: true, tEnd: 12 }) : startupTransient(sp, { Ntarget: r.N, tEnd: 12 });
    const s = tr.series; const vEnd = s.at(-1).v1, vSS = r.segs.a.v;
    const t95 = stop ? s.find(p => p.v1 <= 0.05 * vSS)?.t : s.find(p => p.v1 >= 0.95 * vSS)?.t;
    const aMax = Math.max(...s.map(p => Math.abs(p.a1)));
    $('#ac-roc', this.el).innerHTML = [readout('Inercia Σ L/(gA)', fmt(tr.I, 1), 's²/m²'), readout(stop ? 'Tiempo hasta 5 % de v' : 'Tiempo hasta 95 % de v', t95 !== undefined ? fmt(t95, 2) : '> 12', 's'),
      readout('|a| máxima (tramo 1)', fmt(aMax, 3), 'm/s²', 'good'), readout('v final (tramo 1)', fmt(vEnd, 3), 'm/s')].join('');
    mount($('#ac-chc', this.el), vtConfig(s.map(p => ({ t: p.t, v: p.v1, a: p.a1 })), { accel: true, label: `Velocidad en el tramo 1 · ${stop ? 'parada' : 'arranque'} (calculada)` }));
  },
  frame(dt) {
    // Caso A
    let fc = fitCanvas(this.el.querySelector('#ac-cva'));
    if (fc) {
      const { g, w, h } = fc; g.clearRect(0, 0, w, h);
      this.tA = (this.tA + dt) % (A.dt + 1);
      const t = Math.min(this.tA, A.dt), a = this.mA.a, total = A.v1 * A.dt + 0.5 * a * A.dt * A.dt || 1;
      const x = (A.v1 * t + 0.5 * a * t * t) / Math.max(total, 1e-9), v = A.v1 + a * t, cy = h / 2;
      g.fillStyle = 'rgba(8,121,201,0.22)'; g.fillRect(20, cy - 40, w - 40, 80); g.strokeStyle = 'rgba(191,239,255,0.5)'; g.strokeRect(20, cy - 40, w - 40, 80);
      const px = 40 + (w - 100) * Math.max(0, Math.min(1, x));
      for (let k = 0; k <= 10; k++) { const tk = A.dt * k / 10, xk = (A.v1 * tk + 0.5 * a * tk * tk) / total; g.fillStyle = 'rgba(154,175,196,0.4)'; g.beginPath(); g.arc(40 + (w - 100) * xk, cy + 30, 2.5, 0, 7); g.fill(); }
      g.fillStyle = '#F5F8FC'; g.beginPath(); g.arc(px, cy, 9, 0, 7); g.fill();
      const vs = 18; arrow(g, px, cy, px + v * vs, cy, '#35D69A', 3); if (Math.abs(a) > 1e-9) arrow(g, px, cy - 22, px + Math.sign(a) * Math.min(120, 25 + Math.abs(a) * 25), cy - 22, '#FFB454', 2.5);
      text(g, `t = ${fmt(t, 2)} s   v = ${fmt(v, 2)} m/s   a = ${fmt(a, 3)} m/s²`, 24, 22, { color: '#d4e2ef', size: 12 });
      text(g, 'v', px + v * vs + 6, cy + 4, { color: '#35D69A' }); text(g, 'a', px + Math.sign(a) * Math.min(120, 25 + Math.abs(a) * 25) + 6, cy - 18, { color: '#FFB454' });
    }
    // Caso B
    fc = fitCanvas(this.el.querySelector('#ac-cvb'));
    if (fc && this.f) {
      const { g, w, h } = fc, f = this.f; g.clearRect(0, 0, w, h);
      const x0 = 40, x1 = w - 40, cy = h / 2 + 10, Dm = Math.max(N.Din_mm, N.Dout_mm), half = (fx) => (N.Din_mm + (N.Dout_mm - N.Din_mm) * fx) / Dm * h * 0.32;
      g.beginPath(); g.moveTo(x0, cy - half(0)); g.lineTo(x1, cy - half(1)); g.lineTo(x1, cy + half(1)); g.lineTo(x0, cy + half(0)); g.closePath();
      g.fillStyle = 'rgba(8,121,201,0.25)'; g.fill(); g.strokeStyle = 'rgba(191,239,255,0.6)'; g.lineWidth = 2; g.stroke();
      const vAt = (fx) => N.Q_Ls / 1000 / (Math.PI * ((N.Din_mm + (N.Dout_mm - N.Din_mm) * fx) / 1000) ** 2 / 4);
      const slow = 1.4 / f.tTransit;
      for (const p of this.pb) { p.x += vAt(p.x) / N.Ln * dt / slow; if (p.x > 1) p.x -= 1; g.fillStyle = 'rgba(191,239,255,0.85)'; g.beginPath(); g.arc(x0 + (x1 - x0) * p.x, cy + p.y * half(p.x) * 0.9, 1.8, 0, 7); g.fill(); }
      this.tB = (this.tB + dt) % 1.8; const tt = Math.min(1.4, this.tB) / 1.4 * f.tTransit;
      const pt = f.traj.reduce((a, b) => Math.abs(b.t - tt) < Math.abs(a.t - tt) ? b : a), fx = pt.x / N.Ln, px = x0 + (x1 - x0) * fx;
      g.fillStyle = '#FFB454'; g.beginPath(); g.arc(px, cy, 7, 0, 7); g.fill();
      arrow(g, px, cy, px + Math.min(160, pt.v * 14), cy, '#35D69A', 3); arrow(g, px, cy - 18, px + Math.min(140, 15 + pt.a / Math.max(1, f.acMax) * 110), cy - 18, '#FFB454', 2.4);
      text(g, `v = ${fmt(pt.v, 2)} m/s · a_c = ${fmt(pt.a, 1)} m/s²`, 24, 22, { color: '#d4e2ef', size: 12 });
      text(g, 'Flujo estacionario: en cada punto fijo v no cambia con el tiempo', w - 24, h - 12, { align: 'right', color: '#9AAFC4', size: 11, weight: 600 });
    }
  },
  onShow() { this.calcC(false); },
};
