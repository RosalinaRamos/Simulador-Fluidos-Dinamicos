/** Módulo 4 · Sistema de bombeo hidráulico: bomba centrífuga, curvas y transferencia de energía */
import { store } from '../core/store.js';
import { storeField, readout, renderTex, $, h, refreshIcons } from '../core/ui.js';
import { fmt } from '../core/format.js';
import { curves } from '../physics/energyBalance.js';
import { mount } from '../charts/theme.js';
import { pumpCurvesConfig } from '../charts/performanceChart.js';
import { createPumpScene } from '../simulation/pumpScene.js';
import { experimentalData } from '../experiments/experimentManager.js';
import { STATE_TXT } from '../components/dashboard.js';

export const pumpingModule = {
  id: 'pumping', title: 'Sistema de bombeo hidráulico', desc: 'Bomba centrífuga, curva del sistema y punto de operación', icon: 'fan',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>La bomba convierte potencia mecánica del eje en energía del fluido. El caudal de trabajo es el punto donde la carga que entrega la bomba iguala a la que exige el sistema (carga estática más pérdidas).</p>
        <div class="actions"><button class="btn go" data-a="start"><i data-lucide="play"></i>INICIAR</button><button class="btn danger" data-a="stop"><i data-lucide="square"></i>DETENER</button><button class="icon-btn" id="pp-cut" aria-pressed="true" title="Vista de corte"><i data-lucide="scissors"></i></button></div></div>
      <div class="grid g-3">
        <div class="panel span-2"><div class="panel-h"><i data-lucide="box"></i><h3>Bomba centrífuga y motor · vista de corte</h3><span class="sub" id="pp-state"></span></div>
          <div class="panel-b"><div class="viewport pump-view" id="pp-vp"><div class="vp-hint">El rodete gira a N/25 para que el giro sea visible</div></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>Bomba y motor</h3><span class="sub tag input">introducidos</span></div><div class="panel-b" id="pp-ctrl">
          <div class="field"><label>Modo de cálculo</label><div class="seg"><button data-m="operating">Punto de operación</button><button data-m="flow">Caudal especificado</button></div></div></div></div>
      </div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel span-2"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Curvas de la bomba, del sistema y punto de operación</h3><span class="sub"><span class="tag calc">calculado</span> <span class="tag exp">experimental</span></span></div><div class="panel-b"><div class="chart-box tall"><canvas id="pp-ch"></canvas></div>
          <p class="note" style="margin-top:8px">Curva de bomba: modelo parabólico H = H₀(N/N₀)² − kQ², con k = H₀/Q²ₘₐₓ, coherente con las leyes de afinidad. Es un modelo matemático documentado, no la curva de un fabricante. Los puntos experimentales solo aparecen si el usuario los registra en el módulo «Experimentos».</p></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="calculator"></i><h3>Punto de operación</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="readouts" id="pp-ro"></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="arrow-up-from-line"></i><h3>Cómo aporta energía la bomba</h3></div><div class="panel-b" id="pp-energy"></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="sigma"></i><h3>Ecuaciones</h3></div><div class="panel-b">
          <div class="formula" data-tex="h_B=\\left(\\frac{P}{\\rho g}+\\frac{v^2}{2g}+z\\right)_{\\text{salida}}-\\left(\\frac{P}{\\rho g}+\\frac{v^2}{2g}+z\\right)_{\\text{entrada}}"></div>
          <div class="formula" data-tex="P_h=\\rho g Q h_B\\qquad P_{eje}=\\frac{P_h}{\\eta_B}\\qquad P_{el}=\\frac{P_{eje}}{\\eta_M}\\qquad T=\\frac{P_{eje}}{\\omega}"></div>
          <div class="formula" data-tex="\\frac{Q_2}{Q_1}=\\frac{N_2}{N_1}\\qquad \\frac{H_2}{H_1}=\\left(\\frac{N_2}{N_1}\\right)^2\\qquad \\frac{P_2}{P_1}=\\left(\\frac{N_2}{N_1}\\right)^3"></div>
          <div class="formula" data-tex="NPSH_d=\\frac{P_{abs,e}}{\\rho g}+\\frac{v_e^2}{2g}-\\frac{P_v}{\\rho g}"></div></div></div>
      </div>`;
    const ctrl = $('#pp-ctrl', el);
    this.fields = [storeField('N_rpm', 'Velocidad de giro N', 'rpm', 300, 3000, 10, 0), storeField('Q_Ls', 'Caudal especificado Q', 'L/s', 0.5, 40, 0.1, 2),
      storeField('H0', 'Carga a caudal nulo H₀ (a N₀)', 'm', 5, 120, 0.5, 1), storeField('Qmax_Ls', 'Caudal a carga nula Q_máx (a N₀)', 'L/s', 2, 120, 0.5, 1),
      storeField('N0', 'Velocidad de referencia N₀', 'rpm', 900, 3600, 10, 0), storeField('etaPump', 'Rendimiento de la bomba η_B', '%', 20, 92, 0.5, 1), storeField('etaMotor', 'Rendimiento del motor η_M', '%', 50, 98, 0.5, 1)];
    this.fields.forEach(f => ctrl.appendChild(f));
    ctrl.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => store.setParam('mode', b.dataset.m)));
    el.querySelector('[data-a=start]').addEventListener('click', () => store.start());
    el.querySelector('[data-a=stop]').addEventListener('click', () => store.stop());
    renderTex(el);
    this.scene = createPumpScene($('#pp-vp', el));
    $('#pp-cut', el).addEventListener('click', (e) => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); this.scene.setCut(on); });
    store.on('params', () => this.el.classList.contains('on') ? this.update() : (this.dirty = true));
    store.on('pending', () => this.fields.forEach(f => f.sync()));
    store.on('live', () => { if (this.el.classList.contains('on')) $('#pp-state', this.el).textContent = `${STATE_TXT[store.sim.state]} · ${fmt(store.live.N, 0)} rpm · ${fmt(store.live.Q * 1000, 2)} L/s`; });
    this.update();
  },
  update() {
    const el = this.el, r = store.result, cv = curves(store.params);
    this.fields.forEach(f => f.sync());
    const m = store.params.mode;
    el.querySelectorAll('#pp-ctrl .seg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
    this.fields[0].setDisabled(m === 'flow'); this.fields[1].setDisabled(m !== 'flow');
    this.ch = mount($('#pp-ch', el), pumpCurvesConfig(cv, experimentalData()));
    $('#pp-ro', el).innerHTML = [readout('Caudal Q', fmt(r.Q * 1000, 3), 'L/s'), readout('Carga h_B', fmt(r.H, 3), 'm'), readout('Velocidad N', fmt(r.N, 0), 'rpm'),
      readout('Energía específica gH', fmt(r.wMass, 1), 'J/kg'), readout('P hidráulica', fmt(r.Ph / 1000, 3), 'kW'), readout('P al eje', fmt(r.Pshaft / 1000, 3), 'kW'),
      readout('P eléctrica', fmt(r.Pelec / 1000, 3), 'kW'), readout('Par T', fmt(r.torque, 2), 'N·m'), readout('η grupo motor–bomba', fmt(r.etaGroup * 100, 1), '%'), readout('NPSH disponible', fmt(r.NPSHa, 2), 'm', r.NPSHa > 3 ? 'good' : '')].join('');
    const sp = r.sp, pin = r.profile.pts.find(p => p.tag?.startsWith('Entrada bomba')), pout = r.profile.pts.find(p => p.tag?.startsWith('Salida bomba'));
    $('#pp-energy', el).innerHTML = `
      <p class="note" style="margin-bottom:10px">Lecturas calculadas en los manómetros PI-01 (entrada) y PI-02 (salida), ambos a la cota del eje (z = 0):</p>
      <div class="tbl-wrap"><table class="tbl"><tr><th>Término</th><th class="n">Entrada</th><th class="n">Salida</th><th class="n">Aumento</th></tr>
      <tr><td>Carga de presión P/ρg [m]</td><td class="n">${fmt(pin.hp, 3)}</td><td class="n">${fmt(pout.hp, 3)}</td><td class="n">${fmt(pout.hp - pin.hp, 3)}</td></tr>
      <tr><td>Carga cinética v²/2g [m]</td><td class="n">${fmt(pin.hv, 4)}</td><td class="n">${fmt(pout.hv, 4)}</td><td class="n">${fmt(pout.hv - pin.hv, 4)}</td></tr>
      <tr><td>Carga potencial z [m]</td><td class="n">0</td><td class="n">0</td><td class="n">0</td></tr>
      <tr><td><b>Energía total E [m]</b></td><td class="n">${fmt(pin.E, 3)}</td><td class="n">${fmt(pout.E, 3)}</td><td class="n"><b class="cy">${fmt(pout.E - pin.E, 3)}</b></td></tr></table></div>
      <p class="note" style="margin-top:10px">El aumento de energía total coincide con la carga de la curva modelo h<sub>B</sub> = ${fmt(r.H, 3)} m (diferencia ${fmt(Math.abs(pout.E - pin.E - r.H), 12)} m). El ${fmt(100 * (pout.hp - pin.hp) / Math.max(1e-12, pout.E - pin.E), 1)} % del aporte aparece como carga de presión y el resto como carga cinética. Rendimiento hidráulico de la bomba: η<sub>B</sub> = ${fmt(sp.etaP * 100, 1)} %. El rendimiento global del conjunto motor–bomba es η<sub>B</sub>·η<sub>M</sub> = ${fmt(r.etaGroup * 100, 1)} %.</p>`;
  },
  onShow() { this.scene?.setVisible(true); if (this.dirty) { this.dirty = false; this.update(); } },
  onHide() { this.scene?.setVisible(false); },
  frame(dt) { this.scene?.frame(dt, store.live.N, store.sim.state === 'paused'); },
};
