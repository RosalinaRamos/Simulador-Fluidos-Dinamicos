/** Panel de control interactivo vinculado al motor físico */
import { store } from '../core/store.js';
import { h, storeField, selectField, refreshIcons, toast, $$ } from '../core/ui.js';
import { FLUIDS, MATERIALS, FITTINGS } from '../physics/constants.js';

export function buildControlPanel(container) {
  const fields = [];
  const acc = (icon, title, open, nodes) => {
    const a = h(`<div class="acc ${open ? 'open' : ''}"><button type="button"><i data-lucide="${icon}"></i>${title}<i class="chev" data-lucide="chevron-down"></i></button><div class="acc-b"></div></div>`);
    a.querySelector('button').addEventListener('click', () => a.classList.toggle('open'));
    nodes.forEach(n => { a.querySelector('.acc-b').appendChild(n); fields.push(n); });
    return a;
  };
  const F = (...a) => storeField(...a);
  // Modo de cálculo
  const modeSeg = h(`<div class="field"><label>Modo de cálculo</label><div class="seg" role="group"><button data-m="operating">Punto de operación</button><button data-m="flow">Caudal especificado</button></div></div>`);
  modeSeg.querySelectorAll('button').forEach(b => b.addEventListener('click', () => store.setParam('mode', b.dataset.m)));
  modeSeg.sync = () => modeSeg.querySelectorAll('button').forEach(b => b.classList.toggle('on', (store.pending.mode ?? store.params.mode) === b.dataset.m));
  const fN = F('N_rpm', 'Velocidad de la bomba', 'rpm', 300, 3000, 10, 0);
  const fQ = F('Q_Ls', 'Caudal', 'L/s', 0.5, 40, 0.1, 2);

  const fluidSel = selectField({ label: 'Fluido', options: Object.fromEntries(Object.entries(FLUIDS).map(([k, v]) => [k, v.label])), get: () => store.params.fluid,
    set: (k) => { const f = FLUIDS[k]; if (k === 'custom') store.setParams({ fluid: k }); else store.setParams({ fluid: k, rho: f.rho, nu_e6: +(f.nu * 1e6).toFixed(4), pv_kPa: +(f.pv / 1000).toFixed(4) }); } });
  const matSel = selectField({ label: 'Material de la tubería', options: Object.fromEntries(Object.entries(MATERIALS).map(([k, v]) => [k, `${v.label} (ε = ${v.eps} mm)`])), get: () => store.params.material,
    set: (k) => store.setParams(k === 'custom' ? { material: k } : { material: k, eps_mm: MATERIALS[k].eps }) });
  const entSel = selectField({ label: 'Entrada a la aspiración', options: Object.fromEntries(Object.entries(FITTINGS.entrance).map(([k, v]) => [k, `${v.label} (K = ${v.K})`])), get: () => store.params.entrance, set: (k) => store.setParam('entrance', k) });
  const elbSel = selectField({ label: 'Tipo de codo', options: Object.fromEntries(Object.entries(FITTINGS.elbow).map(([k, v]) => [k, `${v.label} (K = ${v.K})`])), get: () => store.params.elbowType, set: (k) => store.setParam('elbowType', k) });
  const valSel = selectField({ label: 'Válvula de regulación', options: Object.fromEntries(Object.entries(FITTINGS.valve).map(([k, v]) => [k, `${v.label} (K = ${v.K})`])), get: () => store.params.valveType,
    set: (k) => store.setParams({ valveType: k, Kvalve: FITTINGS.valve[k].K }) });

  const panel = h(`<div class="panel ctrl-panel"><div class="panel-h"><i data-lucide="sliders-horizontal"></i><h3>Panel de control</h3><span class="sub tag input">datos introducidos</span></div></div>`);
  panel.appendChild(acc('gauge', 'Operación', true, [modeSeg, fN, fQ]));
  panel.appendChild(acc('ruler', 'Geometría y cotas', false, [F('Ds_mm', 'Diámetro de aspiración Dₛ', 'mm', 25, 300, 1, 0), F('Ls', 'Longitud de aspiración Lₛ', 'm', 1, 60, 0.5, 1),
    F('D1_mm', 'Diámetro del tramo 1 D₁', 'mm', 25, 300, 1, 0), F('L1', 'Longitud del tramo 1 L₁', 'm', 1, 300, 1, 1),
    F('D2_mm', 'Diámetro del tramo 2 D₂', 'mm', 25, 300, 1, 0), F('L2', 'Longitud del tramo 2 L₂', 'm', 1, 300, 1, 1),
    F('zA', 'Nivel del depósito A (z_A)', 'm', -5, 15, 0.1, 1), F('zB', 'Altura del depósito B (z_B)', 'm', -5, 40, 0.1, 1)]));
  panel.appendChild(acc('circle-gauge', 'Presiones en los depósitos', false, [F('PA_kPa', 'Presión manométrica en A', 'kPa', -50, 300, 1, 1), F('PB_kPa', 'Presión manométrica en B', 'kPa', -50, 300, 1, 1)]));
  panel.appendChild(acc('droplets', 'Fluido', false, [fluidSel, F('rho', 'Densidad ρ', 'kg/m³', 600, 1600, 0.1, 1), F('nu_e6', 'Viscosidad cinemática ν ×10⁻⁶', 'm²/s', 0.2, 1500, 0.001, 3), F('pv_kPa', 'Presión de vapor Pᵥ', 'kPa', 0, 50, 0.01, 3)]));
  panel.appendChild(acc('cylinder', 'Tubería y rugosidad', false, [matSel, F('eps_mm', 'Rugosidad absoluta ε', 'mm', 0, 3, 0.0005, 4)]));
  panel.appendChild(acc('fan', 'Bomba y motor', false, [F('N0', 'Velocidad de referencia N₀', 'rpm', 900, 3600, 10, 0), F('H0', 'Carga a caudal nulo H₀ (a N₀)', 'm', 5, 120, 0.5, 1),
    F('Qmax_Ls', 'Caudal a carga nula Q_máx (a N₀)', 'L/s', 2, 120, 0.5, 1), F('etaPump', 'Rendimiento de la bomba η_B', '%', 20, 92, 0.5, 1), F('etaMotor', 'Rendimiento del motor η_M', '%', 50, 98, 0.5, 1)]));
  panel.appendChild(acc('git-merge', 'Pérdidas localizadas', false, [entSel, elbSel, F('nElbows', 'Codos en el tramo 2', 'u', 0, 12, 1, 0), valSel, F('Kvalve', 'K de la válvula', '—', 0, 60, 0.05, 2), F('Kextra', 'ΣK adicional (tramo 2)', '—', 0, 30, 0.1, 1)]));
  const apply = h(`<div class="apply-row"><label class="switch"><input type="checkbox" checked><span class="tr"></span>Aplicar al instante</label><span class="pending-dot" hidden title="Cambios pendientes"></span><button class="btn primary" style="margin-left:auto" data-act="apply" disabled><i data-lucide="check-check"></i>APLICAR CAMBIOS</button></div>`);
  panel.appendChild(apply);
  const auto = apply.querySelector('input'), btn = apply.querySelector('button'), dot = apply.querySelector('.pending-dot');
  auto.addEventListener('change', () => { store.autoApply = auto.checked; if (auto.checked) store.apply(); toast(auto.checked ? 'Los cambios se aplican al instante.' : 'Modo diferido: ajuste los parámetros y pulse «Aplicar cambios».'); });
  btn.addEventListener('click', () => applyChanges());
  container.appendChild(panel);
  refreshIcons();

  const sync = () => {
    fields.forEach(f => f.sync?.());
    const m = store.pending.mode ?? store.params.mode;
    fN.setDisabled(m === 'flow'); fQ.setDisabled(m !== 'flow');
    if (m === 'flow') fN.querySelector('.num').value = Math.round(store.result.N);
    else fQ.querySelector('.num').value = (store.result.Q * 1000).toFixed(2);
    const pend = Object.keys(store.pending).length > 0;
    dot.hidden = !pend; btn.disabled = !pend && store.autoApply;
  };
  store.on('params', sync); store.on('pending', sync); sync();
  return { panel, sync };
}

export function applyChanges() {
  if (store.apply()) toast('Cambios aplicados y resultados recalculados.', 'good');
  else { store.commit(); toast('No había cambios pendientes; resultados recalculados con los parámetros actuales.'); }
}
