/** Módulo 5 · Pérdidas de energía: Darcy–Weisbach, Colebrook y pérdidas localizadas */
import { store } from '../core/store.js';
import { rangeField, readout, renderTex, $ } from '../core/ui.js';
import { fmt, sci } from '../core/format.js';
import { mount } from '../charts/theme.js';
import { lossesConfig } from '../charts/energyChart.js';
import { moodyConfig } from '../charts/performanceChart.js';
import { pipeSegment, swameeJain, haaland } from '../physics/frictionLosses.js';

const CALC = { Q_Ls: 10, D_mm: 80, L: 50, eps_mm: 0.045, nu_e6: 1.004, K: 2.5 };

export const lossesModule = {
  id: 'losses', title: 'Pérdidas de energía', desc: 'Pérdidas primarias por fricción y secundarias en accesorios', icon: 'flame',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>La fricción con la pared (pérdidas primarias) y los accesorios (pérdidas secundarias) convierten energía mecánica en calor. El factor de fricción depende del régimen (Re) y de la rugosidad relativa (ε/D). Se obtiene con 64/Re en régimen laminar y con la ecuación de Colebrook–White en régimen turbulento.</p></div>
      <div class="grid g-2">
        <div class="panel"><div class="panel-h"><i data-lucide="table"></i><h3>Tramos de la instalación principal</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl" id="ls-seg"></table></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="git-merge"></i><h3>Pérdidas localizadas</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl" id="ls-min"></table></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-bar"></i><h3>Pérdidas de carga por componente</h3><span class="sub" id="ls-tot"></span></div><div class="panel-b"><div class="chart-box tall"><canvas id="ls-ch"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="chart-scatter"></i><h3>Diagrama de Moody (Colebrook) y estado de cada tramo</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="ls-moody"></canvas></div></div></div>
      </div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="calculator"></i><h3>Calculadora de Darcy–Weisbach</h3><span class="sub tag input">independiente</span></div><div class="panel-b" id="ls-ctrl"></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="list-checks"></i><h3>Resultado del tramo</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="readouts" id="ls-ro"></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sigma"></i><h3>Ecuaciones</h3></div><div class="panel-b">
          <div class="formula" data-tex="h_f=f\\,\\frac{L}{D}\\,\\frac{v^2}{2g}\\qquad h_m=K\\,\\frac{v^2}{2g}\\qquad Re=\\frac{vD}{\\nu}"></div>
          <div class="formula" data-tex="\\frac{1}{\\sqrt f}=-2\\log_{10}\\!\\left(\\frac{\\varepsilon/D}{3.7}+\\frac{2.51}{Re\\sqrt f}\\right)"></div>
          <div class="formula" data-tex="f=\\frac{64}{Re}\\;(Re\\le 2300)"></div>
          <p class="note">Entre Re = 2300 y 4000 se interpola linealmente (zona de transición, comportamiento inestable). Swamee–Jain y Haaland se muestran solo como contraste de la solución iterativa.</p></div></div>
      </div>`;
    const ctrl = $('#ls-ctrl', el);
    const mk = (key, label, unit, min, max, step, d) => rangeField({ key, label, unit, min, max, step, decimals: d, get: () => CALC[key], set: (v) => { if (!(v >= min && v <= max)) return `Fuera del dominio [${min}; ${max}]`; CALC[key] = v; this.calc(); return null; } });
    [mk('Q_Ls', 'Caudal Q', 'L/s', 0.01, 100, 0.01, 2), mk('D_mm', 'Diámetro D', 'mm', 10, 500, 1, 0), mk('L', 'Longitud L', 'm', 0.5, 2000, 0.5, 1), mk('eps_mm', 'Rugosidad ε', 'mm', 0, 5, 0.0005, 4), mk('nu_e6', 'Viscosidad ν ×10⁻⁶', 'm²/s', 0.2, 2000, 0.01, 3), mk('K', 'ΣK de accesorios', '—', 0, 100, 0.1, 1)].forEach(f => ctrl.appendChild(f));
    renderTex(el);
    store.on('params', () => this.el.classList.contains('on') ? this.update() : (this.dirty = true));
    this.update(); this.calc();
  },
  update() {
    const el = this.el, r = store.result, sp = r.sp, S = r.segs;
    const rows = [['Aspiración', sp.Ds, sp.Ls, S.s], ['Impulsión tramo 1', sp.D1, sp.L1, S.a], ['Impulsión tramo 2', sp.D2, sp.L2, S.b]];
    $('#ls-seg', el).innerHTML = `<tr><th>Tramo</th><th class="n">D [mm]</th><th class="n">L [m]</th><th class="n">v [m/s]</th><th class="n">Re</th><th>Régimen</th><th class="n">ε/D</th><th class="n">f Colebrook</th><th class="n">f S–J</th><th class="n">h_f [m]</th></tr>` +
      rows.map(([n, D, L, s]) => `<tr><td>${n}</td><td class="n">${fmt(D * 1000, 0)}</td><td class="n">${fmt(L, 1)}</td><td class="n">${fmt(s.v, 3)}</td><td class="n">${fmt(s.Re, 0)}</td><td>${s.regime}</td><td class="n">${sci(s.rr, 2)}</td><td class="n">${fmt(s.f, 5)}</td><td class="n">${fmt(s.fSJ, 5)}</td><td class="n">${fmt(s.hf, 4)}</td></tr>`).join('');
    $('#ls-min', el).innerHTML = `<tr><th>Accesorio</th><th class="n">K</th><th class="n">v [m/s]</th><th class="n">h_m [m]</th><th class="n">% de h_L</th></tr>` +
      r.losses.items.filter(i => i.type === 'minor').map(i => `<tr><td>${i.label}</td><td class="n">${fmt(i.K, 3)}</td><td class="n">${fmt(i.v, 3)}</td><td class="n">${fmt(i.h, 4)}</td><td class="n">${fmt(100 * i.h / r.hL, 1)}</td></tr>`).join('') +
      `<tr><td><b>Total primarias</b></td><td></td><td></td><td class="n"><b>${fmt(r.hMajor, 4)}</b></td><td class="n">${fmt(100 * r.hMajor / r.hL, 1)}</td></tr><tr><td><b>Total secundarias</b></td><td></td><td></td><td class="n"><b>${fmt(r.hMinor, 4)}</b></td><td class="n">${fmt(100 * r.hMinor / r.hL, 1)}</td></tr>`;
    $('#ls-tot', el).innerHTML = `h<sub>L</sub> = <b class="cy">${fmt(r.hL, 3)} m</b> · ${fmt(r.sp.rho * 9.80665 * r.Q * r.hL, 0)} W disipados`;
    mount($('#ls-ch', el), lossesConfig(r));
    this.moody = rows.map(([n, , , s]) => ({ label: n, Re: s.Re, f: s.f }));
    this.drawMoody();
  },
  drawMoody(extra) { mount($('#ls-moody', this.el), moodyConfig(extra ? [...this.moody, extra] : this.moody)); },
  calc() {
    const s = pipeSegment({ Q: CALC.Q_Ls / 1000, D: CALC.D_mm / 1000, L: CALC.L, eps: CALC.eps_mm / 1000, nu: CALC.nu_e6 * 1e-6 });
    const hm = CALC.K * s.hv;
    $('#ls-ro', this.el).innerHTML = [readout('Velocidad v', fmt(s.v, 3), 'm/s'), readout('Reynolds', fmt(s.Re, 0), ''), readout('Régimen', s.regime, ''), readout('f (Colebrook / 64/Re)', fmt(s.f, 5), ''),
      readout('f Swamee–Jain', s.Re >= 4000 ? fmt(swameeJain(s.Re, s.rr), 5) : '—', ''), readout('f Haaland', s.Re >= 4000 ? fmt(haaland(s.Re, s.rr), 5) : '—', ''),
      readout('h_f', fmt(s.hf, 4), 'm'), readout('h_m', fmt(hm, 4), 'm'), readout('h total', fmt(s.hf + hm, 4), 'm', 'good'), readout('Gradiente h_f/L', fmt(s.hf / CALC.L * 100, 3), 'm/100 m')].join('');
    if (this.moody) this.drawMoody({ label: 'Calculadora', Re: s.Re, f: s.f });
  },
  onShow() { if (this.dirty) { this.dirty = false; this.update(); } },
};
