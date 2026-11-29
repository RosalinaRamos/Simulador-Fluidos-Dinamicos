/** Módulo 8 · Modo experimentación: siete experimentos virtuales reproducibles */
import { store } from '../core/store.js';
import { $, h, toast, refreshIcons } from '../core/ui.js';
import { fmt } from '../core/format.js';
import { mount, C, axis } from '../charts/theme.js';
import { EXPERIMENTS } from '../experiments/scenarios.js';
import { saveScenario, addExperimental, experimentalData, clearExperimental } from '../experiments/experimentManager.js';

export const experimentsModule = {
  id: 'experiments', title: 'Experimentos', desc: 'Siete experimentos virtuales con barridos paramétricos', icon: 'flask-conical',
  sel: 'e1', last: {},
  mount(el) {
    el.innerHTML = `
      <div class="grid" style="grid-template-columns:300px minmax(0,1fr)">
        <div style="display:grid;gap:16px;align-content:start">
          <div class="panel"><div class="panel-h"><i data-lucide="list"></i><h3>Experimentos</h3></div><div class="panel-b"><div class="exp-list" id="ex-list"></div></div></div>
          <div class="panel"><div class="panel-h"><i data-lucide="clipboard-pen"></i><h3>Mediciones experimentales</h3><span class="sub tag exp">reales</span></div><div class="panel-b">
            <p class="note" style="margin-bottom:10px">Registre aquí pares Q–H medidos en un banco de ensayo real. Se graficarán separados de los datos calculados. El simulador no genera datos experimentales.</p>
            <div class="exp-input"><div><label class="note">Q medido [L/s]</label><input id="ex-q" type="number" step="0.01" min="0"></div><div><label class="note">H medida [m]</label><input id="ex-h" type="number" step="0.01" min="0"></div><button class="btn" id="ex-add"><i data-lucide="plus"></i></button></div>
            <div id="ex-data" class="note" style="margin-top:10px"></div></div></div>
        </div>
        <div style="display:grid;gap:16px;align-content:start;min-width:0">
          <div class="panel"><div class="panel-h"><i data-lucide="flask-conical"></i><h3 id="ex-title"></h3>
            <span class="sub"><button class="btn primary" id="ex-run"><i data-lucide="play"></i>EJECUTAR EXPERIMENTO</button> <button class="btn" id="ex-save"><i data-lucide="save"></i>GUARDAR ESCENARIO</button></span></div>
            <div class="panel-b"><div class="progress" style="margin-bottom:12px"><span id="ex-prog"></span></div><div class="grid g-2 exp-sec" id="ex-desc"></div></div></div>
          <div class="grid g-2">
            <div class="panel"><div class="panel-h"><i data-lucide="chart-spline"></i><h3>Resultados gráficos</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="chart-box tall"><canvas id="ex-ch"></canvas></div></div></div>
            <div class="panel"><div class="panel-h"><i data-lucide="table"></i><h3>Tabla de resultados</h3><span class="sub tag calc">calculado</span></div><div class="panel-b"><div class="tbl-wrap" style="max-height:340px"><table class="tbl" id="ex-tbl"></table></div></div></div>
          </div>
          <div class="grid g-2">
            <div class="panel"><div class="panel-h"><i data-lucide="lightbulb"></i><h3>Interpretación física</h3></div><div class="panel-b"><p id="ex-int" style="color:#d4e2ef;font-size:13px">Ejecute el experimento para obtener la interpretación a partir de los valores calculados.</p></div></div>
            <div class="panel"><div class="panel-h"><i data-lucide="badge-check"></i><h3>Conclusión</h3></div><div class="panel-b"><p id="ex-con" style="color:#d4e2ef;font-size:13px">—</p></div></div>
          </div>
        </div>
      </div>`;
    $('#ex-list', el).innerHTML = EXPERIMENTS.map((e, i) => `<button class="exp-item" data-id="${e.id}"><span class="exp-num">${i + 1}</span><span><b>${e.title}</b><span>${e.short}</span></span></button>`).join('');
    el.querySelectorAll('.exp-item').forEach(b => b.addEventListener('click', () => { this.sel = b.dataset.id; this.show(); }));
    $('#ex-run', el).addEventListener('click', () => this.run());
    $('#ex-save', el).addEventListener('click', () => { const s = saveScenario(`${EXPERIMENTS.find(e => e.id === this.sel).title} · base`, store.params); toast(`Escenario «${s.name}» guardado para comparación.`, 'good'); });
    $('#ex-add', el).addEventListener('click', () => {
      const q = +$('#ex-q', el).value, hh = +$('#ex-h', el).value;
      if (!(q > 0) || !(hh > 0)) { toast('Introduzca valores positivos de Q y H medidos.', 'warn'); return; }
      addExperimental(q, hh); $('#ex-q', el).value = ''; $('#ex-h', el).value = ''; this.renderExp(); store.emit('params', store.result); toast('Medición registrada como dato experimental.', 'good');
    });
    this.renderExp(); this.show();
  },
  renderExp() {
    const d = experimentalData(), box = $('#ex-data', this.el);
    box.innerHTML = d.length ? `${d.map((p, i) => `${i + 1}. Q = ${fmt(p.x, 2)} L/s · H = ${fmt(p.y, 2)} m`).join('<br>')}<br><button class="btn danger" id="ex-clear" style="margin-top:8px"><i data-lucide="trash-2"></i>Borrar mediciones</button>` : 'Sin datos experimentales registrados.';
    const c = box.querySelector('#ex-clear'); if (c) c.addEventListener('click', () => { clearExperimental(); this.renderExp(); store.emit('params', store.result); });
    refreshIcons();
  },
  show() {
    const el = this.el, e = EXPERIMENTS.find(x => x.id === this.sel), p = store.params;
    el.querySelectorAll('.exp-item').forEach(b => b.classList.toggle('on', b.dataset.id === this.sel));
    $('#ex-title', el).textContent = e.title;
    $('#ex-desc', el).innerHTML = `<div><h4>OBJETIVO</h4><p style="font-size:12.8px;color:#d4e2ef">${e.objective}</p><h4>VARIABLE INDEPENDIENTE</h4><ul><li>${e.independent}</li></ul><h4>VARIABLES DEPENDIENTES</h4><ul>${e.dependent.map(d => `<li>${d}</li>`).join('')}</ul></div>
      <div><h4>CONDICIONES INICIALES (escenario actual del laboratorio)</h4><ul><li>${p.mode === 'flow' ? `Caudal especificado ${fmt(p.Q_Ls, 2)} L/s` : `N = ${fmt(p.N_rpm, 0)} rpm`} · ${fmt(p.rho, 1)} kg/m³ · ν = ${fmt(p.nu_e6, 3)}×10⁻⁶ m²/s</li><li>D = ${p.Ds_mm}/${p.D1_mm}/${p.D2_mm} mm · L = ${p.Ls}/${p.L1}/${p.L2} m · ε = ${p.eps_mm} mm</li><li>z_A = ${fmt(p.zA, 1)} m · z_B = ${fmt(p.zB, 1)} m · P_A = ${p.PA_kPa} kPa · P_B = ${p.PB_kPa} kPa</li><li>Bomba modelo: H₀ = ${p.H0} m, Q_máx = ${p.Qmax_Ls} L/s a ${p.N0} rpm · η_B = ${p.etaPump} %, η_M = ${p.etaMotor} %</li></ul>
      <h4>PROCEDIMIENTO</h4><ol>${e.procedure.map(s => `<li>${s}</li>`).join('')}</ol></div>`;
    if (this.last[e.id]) this.render(e, this.last[e.id], false); else { $('#ex-tbl', el).innerHTML = ''; $('#ex-int', el).textContent = 'Ejecute el experimento para obtener la interpretación a partir de los valores calculados.'; $('#ex-con', el).textContent = '—'; mount($('#ex-ch', el), { type: 'line', data: { datasets: [] }, options: {} }); $('#ex-prog', el).style.width = '0'; }
  },
  async run() {
    const e = EXPERIMENTS.find(x => x.id === this.sel), out = e.run({ ...store.params });
    this.last[e.id] = out; await this.render(e, out, true); toast(`Experimento «${e.title}» completado: ${out.rows.length} condiciones calculadas.`, 'good');
  },
  async render(e, out, animate) {
    const el = this.el, prog = $('#ex-prog', el), tb = $('#ex-tbl', el);
    tb.innerHTML = `<tr>${e.columns.map(c => `<th class="${c[2] === null ? '' : 'n'}">${c[0]}</th>`).join('')}</tr>`;
    for (let i = 0; i < out.rows.length; i++) {
      const r = out.rows[i];
      tb.insertAdjacentHTML('beforeend', `<tr>${e.columns.map(c => `<td class="${c[2] === null ? '' : 'n'}">${c[2] === null ? r[c[1]] : fmt(r[c[1]], c[2])}</td>`).join('')}</tr>`);
      prog.style.width = `${100 * (i + 1) / out.rows.length}%`;
      if (animate && !document.body.classList.contains('reduce-motion')) await new Promise(res => setTimeout(res, 70));
    }
    const ch = e.chart, rows = out.rows;
    const ds = [{ label: ch.y1[1], data: rows.map(r => ({ x: r.x, y: r[ch.y1[0]] })), borderColor: C.cyan, backgroundColor: C.cyan, pointRadius: 4, yAxisID: 'y', tension: 0.25 },
      { label: ch.y2[1], data: rows.map(r => ({ x: r.x, y: r[ch.y2[0]] })), borderColor: C.orange, backgroundColor: C.orange, pointRadius: 4, borderDash: [6, 4], yAxisID: 'y2', tension: 0.25 }];
    if (ch.extra) ds.push({ label: ch.extra[1], data: rows.map(r => ({ x: r.x, y: r[ch.extra[0]] })), borderColor: C.green, backgroundColor: C.green, pointRadius: 3, yAxisID: 'y', tension: 0.25 });
    mount($('#ex-ch', el), { type: 'line', data: { datasets: ds }, options: { parsing: false, interaction: { mode: 'nearest', intersect: false },
      scales: { x: axis(ch.x, { type: ch.logX ? 'logarithmic' : 'linear' }), y: axis(ch.y1[1]), y2: axis(ch.y2[1], { position: 'right', grid: { drawOnChartArea: false } }) } } });
    $('#ex-int', el).textContent = e.interpret(out); $('#ex-con', el).textContent = e.conclusion(out);
  },
};
