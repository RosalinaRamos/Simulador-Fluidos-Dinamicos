/** Módulo 7 · Análisis de rendimiento: flujo de potencia, rendimientos y curva de la instalación */
import { store } from '../core/store.js';
import { renderTex, $, readout } from '../core/ui.js';
import { fmt } from '../core/format.js';
import { efficiencySet, powerFlows, performanceCurve } from '../physics/efficiency.js';
import { gaugeSVG, sankeySVG } from '../components/indicators.js';
import { mount } from '../charts/theme.js';
import { performanceCurveConfig } from '../charts/performanceChart.js';

export const performanceModule = {
  id: 'performance', title: 'Análisis de rendimiento', desc: 'Del consumo eléctrico a la energía útil entregada al fluido', icon: 'chart-spline',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>Cada conversión tiene pérdidas. El motor pierde energía en el devanado y por fricción; la bomba, por recirculación, choques y rozamiento; y la tubería, por fricción y accesorios. El rendimiento global resulta del producto de los rendimientos parciales (η = P útil / P de entrada).</p></div>
      <div class="panel"><div class="panel-h"><i data-lucide="workflow"></i><h3>Flujo de potencia (diagrama de Sankey)</h3><span class="sub" id="pf-close"></span></div><div class="panel-b" id="pf-sankey"></div></div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="gauge"></i><h3>Rendimientos</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="gauges" id="pf-gauges"></div>
          <p class="note" style="margin-top:10px">Se distinguen el rendimiento de la bomba (η<sub>B</sub> = P<sub>h</sub>/P<sub>eje</sub>), el del motor (η<sub>M</sub>) y el del conjunto motor–bomba (η<sub>B</sub>·η<sub>M</sub>). El de la instalación descuenta además las pérdidas en tuberías y accesorios (P<sub>útil</sub>/P<sub>el</sub>).</p></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="table"></i><h3>Energía por unidad de masa, de peso y potencia</h3></div><div class="panel-b"><div class="tbl-wrap"><table class="tbl" id="pf-tbl"></table></div></div></div>
      </div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel span-2"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Curva de rendimiento de la instalación (variando la velocidad de la bomba)</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="pf-ch"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="lightbulb"></i><h3>Interpretación</h3></div><div class="panel-b" id="pf-int"></div></div>
      </div>
      <div class="panel" style="margin-top:16px"><div class="panel-h"><i data-lucide="sigma"></i><h3>Ecuaciones</h3></div><div class="panel-b grid g-3">
        <div class="formula" data-tex="\\eta=\\frac{P_{\\acute util}}{P_{entrada}}\\times 100"></div>
        <div class="formula" data-tex="P_{\\acute util}=\\rho g Q\\left[\\frac{P_B-P_A}{\\rho g}+(z_B-z_A)\\right]=P_h-\\rho g Q h_L"></div>
        <div class="formula" data-tex="\\eta_{inst}=\\eta_M\\,\\eta_B\\,\\frac{H_{est}}{H_{est}+h_L}"></div></div></div>`;
    renderTex(el);
    store.on('params', () => this.el.classList.contains('on') ? this.update() : (this.dirty = true));
    this.update();
  },
  update() {
    const el = this.el, r = store.result, e = efficiencySet(r), f = powerFlows(r);
    if (r.Q <= 0) { $('#pf-sankey', el).innerHTML = `<div class="callout bad">No hay caudal en las condiciones actuales: ${r.note}</div>`; }
    else $('#pf-sankey', el).innerHTML = sankeySVG(f);
    $('#pf-close', el).innerHTML = `Cierre del balance de potencia: ${fmt(Math.abs(f.closure), 6)} W`;
    $('#pf-gauges', el).innerHTML = gaugeSVG(e.motor, 'Motor η_M', '#9AAFC4') + gaugeSVG(e.pump, 'Bomba η_B', '#B9A7FF') + gaugeSVG(e.group, 'Motor–bomba', '#27D9F2') + gaugeSVG(e.install, 'Instalación', '#35D69A');
    const sp = r.sp, rows = [['Aporte de la bomba h_B', r.H], ['Carga estática H_est', r.Hs], ['Pérdidas h_L', r.hL], ['  · primarias (fricción)', r.hMajor], ['  · secundarias (accesorios)', r.hMinor]];
    $('#pf-tbl', el).innerHTML = `<tr><th>Magnitud</th><th class="n">Por peso [m = J/N]</th><th class="n">Por masa [J/kg]</th><th class="n">Potencia [W]</th></tr>` +
      rows.map(([n, H]) => `<tr><td>${n}</td><td class="n">${fmt(H, 3)}</td><td class="n">${fmt(H * sp.g, 2)}</td><td class="n">${fmt(sp.rho * sp.g * r.Q * H, 1)}</td></tr>`).join('') +
      `<tr><td>Potencia al eje</td><td class="n">—</td><td class="n">—</td><td class="n">${fmt(r.Pshaft, 1)}</td></tr><tr><td>Potencia eléctrica</td><td class="n">—</td><td class="n">—</td><td class="n">${fmt(r.Pelec, 1)}</td></tr>`;
    const cur = performanceCurve(store.params);
    mount($('#pf-ch', el), performanceCurveConfig(cur, r.Q > 0 ? { Q: r.Q * 1000, eta: e.install } : null));
    const big = r.losses.items.reduce((a, b) => b.h > a.h ? b : a);
    const etaMax = cur.length ? cur.reduce((a, b) => b.eta > a.eta ? b : a) : null;
    $('#pf-int', el).innerHTML = r.Q > 0 ? `<div style="display:grid;gap:10px;font-size:12.8px;color:#d4e2ef">
      <p>De cada 100 W eléctricos, <b class="ok">${fmt(e.install, 1)} W</b> elevan el fluido de A a B. Se pierden ${fmt(100 * f.lossMotor / f.Pelec, 1)} W en el motor, ${fmt(100 * f.lossPump / f.Pelec, 1)} W en la bomba y ${fmt(100 * (f.lossMajor + f.lossMinor) / f.Pelec, 1)} W en las tuberías.</p>
      <p>La mayor pérdida individual es <b>${big.label.toLowerCase()}</b> (${fmt(big.h, 3)} m; ${fmt(100 * big.h / r.hL, 1)} % de h<sub>L</sub>).</p>
      <p>Al reducir la velocidad baja el caudal, las pérdidas caen con ≈Q² y el rendimiento de la instalación sube${etaMax ? ` hasta ${fmt(etaMax.eta, 1)} % (con Q = ${fmt(etaMax.Q, 2)} L/s)` : ''}, aunque se transporta menos agua.</p>
      <p class="note">Con η<sub>B</sub> y η<sub>M</sub> constantes (hipótesis del modelo), la variación del rendimiento de la instalación se debe solo a las pérdidas hidráulicas.</p></div>` : `<div class="callout bad">${r.note}</div>`;
  },
  onShow() { if (this.dirty) { this.dirty = false; this.update(); } },
};
