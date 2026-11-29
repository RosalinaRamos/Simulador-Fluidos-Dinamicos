/** Módulo 1 · Dashboard principal: escena 3D central, indicadores y gráficas sincronizadas */
import { store } from '../core/store.js';
import { h, refreshIcons, toast, $ } from '../core/ui.js';
import { fmt } from '../core/format.js';
import { kpiCard, setKpi, sparkline } from './indicators.js';
import { buildControlPanel, applyChanges } from './controls.js';
import { createMainScene } from '../simulation/scene.js';
import { mount } from '../charts/theme.js';
import { profileConfig } from '../charts/pressureChart.js';
import { balanceConfig, distributionConfig } from '../charts/energyChart.js';
import { saveScenario } from '../experiments/experimentManager.js';
import { go } from './navigation.js';

const STATE_TXT = { stopped: 'Detenida', starting: 'Arrancando', running: 'Operando', stopping: 'Deteniéndose', paused: 'Pausada', noflow: 'Sin caudal' };
export { STATE_TXT };

export function componentInfo(id) {
  const r = store.result, lv = store.live, sp = r.sp, L = r.losses, it = Object.fromEntries(L.items.map(i => [i.id, i]));
  const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
  const seg = (s, D, Ln, extra = '') => row('Diámetro', `${fmt(D * 1000, 0)} mm`) + row('Longitud', `${fmt(Ln, 1)} m`) + row('Velocidad', `${fmt(s.v, 3)} m/s`) + row('Reynolds', fmt(s.Re, 0)) + row('Régimen', s.regime) + row('ε/D', fmt(s.rr, 6)) + row('Factor f (Colebrook)', fmt(s.f, 5)) + row('h_f (Darcy)', `${fmt(s.hf, 4)} m`) + extra;
  const info = {
    tankA: ['Depósito A · aspiración', 'Superficie libre: punto 1 del balance (v ≈ 0).', row('Cota z_A', `${fmt(sp.zA, 2)} m`) + row('Presión manométrica', `${fmt(sp.PA / 1000, 2)} kPa`) + row('Energía E_A', `${fmt(r.EA, 3)} m`)],
    tankB: ['Depósito B · descarga', 'Superficie libre: punto 2 del balance (v ≈ 0).', row('Cota z_B', `${fmt(sp.zB, 2)} m`) + row('Presión manométrica', `${fmt(sp.PB / 1000, 2)} kPa`) + row('Energía E_B', `${fmt(r.EB, 3)} m`) + row('Carga estática', `${fmt(r.Hs, 3)} m`)],
    suction: ['Tubería de aspiración', 'Conduce el agua del depósito A al ojo del rodete.', seg(r.segs.s, sp.Ds, sp.Ls, row('Pérdidas locales', `${fmt(it.ent.h + it.els.h, 4)} m`))],
    seg1: ['Impulsión · tramo 1', 'Columna, retención, válvula y caudalímetro.', seg(r.segs.a, sp.D1, sp.L1, row('Pérdidas locales', `${fmt(it.el1.h + it.chk.h + it.val.h, 4)} m`))],
    seg2: ['Impulsión · tramo 2', 'Tramo de menor diámetro hasta el depósito B.', seg(r.segs.b, sp.D2, sp.L2, row('Codos modelados', sp.nEl) + row('Pérdidas locales', `${fmt(it.el2.h + it.ext.h + it.exit.h, 4)} m`))],
    reducer: ['Reducción concéntrica', 'Cambio de sección: la velocidad aumenta según A₁v₁ = A₂v₂.', row('D₁ → D₂', `${fmt(sp.D1 * 1000, 0)} → ${fmt(sp.D2 * 1000, 0)} mm`) + row('v₁ → v₂', `${fmt(r.segs.a.v, 3)} → ${fmt(r.segs.b.v, 3)} m/s`) + row('K', fmt(it.red.K, 4)) + row('h_m', `${fmt(it.red.h, 4)} m`)],
    pump: ['Bomba centrífuga', 'Aporta energía al fluido: h_B = Δ(P/ρg + v²/2g + z) entre su entrada y su salida.', row('Velocidad', `${fmt(lv.N, 0)} rpm`) + row('Caudal', `${fmt(r.Q * 1000, 3)} L/s`) + row('Carga h_B', `${fmt(r.H, 3)} m`) + row('Energía específica gH', `${fmt(r.wMass, 2)} J/kg`) + row('P hidráulica', `${fmt(r.Ph / 1000, 3)} kW`) + row('P al eje', `${fmt(r.Pshaft / 1000, 3)} kW`) + row('Par en el eje', `${fmt(r.torque, 2)} N·m`) + row('NPSH disponible', `${fmt(r.NPSHa, 2)} m`)],
    impeller: ['Rodete (impulsor)', 'Transfiere el par del eje al fluido, aumentando su energía cinética y de presión.', row('Velocidad', `${fmt(lv.N, 0)} rpm`) + row('ω', `${fmt(2 * Math.PI * lv.N / 60, 1)} rad/s`) + row('Carga aportada', `${fmt(lv.H, 3)} m`)],
    motor: ['Motor eléctrico', 'Convierte energía eléctrica en mecánica de rotación.', row('η_M', `${fmt(sp.etaM * 100, 1)} %`) + row('P eléctrica', `${fmt(r.Pelec / 1000, 3)} kW`) + row('P al eje', `${fmt(r.Pshaft / 1000, 3)} kW`) + row('Pérdidas', `${fmt(r.lossMotor / 1000, 3)} kW`)],
    check: ['Válvula de retención', 'Impide el retroceso del flujo al detener la bomba.', row('K', fmt(it.chk.K, 2)) + row('h_m', `${fmt(it.chk.h, 4)} m`)],
    valve: ['Válvula de compuerta (regulación)', 'Su apertura modifica K y, con ello, la curva del sistema.', row('K', fmt(it.val.K, 2)) + row('h_m', `${fmt(it.val.h, 4)} m`) + row('Potencia disipada', `${fmt(store.result.sp.rho * 9.80665 * r.Q * it.val.h, 1)} W`)],
    flowmeter: ['Caudalímetro electromagnético FIT-01', 'Lectura del caudal instantáneo (pérdida despreciable).', row('Q instantáneo', `${fmt(lv.Q * 1000, 3)} L/s`) + row('Q estacionario', `${fmt(r.Q * 1000, 3)} L/s`) + row('Flujo másico', `${fmt(sp.rho * r.Q, 3)} kg/s`)],
  };
  const g = { 'PI-01': ['Entrada de la bomba', 'P1'], 'PI-02': ['Salida de la bomba', 'P2'], 'PI-03': ['Antes de la reducción', 'P3'], 'PI-04': ['Final del tramo 2', 'P4'] }[id];
  if (g) return [`Manómetro ${id}`, g[0], row('Presión manométrica', `${fmt(lv[g[1]] / 1000, 2)} kPa`) + row('Presión absoluta', `${fmt((lv[g[1]] + 101325) / 1000, 2)} kPa`) + row('Carga de presión', `${fmt(lv[g[1]] / (sp.rho * 9.80665), 3)} m`)];
  return info[id];
}

