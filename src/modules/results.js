/** Módulo 9 · Resultados y reportes: tablas, comparación de escenarios y exportación PDF */
import { store } from '../core/store.js';
import { $, toast, refreshIcons } from '../core/ui.js';
import { fmt, sci } from '../core/format.js';
import { mount } from '../charts/theme.js';
import { scenariosConfig } from '../charts/performanceChart.js';
import { scenarios, saveScenario, removeScenario, experimentalData } from '../experiments/experimentManager.js';
import { efficiencySet } from '../physics/efficiency.js';

export const resultsModule = {
  id: 'results', title: 'Resultados y reportes', desc: 'Resumen técnico, escenarios comparados e informe PDF', icon: 'file-chart-column',
  mount(el) {
    el.innerHTML = `
      <div class="mod-intro"><p>Todos los valores proceden del motor físico con los parámetros introducidos. El informe PDF separa los <b>resultados simulados</b> de las <b>mediciones experimentales</b> registradas por el usuario.</p>
        <div class="actions"><button class="btn primary" id="rs-pdf"><i data-lucide="file-down"></i>EXPORTAR INFORME PDF</button><button class="btn" id="rs-csv"><i data-lucide="sheet"></i>Exportar CSV</button></div></div>
      <div class="grid g-3">
        <div class="panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>Parámetros de entrada</h3><span class="sub tag input">introducidos</span></div><div class="panel-b"><div class="tbl-wrap" style="max-height:430px"><table class="tbl" id="rs-in"></table></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="calculator"></i><h3>Resultados principales</h3><span class="sub tag calc">calculados</span></div><div class="panel-b"><div class="tbl-wrap" style="max-height:430px"><table class="tbl" id="rs-out"></table></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="git-compare-arrows"></i><h3>Escenarios guardados</h3><span class="sub"><button class="btn" id="rs-save"><i data-lucide="save"></i>Guardar actual</button></span></div><div class="panel-b"><div class="scen-list" id="rs-scen"></div></div></div>
      </div>
      <div class="grid g-2" style="margin-top:16px">
        <div class="panel"><div class="panel-h"><i data-lucide="chart-column"></i><h3>Comparación de escenarios</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="rs-ch"></canvas></div></div></div>
        <div class="panel"><div class="panel-h"><i data-lucide="map-pin"></i><h3>Estaciones del recorrido</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="tbl-wrap" style="max-height:340px"><table class="tbl" id="rs-st"></table></div></div></div>
      </div>`;
    $('#rs-save', el).addEventListener('click', () => { const s = saveScenario(null, store.params); toast(`«${s.name}» guardado.`, 'good'); this.update(); });
    $('#rs-pdf', el).addEventListener('click', async (e) => {
      const b = e.currentTarget; b.disabled = true; b.innerHTML = '<i data-lucide="loader"></i>Generando…'; refreshIcons();
      try { const { generateReport } = await import('../reports/pdfGenerator.js'); await generateReport(store); toast('Informe PDF generado.', 'good'); }
      catch (err) { console.error(err); toast(`No se pudo generar el PDF: ${err.message}`, 'bad'); }
      b.disabled = false; b.innerHTML = '<i data-lucide="file-down"></i>EXPORTAR INFORME PDF'; refreshIcons();
    });
    $('#rs-csv', el).addEventListener('click', () => this.csv());
    store.on('params', () => this.el.classList.contains('on') ? this.update() : (this.dirty = true));
    this.update();
  },
  rowsIn() {
    const p = store.params;
    return [['Modo de cálculo', p.mode === 'flow' ? 'Caudal especificado' : 'Punto de operación', ''], [p.mode === 'flow' ? 'Caudal especificado' : 'Velocidad de la bomba', p.mode === 'flow' ? fmt(p.Q_Ls, 2) : fmt(p.N_rpm, 0), p.mode === 'flow' ? 'L/s' : 'rpm'],
      ['Densidad ρ', fmt(p.rho, 1), 'kg/m³'], ['Viscosidad cinemática ν', fmt(p.nu_e6, 3) + ' ×10⁻⁶', 'm²/s'], ['Presión de vapor', fmt(p.pv_kPa, 3), 'kPa'], ['Rugosidad ε', fmt(p.eps_mm, 4), 'mm'],
      ['z_A / z_B', `${fmt(p.zA, 2)} / ${fmt(p.zB, 2)}`, 'm'], ['P_A / P_B (manométrica)', `${fmt(p.PA_kPa, 1)} / ${fmt(p.PB_kPa, 1)}`, 'kPa'],
      ['Aspiración Dₛ × Lₛ', `${p.Ds_mm} × ${fmt(p.Ls, 1)}`, 'mm × m'], ['Tramo 1 D₁ × L₁', `${p.D1_mm} × ${fmt(p.L1, 1)}`, 'mm × m'], ['Tramo 2 D₂ × L₂', `${p.D2_mm} × ${fmt(p.L2, 1)}`, 'mm × m'],
      ['K válvula / ΣK adicional / codos', `${fmt(p.Kvalve, 2)} / ${fmt(p.Kextra, 1)} / ${p.nElbows}`, '—'], ['Bomba modelo H₀ / Q_máx / N₀', `${fmt(p.H0, 1)} / ${fmt(p.Qmax_Ls, 1)} / ${p.N0}`, 'm / L/s / rpm'], ['η_B / η_M', `${fmt(p.etaPump, 1)} / ${fmt(p.etaMotor, 1)}`, '%']];
  },
  rowsOut() {
    const r = store.result, e = efficiencySet(r);
    return [['Caudal Q', fmt(r.Q * 1000, 3), 'L/s'], ['Velocidad de la bomba N', fmt(r.N, 0), 'rpm'], ['Carga de la bomba h_B', fmt(r.H, 3), 'm'], ['Carga estática H_est', fmt(r.Hs, 3), 'm'],
      ['Pérdidas totales h_L', fmt(r.hL, 3), 'm'], ['  primarias / secundarias', `${fmt(r.hMajor, 3)} / ${fmt(r.hMinor, 3)}`, 'm'], ['v aspiración / tramo 1 / tramo 2', `${fmt(r.segs.s.v, 3)} / ${fmt(r.segs.a.v, 3)} / ${fmt(r.segs.b.v, 3)}`, 'm/s'],
      ['Presión entrada / salida bomba', `${fmt(r.Pin / 1000, 2)} / ${fmt(r.Pout / 1000, 2)}`, 'kPa'], ['NPSH disponible', fmt(r.NPSHa, 2), 'm'], ['Potencia hidráulica', fmt(r.Ph / 1000, 3), 'kW'], ['Potencia al eje', fmt(r.Pshaft / 1000, 3), 'kW'],
      ['Potencia eléctrica', fmt(r.Pelec / 1000, 3), 'kW'], ['Potencia útil (elevación)', fmt(r.Puseful / 1000, 3), 'kW'], ['η bomba / motor / grupo', `${fmt(e.pump, 1)} / ${fmt(e.motor, 1)} / ${fmt(e.group, 1)}`, '%'], ['η instalación', fmt(e.install, 2), '%'],
      ['Residuo del balance de energía', sci(Math.abs(r.balanceResidual) || 0, 2), 'm']];
  },
  update() {
    const el = this.el, r = store.result;
    const tbl = (rows) => `<tr><th>Magnitud</th><th class="n">Valor</th><th>Unidad</th></tr>` + rows.map(([a, b, c]) => `<tr><td>${a}</td><td class="n">${b}</td><td>${c}</td></tr>`).join('');
    $('#rs-in', el).innerHTML = tbl(this.rowsIn()); $('#rs-out', el).innerHTML = tbl(this.rowsOut());
    $('#rs-st', el).innerHTML = `<tr><th>Estación</th><th class="n">x [m]</th><th class="n">z [m]</th><th class="n">v [m/s]</th><th class="n">P [kPa]</th><th class="n">E [m]</th></tr>` +
      r.profile.pts.filter(p => p.tag).map(p => `<tr><td>${p.tag}</td><td class="n">${fmt(p.x, 2)}</td><td class="n">${fmt(p.z, 2)}</td><td class="n">${fmt(p.v, 3)}</td><td class="n">${fmt(p.P / 1000, 2)}</td><td class="n">${fmt(p.E, 3)}</td></tr>`).join('');
    const sc = scenarios();
    $('#rs-scen', el).innerHTML = sc.length ? sc.map(s => `<div class="scen"><div><b>${s.name}</b><div class="meta">Q ${fmt(s.Q, 2)} L/s · H ${fmt(s.H, 2)} m · ${fmt(s.Pel, 2)} kW · η ${fmt(s.eta, 1)} %</div></div><button class="icon-btn" data-del="${s.id}" title="Eliminar"><i data-lucide="trash-2"></i></button></div>`).join('') : '<p class="note">Aún no hay escenarios. Guarde el estado actual, modifique parámetros y guarde de nuevo para compararlos.</p>';
    el.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { removeScenario(b.dataset.del); this.update(); }));
    const cur = { name: 'Actual (sin guardar)', Q: r.Q * 1000, H: r.H, hL: r.hL, Pel: r.Pelec / 1000, eta: r.etaInstall * 100 };
    mount($('#rs-ch', el), scenariosConfig([...sc.slice(-5), cur]));
    refreshIcons();
  },
  csv() {
    const lines = [['Seccion', 'Magnitud', 'Valor', 'Unidad'], ...this.rowsIn().map(r => ['Entrada', ...r]), ...this.rowsOut().map(r => ['Resultado (simulado)', ...r]),
      ...store.result.profile.pts.filter(p => p.tag).map(p => ['Estacion', p.tag, `x=${p.x.toFixed(3)}; P=${(p.P / 1000).toFixed(3)} kPa; E=${p.E.toFixed(4)} m`, '']),
      ...experimentalData().map(p => ['Experimental (usuario)', 'Q;H', `${p.x};${p.y}`, 'L/s;m'])];
    const blob = new Blob(['\ufeff' + lines.map(l => l.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `HydroEnergyPro_resultados_${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  },
  onShow() { this.dirty = false; this.update(); },
};