export const dashboardModule = {
  id: 'dashboard', title: 'Dashboard principal', desc: 'Estado del sistema de bombeo en tiempo real', icon: 'layout-dashboard',
  mount(el) {
    el.innerHTML = `
      <div class="kpis">
        ${kpiCard({ id: 'q', label: 'Caudal actual', icon: 'waves', unit: 'L/s' })}
        ${kpiCard({ id: 'pin', label: 'Presión de entrada', icon: 'circle-gauge', unit: 'kPa', accent: 'var(--orange)' })}
        ${kpiCard({ id: 'pout', label: 'Presión de salida', icon: 'gauge', unit: 'kPa', accent: 'var(--orange)' })}
        ${kpiCard({ id: 'v', label: 'Velocidad del fluido (tramo 1)', icon: 'wind', unit: 'm/s', accent: 'var(--green)' })}
        ${kpiCard({ id: 'ph', label: 'Potencia hidráulica', icon: 'zap', unit: 'kW', accent: 'var(--blue)' })}
        ${kpiCard({ id: 'hl', label: 'Pérdidas de energía', icon: 'flame', unit: 'm', accent: 'var(--red)' })}
        ${kpiCard({ id: 'eta', label: 'Rendimiento de la instalación', icon: 'percent', unit: '%', accent: 'var(--green)' })}
        <div class="kpi" id="kpi-state" style="--accent:var(--muted)"><div class="kpi-l"><i data-lucide="power"></i>Estado de la bomba</div><div class="kpi-v kpi-state"><span class="val">Detenida</span></div><canvas class="spark" width="200" height="26"></canvas></div>
      </div>
      <div class="dash-main">
        <div>
          <div class="viewport" id="vp-main">
            <div class="vp-toolbar">
              <button class="icon-btn" data-v="general" title="Vista general"><i data-lucide="scan"></i></button>
              <button class="icon-btn" data-v="pump" title="Acercar a la bomba"><i data-lucide="fan"></i></button>
              <button class="icon-btn" data-v="tank" title="Depósito elevado"><i data-lucide="cylinder"></i></button>
              <button class="icon-btn" data-v="top" title="Vista en planta"><i data-lucide="map"></i></button>
              <button class="icon-btn" data-t="cut" aria-pressed="false" title="Vista de corte de la bomba"><i data-lucide="scissors"></i></button>
              <button class="icon-btn" data-t="labels" aria-pressed="true" title="Etiquetas"><i data-lucide="tags"></i></button>
              <button class="icon-btn" data-t="color" aria-pressed="false" title="Colorear por presión / velocidad"><i data-lucide="palette"></i></button>
              <button class="icon-btn" data-t="profile" aria-pressed="false" title="Perfil de velocidad en la sección"><i data-lucide="chart-no-axes-gantt"></i></button>
              <button class="icon-btn" data-t="bubbles" aria-pressed="true" title="Burbujas"><i data-lucide="sparkle"></i></button>
              <button class="icon-btn" data-v="reset" title="Restablecer vista"><i data-lucide="rotate-ccw"></i></button>
            </div>
            <div class="vp-status" id="vp-status" hidden></div>
            <div class="vp-legend"><span id="lg-name">Velocidad</span><span id="lg-min">0</span><span class="bar" id="lg-bar"></span><span id="lg-max">—</span></div>
            <div class="vp-hint">Arrastre para rotar · rueda para acercar · clic derecho para desplazar · clic en un componente para ver sus datos</div>
            <div class="vp-info" id="vp-info" hidden><button class="icon-btn" aria-label="Cerrar"><i data-lucide="x"></i></button><h4></h4><p></p><dl class="kv"></dl></div>
          </div>
          <div class="action-bar">
            <button class="btn go" data-a="start"><i data-lucide="play"></i>INICIAR SIMULACIÓN</button>
            <button class="btn" data-a="pause"><i data-lucide="pause"></i>PAUSAR</button>
            <button class="btn danger" data-a="stop"><i data-lucide="square"></i>DETENER BOMBA</button>
            <button class="btn warn" data-a="reset"><i data-lucide="rotate-ccw"></i>REINICIAR</button>
            <span class="sep"></span>
            <button class="btn" data-a="apply"><i data-lucide="check-check"></i>APLICAR CAMBIOS</button>
            <button class="btn" data-a="compare"><i data-lucide="git-compare-arrows"></i>COMPARAR ESCENARIOS</button>
            <button class="btn primary" data-a="results"><i data-lucide="file-chart-column"></i>VER RESULTADOS</button>
          </div>
        </div>
        <div id="ctrl-host"></div>
      </div>
      <div id="dash-alerts" style="margin-top:14px;display:grid;gap:8px"></div>
      <div class="grid g-3" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Presión frente a distancia</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ch-dash-p"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="chart-column-stacked"></i><h3>Balance de energía A → B</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ch-dash-b"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="layers"></i><h3>Distribución de energía</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box"><canvas id="ch-dash-d"></canvas></div></div></div>
      </div>`;
    this.scene = createMainScene($('#vp-main', el), store, { reduced: document.body.classList.contains('reduce-motion') });
    buildControlPanel($('#ctrl-host', el));
    const sc = this.scene, info = $('#vp-info', el);
    $('#lg-bar', el).style.background = sc.colormapCSS;
    sc.onSelect(id => {
      const d = id && componentInfo(id);
      if (!d) { info.hidden = true; return; }
      info.hidden = false; info.dataset.id = id;
      info.querySelector('h4').textContent = d[0]; info.querySelector('p').textContent = d[1]; info.querySelector('dl').innerHTML = d[2];
    });
    info.querySelector('button').addEventListener('click', () => sc.clearSelection());
    el.querySelectorAll('.vp-toolbar [data-v]').forEach(b => b.addEventListener('click', () => sc.view(b.dataset.v === 'reset' ? 'general' : b.dataset.v)));
    el.querySelectorAll('.vp-toolbar [data-t]').forEach(b => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
      const t = b.dataset.t;
      if (t === 'cut') sc.setCut(on);
      if (t === 'labels') sc.setLabels(on);
      if (t === 'profile') sc.setProfile(on);
      if (t === 'bubbles') sc.setBubbles(on);
      if (t === 'color') { sc.setColorMode(on ? 'pressure' : 'velocity'); this.legend(); }
    }));
    el.querySelector('.action-bar').addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'start') { store.start(); }
      if (a === 'pause') store.pause();
      if (a === 'stop') store.stop();
      if (a === 'reset') { store.reset(); sc.view('general'); toast('Simulación reiniciada con el escenario base.', 'info'); }
      if (a === 'apply') applyChanges();
      if (a === 'compare') { const s = saveScenario(null, store.params); toast(`«${s.name}» guardado. Modifique parámetros y guarde más escenarios para compararlos.`, 'good'); go('results'); }
      if (a === 'results') go('results');
    });
    const charts = () => {
      const r = store.result;
      this.chP = mount($('#ch-dash-p', el), profileConfig(r));
      this.chB = mount($('#ch-dash-b', el), balanceConfig(r));
      this.chD = mount($('#ch-dash-d', el), distributionConfig(r));
    };
    charts();
    store.on('params', () => { if (this.el.classList.contains('on')) charts(); else this.dirty = true; this.alerts(); this.legend(); if (!info.hidden) sc.onSelectRefresh?.(); });
    store.on('live', () => this.live());
    store.on('state', () => this.live());
    this.alerts(); this.legend(); this.live();
    this.charts = charts;
  },
  legend() {
    const sc = this.scene, r = store.result, el = this.el;
    if (sc.opts.colorMode === 'pressure') { el.querySelector('#lg-name').textContent = 'Presión [kPa]'; el.querySelector('#lg-min').textContent = fmt(sc.pRange[0], 0); el.querySelector('#lg-max').textContent = fmt(sc.pRange[1], 0); }
    else { el.querySelector('#lg-name').textContent = 'Velocidad [m/s]'; el.querySelector('#lg-min').textContent = '0'; el.querySelector('#lg-max').textContent = fmt(Math.max(1, r.segs.s.v, r.segs.a.v, r.segs.b.v) * (sc.opts.profile ? 1.35 : 1.15), 2); }
  },
  alerts() {
    const r = store.result, box = this.el.querySelector('#dash-alerts');
    const items = [];
    if (r.status === 'noflow') items.push(`<div class="callout bad"><b>Sin caudal:</b> ${r.note}</div>`);
    r.warnings.forEach(w => items.push(`<div class="callout warn">${w}</div>`));
    if (r.params.mode === 'flow') items.push(`<div class="callout">Modo caudal especificado: la velocidad de bomba necesaria para ${fmt(r.Q * 1000, 2)} L/s es <b>${fmt(r.N, 0)} rpm</b> (curva modelo).</div>`);
    box.innerHTML = items.join('');
  },
  live() {
    const lv = store.live, el = this.el, st = store.sim.state, hist = store.history;
    setKpi(el, 'q', lv.Q * 1000); setKpi(el, 'pin', lv.P1 / 1000, 1); setKpi(el, 'pout', lv.P2 / 1000, 1);
    setKpi(el, 'v', lv.v1); setKpi(el, 'ph', lv.Ph / 1000, 3); setKpi(el, 'hl', lv.hL, 3); setKpi(el, 'eta', lv.eta * 100, 1);
    setKpi(el, 'state', STATE_TXT[st]);
    const stCard = el.querySelector('#kpi-state');
    stCard.style.setProperty('--accent', { running: 'var(--green)', starting: 'var(--orange)', stopping: 'var(--orange)', paused: 'var(--cyan)', noflow: 'var(--red)' }[st] || 'var(--muted)');
    const spark = (id, key, c) => { const cv = el.querySelector(`#kpi-${id} canvas`); if (cv) sparkline(cv, hist.map(p => p[key]), c); };
    spark('q', 'Q', '#27D9F2'); spark('pin', 'Pin', '#FFB454'); spark('pout', 'Pout', '#FFB454'); spark('v', 'v', '#35D69A'); spark('ph', 'Ph', '#0879C9'); spark('hl', 'hL', '#FF5D70'); spark('eta', 'eta', '#35D69A'); spark('state', 'N', '#9AAFC4');
    const vs = el.querySelector('#vp-status');
    if (st === 'stopped') { vs.hidden = false; vs.textContent = 'Bomba detenida · pulse «Iniciar simulación» para arrancar (modelo transitorio de columna rígida).'; }
    else if (st === 'starting' || st === 'stopping') { vs.hidden = false; vs.textContent = `${STATE_TXT[st]} · N = ${fmt(lv.N, 0)} rpm · Q = ${fmt(lv.Q * 1000, 2)} L/s · a = ${fmt(lv.a1, 3)} m/s²`; }
    else vs.hidden = true;
    const info = el.querySelector('#vp-info');
    if (!info.hidden && info.dataset.id && (this._t = (this._t || 0) + 1) % 5 === 0) { const d = componentInfo(info.dataset.id); if (d) info.querySelector('dl').innerHTML = d[2]; }
  },
  onShow() { this.scene?.setVisible(true); if (this.dirty) { this.dirty = false; this.charts(); } },
  onHide() { this.scene?.setVisible(false); },
  frame(dt) { this.scene?.frame(dt); },
};
