/**
 * Generación del informe técnico en PDF (jsPDF + autoTable).
 * Las fuentes estándar de PDF solo cubren Latin-1, por lo que los símbolos griegos y los subíndices
 * se transcriben (rho, eta, ...) mediante pdfSafe().
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { renderToImage } from '../charts/theme.js';
import { profileConfig } from '../charts/pressureChart.js';
import { balanceConfig, lossesConfig } from '../charts/energyChart.js';
import { pumpCurvesConfig, scenariosConfig } from '../charts/performanceChart.js';
import { curves } from '../physics/energyBalance.js';
import { efficiencySet, powerFlows } from '../physics/efficiency.js';
import { experimentalData, scenarios } from '../experiments/experimentManager.js';
import { TEAM } from '../core/team.js';

const MAP = { 'ρ': 'rho', 'η': 'eta', 'ε': 'eps', 'ν': 'nu', 'μ': 'mu', 'Σ': 'Suma ', 'Δ': 'Delta ', 'ω': 'omega', 'π': 'pi', 'α': 'alfa', '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', 'ₛ': 's', '−': '-', '⁻': '-', '⁰': '0', '¹': '1', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '≈': '~', '→': '->', '≤': '<=', '≥': '>=', '√': 'raiz', '·': '·', '\u202F': ' ', '–': '-', '—': '-', '’': "'", '“': '"', '”': '"', 'ṁ': 'm' };
export const pdfSafe = (s) => String(s).replace(/²/g, '^2').replace(/³/g, '^3').replace(/•/g, '-').replace(/[^\u0000-\u00ff]/g, c => MAP[c] ?? '');
const f = (x, d = 2) => { if (!Number.isFinite(x)) return '-'; const s = Math.abs(x).toFixed(d).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' '); return (x < 0 && +Math.abs(x).toFixed(d) ? '-' : '') + s.join(','); };
const e = (x) => { if (!x) return '0'; const ex = Math.floor(Math.log10(Math.abs(x))); return `${f(x / 10 ** ex, 2)} x 10^${ex}`; };

export async function generateReport(store) {
  const r = store.result, p = store.params, sp = r.sp, eff = efficiencySet(r), pf = powerFlows(r);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16; let y = 0;
  const NAVY = [7, 20, 38], BLUE = [8, 121, 201], CYAN = [39, 217, 242];
  const T = (txt, x, yy, o = {}) => doc.text(pdfSafe(txt), x, yy, o);
  const ensure = (hh) => { if (y + hh > 280) { doc.addPage(); y = 20; } };
  const H1 = (txt) => { ensure(16); y += 4; doc.setFillColor(...BLUE); doc.rect(M, y - 4.5, 2.2, 6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.setTextColor(...NAVY); T(txt, M + 5, y); y += 7; };
  const P = (txt, size = 9.6) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(40, 52, 66); const lines = doc.splitTextToSize(pdfSafe(txt), W - 2 * M); ensure(lines.length * 4.6); doc.text(lines, M, y); y += lines.length * 4.6 + 1.5; };
  const table = (head, body, opts = {}) => { autoTable(doc, { startY: y, head: [head.map(pdfSafe)], body: body.map(rw => rw.map(pdfSafe)), margin: { left: M, right: M }, styles: { fontSize: 8.6, cellPadding: 1.6, textColor: [30, 40, 52] }, headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [241, 246, 251] }, ...opts }); y = doc.lastAutoTable.finalY + 5; };
  const img = (url, hgt = 78, cap = '') => { ensure(hgt + 10); doc.addImage(url, 'PNG', M, y, W - 2 * M, hgt); y += hgt + 2; if (cap) { doc.setFont('helvetica', 'italic'); doc.setFontSize(8.2); doc.setTextColor(90, 105, 120); T(cap, M, y + 2.5); y += 7; } };

  // ── Portada ──
  doc.setFillColor(...NAVY); doc.rect(0, 0, W, 64, 'F');
  doc.setFillColor(...CYAN); doc.rect(0, 64, W, 1.2, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(26); T('HYDROENERGY PRO', M, 24);
  doc.setFontSize(9.5); doc.setTextColor(...CYAN); T('ADVANCED FLUID DYNAMICS & ENERGY SIMULATION', M, 31);
  doc.setFont('helvetica', 'normal'); doc.setTextColor(220, 232, 244); doc.setFontSize(9.5);
  T('Informe técnico de simulación · Balance de energía en sistemas fluidodinámicos', M, 41);
  T('Universidad César Vallejo · Facultad de Ingeniería · Ingeniería Mecánica Eléctrica', M, 47);
  T('Curso: Principios de Máquinas Electromecánicas · Grupo 01', M, 53);
  const now = new Date();
  T(`Fecha y hora del experimento: ${now.toLocaleDateString('es-PE')} ${now.toLocaleTimeString('es-PE')}`, M, 59);
  y = 74;
  doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); T('Integrantes (Grupo 01)', M, y); y += 5;
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); TEAM.forEach((m, i) => { T(`${i + 1}. ${m.first} ${m.last}`, M + 2, y); y += 4.8; });
  y += 2;
  doc.setDrawColor(...BLUE); doc.setFillColor(232, 244, 252); doc.roundedRect(M, y, W - 2 * M, 17, 2, 2, 'FD');
  doc.setFontSize(8.8); doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); T('Naturaleza de los resultados', M + 3, y + 5);
  doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(pdfSafe('Todos los valores de este informe son RESULTADOS SIMULADOS. Se obtuvieron con modelos analíticos de flujo unidimensional, estacionario e incompresible (no CFD). No constituyen mediciones experimentales. Las mediciones reales registradas por el usuario se presentan por separado en la sección 10.'), W - 2 * M - 6), M + 3, y + 9.5);
  y += 23;

  H1('1. Parámetros de entrada (datos introducidos)');
  const rin = [['Modo de cálculo', p.mode === 'flow' ? 'Caudal especificado' : 'Punto de operación (curva de bomba modelo)', ''], [p.mode === 'flow' ? 'Caudal especificado' : 'Velocidad de la bomba N', p.mode === 'flow' ? f(p.Q_Ls) : f(p.N_rpm, 0), p.mode === 'flow' ? 'L/s' : 'rpm'],
    ['Densidad rho', f(p.rho, 1), 'kg/m3'], ['Viscosidad cinemática nu', `${f(p.nu_e6, 3)} x 10^-6`, 'm2/s'], ['Presión de vapor', f(p.pv_kPa, 3), 'kPa'], ['Rugosidad absoluta eps', f(p.eps_mm, 4), 'mm'],
    ['Cotas z_A ; z_B', `${f(p.zA)} ; ${f(p.zB)}`, 'm'], ['Presiones manométricas P_A ; P_B', `${f(p.PA_kPa, 1)} ; ${f(p.PB_kPa, 1)}`, 'kPa'],
    ['Aspiración D x L', `${p.Ds_mm} mm x ${f(p.Ls, 1)} m`, ''], ['Impulsión tramo 1 D x L', `${p.D1_mm} mm x ${f(p.L1, 1)} m`, ''], ['Impulsión tramo 2 D x L', `${p.D2_mm} mm x ${f(p.L2, 1)} m`, ''],
    ['K entrada ; K codo ; codos tramo 2', `${f(sp.Kent, 2)} ; ${f(sp.Kel, 2)} ; ${sp.nEl}`, '-'], ['K válvula ; K retención ; suma K extra ; K salida', `${f(sp.Kv, 2)} ; ${f(sp.Kchk, 1)} ; ${f(sp.Kextra, 1)} ; ${f(sp.Kexit, 1)}`, '-'],
    ['Bomba modelo H0 ; Qmax ; N0', `${f(p.H0, 1)} m ; ${f(p.Qmax_Ls, 1)} L/s ; ${p.N0} rpm`, ''], ['Rendimientos eta_B ; eta_M', `${f(p.etaPump, 1)} ; ${f(p.etaMotor, 1)}`, '%']];
  table(['Parámetro', 'Valor', 'Unidad'], rin);

  H1('2. Ecuaciones utilizadas');
  ['Continuidad: Q = A·v ; A = pi·D²/4 ; A1·v1 = A2·v2.',
    'Ecuación general de la energía (por unidad de peso): P1/(rho·g) + v1²/(2g) + z1 + h_B = P2/(rho·g) + v2²/(2g) + z2 + h_T + h_L.',
    'Darcy-Weisbach: h_f = f·(L/D)·v²/(2g) ; pérdidas localizadas: h_m = K·v²/(2g) ; Re = v·D/nu.',
    'Factor de fricción: f = 64/Re (Re <= 2300); Colebrook-White 1/raiz(f) = -2·log10(eps/(3,7D) + 2,51/(Re·raiz(f))) (Re >= 4000); interpolación lineal en la transición.',
    'Bomba (modelo parabólico, leyes de afinidad): H_B = H0·(N/N0)² - (H0/Qmax²)·Q². Punto de operación: H_B(Q) = H_est + h_L(Q).',
    'Potencias: P_h = rho·g·Q·H_B ; P_eje = P_h/eta_B ; P_el = P_eje/eta_M ; P_útil = rho·g·Q·H_est. Rendimiento: eta = P_útil/P_entrada x 100.',
    'NPSH disponible = P_abs,entrada/(rho·g) + v²/(2g) - P_v/(rho·g).'].forEach(s => P('• ' + s));

  H1('3. Procedimiento de cálculo (con los valores del escenario)');
  const S = r.segs;
  const steps = [
    `Áreas: A_s = ${e(Math.PI * sp.Ds ** 2 / 4)} m2 ; A_1 = ${e(Math.PI * sp.D1 ** 2 / 4)} m2 ; A_2 = ${e(Math.PI * sp.D2 ** 2 / 4)} m2.`,
    `${p.mode === 'flow' ? 'Caudal especificado' : 'Caudal del punto de operación'}: Q = ${f(r.Q * 1000, 3)} L/s. Velocidades v = Q/A: v_s = ${f(S.s.v, 3)} m/s ; v_1 = ${f(S.a.v, 3)} m/s ; v_2 = ${f(S.b.v, 3)} m/s.`,
    `Reynolds: Re_s = ${f(S.s.Re, 0)} (${S.s.regime}) ; Re_1 = ${f(S.a.Re, 0)} (${S.a.regime}) ; Re_2 = ${f(S.b.Re, 0)} (${S.b.regime}).`,
    `Factor de fricción (Colebrook): f_s = ${f(S.s.f, 5)} ; f_1 = ${f(S.a.f, 5)} ; f_2 = ${f(S.b.f, 5)}.`,
    `Pérdidas primarias: h_f = ${f(S.s.hf, 4)} + ${f(S.a.hf, 4)} + ${f(S.b.hf, 4)} = ${f(r.hMajor, 4)} m. Pérdidas secundarias: suma K·v²/2g = ${f(r.hMinor, 4)} m. Total h_L = ${f(r.hL, 4)} m.`,
    `Carga estática: H_est = (P_B - P_A)/(rho·g) + (z_B - z_A) = ${f(r.Hs, 4)} m. Carga del sistema H_sys = H_est + h_L = ${f(r.Hs + r.hL, 4)} m.`,
    p.mode === 'flow' ? `Velocidad requerida de la bomba para ese caudal (curva modelo): N = ${f(r.N, 1)} rpm.` : `Intersección con la curva de la bomba a N = ${f(r.N, 0)} rpm (bisección): h_B = ${f(r.H, 4)} m.`,
    `Potencias: P_h = ${f(sp.rho, 1)}·9,80665·${f(r.Q, 5)}·${f(r.H, 3)} = ${f(r.Ph, 1)} W ; P_eje = ${f(r.Pshaft, 1)} W ; P_el = ${f(r.Pelec, 1)} W.`,
    `Rendimiento de la instalación: eta = P_útil/P_el = ${f(r.Puseful, 1)}/${f(r.Pelec, 1)} = ${f(eff.install, 2)} %.`];
  steps.forEach((s, i) => P(`${i + 1}) ${s}`));

  H1('4. Resultados (simulados)');
  table(['Magnitud', 'Valor', 'Unidad'], [['Caudal Q', f(r.Q * 1000, 3), 'L/s'], ['Velocidad de la bomba N', f(r.N, 0), 'rpm'], ['Carga de la bomba h_B', f(r.H, 3), 'm'], ['Pérdidas h_L (primarias + secundarias)', `${f(r.hL, 3)} (${f(r.hMajor, 3)} + ${f(r.hMinor, 3)})`, 'm'],
    ['Presión entrada / salida de la bomba', `${f(r.Pin / 1000, 2)} / ${f(r.Pout / 1000, 2)}`, 'kPa'], ['NPSH disponible', f(r.NPSHa, 2), 'm'], ['Energía específica g·h_B', f(r.wMass, 2), 'J/kg'], ['Par en el eje', f(r.torque, 2), 'N·m']]);
  table(['Estación', 'x [m]', 'z [m]', 'v [m/s]', 'P [kPa]', 'E [m]'], r.profile.pts.filter(q => q.tag).map(q => [q.tag, f(q.x, 2), f(q.z, 2), f(q.v, 3), f(q.P / 1000, 2), f(q.E, 3)]), { styles: { fontSize: 7.8, cellPadding: 1.2 } });
  table(['Componente', 'K / f', 'v [m/s]', 'h [m]', '% de h_L'], r.losses.items.map(i => [i.label, i.type === 'major' ? `f = ${f(i.f, 5)}` : `K = ${f(i.K, 3)}`, f(i.v, 3), f(i.h, 4), f(100 * i.h / r.hL, 1)]), { styles: { fontSize: 7.8, cellPadding: 1.2 } });

  H1('5. Gráficas (resultados simulados)');
  img(renderToImage(profileConfig(r)), 70, 'Figura 1. Presión manométrica frente a la distancia a lo largo de la tubería.');
  img(renderToImage(profileConfig(r, { show: 'energy' })), 70, 'Figura 2. Línea de energía, línea piezométrica y cota del eje.');
  img(renderToImage(balanceConfig(r)), 66, 'Figura 3. Balance de energía entre las superficies libres A y B.');
  const cv = curves(p); img(renderToImage(pumpCurvesConfig(cv, experimentalData())), 74, 'Figura 4. Curvas de la bomba (modelo), del sistema y punto de operación.');
  img(renderToImage(lossesConfig(r), 1100, 560), 76, 'Figura 5. Pérdidas de carga por componente.');

  H1('6. Balance energético');
  P(`E_A + h_B = E_B + h_L  ->  ${f(r.EA, 4)} + ${f(r.H, 4)} = ${f(r.EB, 4)} + ${f(r.hL, 4)}  ->  ${f(r.EA + r.H, 4)} m = ${f(r.EB + r.hL, 4)} m.`);
  P(`Residuo numérico del balance (marcha estación por estación): ${e(Math.abs(r.balanceResidual))} m. La carga calculada a partir de los manómetros PI-01 y PI-02 coincide con h_B (diferencia ${e(Math.abs(r.Hgauges - r.H))} m).`);
  table(['Forma de expresar la energía', 'h_B (bomba)', 'h_L (pérdidas)', 'H_est (útil)'], [['Por unidad de peso [m]', f(r.H, 3), f(r.hL, 3), f(r.Hs, 3)], ['Por unidad de masa [J/kg]', f(r.H * sp.g, 2), f(r.hL * sp.g, 2), f(r.Hs * sp.g, 2)], ['Potencia [W]', f(r.Ph, 1), f(pf.lossMajor + pf.lossMinor, 1), f(pf.useful, 1)]]);

  H1('7. Rendimiento');
  table(['Indicador', 'Valor'], [['Rendimiento del motor eta_M', `${f(eff.motor, 1)} %`], ['Rendimiento de la bomba eta_B', `${f(eff.pump, 1)} %`], ['Rendimiento del conjunto motor-bomba', `${f(eff.group, 2)} %`], ['Rendimiento hidráulico del sistema (P_útil/P_h)', `${f(eff.hydraulicSystem, 2)} %`], ['Rendimiento de la instalación (P_útil/P_el)', `${f(eff.install, 2)} %`]]);
  table(['Flujo de potencia', 'kW', '% de P_el'], [['Potencia eléctrica', f(pf.Pelec / 1000, 3), '100,0'], ['Pérdidas del motor', f(pf.lossMotor / 1000, 3), f(100 * pf.lossMotor / pf.Pelec, 1)], ['Pérdidas de la bomba', f(pf.lossPump / 1000, 3), f(100 * pf.lossPump / pf.Pelec, 1)], ['Fricción en tuberías', f(pf.lossMajor / 1000, 3), f(100 * pf.lossMajor / pf.Pelec, 1)], ['Accesorios', f(pf.lossMinor / 1000, 3), f(100 * pf.lossMinor / pf.Pelec, 1)], ['Potencia útil (elevación)', f(pf.useful / 1000, 3), f(100 * pf.useful / pf.Pelec, 1)]]);

  H1('8. Análisis técnico');
  const big = r.losses.items.reduce((a, b) => b.h > a.h ? b : a);
  const vmax = Math.max(S.s.v, S.a.v, S.b.v);
  P(`El flujo es ${S.b.regime} en el tramo más solicitado (Re = ${f(S.b.Re, 0)}), por lo que el factor de fricción depende tanto de Re como de la rugosidad relativa (eps/D = ${e(S.b.rr)}). Las pérdidas representan el ${f(100 * r.hL / r.H, 1)} % de la carga aportada por la bomba. La mayor contribución individual corresponde a «${big.label}» (${f(big.h, 3)} m).`);
  P(`La velocidad máxima es de ${f(vmax, 2)} m/s ${vmax > 3 ? '(superior a la recomendada de unos 3 m/s, lo que sugiere aumentar el diámetro)' : '(dentro del intervalo usual de 1 a 3 m/s para impulsión)'}. El NPSH disponible es de ${f(r.NPSHa, 2)} m ${r.NPSHa < 2 ? '(bajo: riesgo de cavitación)' : '(la presión en la entrada se mantiene muy por encima de la presión de vapor)'}.`);
  if (r.warnings.length) P('Advertencias del motor físico: ' + r.warnings.join(' '));
  P('Hipótesis y limitaciones: flujo unidimensional, estacionario e incompresible; factor de corrección de energía cinética alfa = 1; rendimientos de bomba y motor constantes; curva de bomba parabólica documentada (no corresponde a un equipo comercial ensayado); trazado hidráulico simplificado. La aplicación no resuelve las ecuaciones de Navier-Stokes (no es CFD).');

  H1('9. Conclusiones');
  [`El balance de energía entre las superficies libres se cumple con un residuo de ${e(Math.abs(r.balanceResidual))} m, lo que verifica la consistencia del cálculo.`,
    `La bomba aporta ${f(r.H, 2)} m de carga (${f(r.Ph / 1000, 3)} kW hidráulicos) para elevar ${f(r.Q * 1000, 2)} L/s. De esa carga, ${f(r.Hs, 2)} m vencen el desnivel y las presiones, y ${f(r.hL, 2)} m se disipan en pérdidas.`,
    `De la energía eléctrica absorbida (${f(r.Pelec / 1000, 3)} kW), solo el ${f(eff.install, 1)} % se convierte en energía útil del fluido. El resto se pierde en el motor, la bomba y las tuberías.`,
    'Reducir las pérdidas (mayores diámetros, menos accesorios, materiales lisos) y regular el caudal mediante la velocidad en lugar de estrangular válvulas son las acciones con mayor efecto sobre el rendimiento.'].forEach((s, i) => P(`${i + 1}. ${s}`));

  H1('10. Mediciones experimentales (introducidas por el usuario)');
  const ex = experimentalData();
  if (ex.length) { P('Los siguientes pares fueron registrados manualmente por el usuario a partir de mediciones reales. Se comparan con la curva del modelo, pero no forman parte de los resultados simulados.'); table(['N.º', 'Q medido [L/s]', 'H medida [m]', 'Fecha de registro'], ex.map((q, i) => [String(i + 1), f(q.x, 2), f(q.y, 2), new Date(q.date).toLocaleString('es-PE')])); }
  else P('No se registraron mediciones experimentales. Este informe contiene únicamente resultados simulados.');
  const sc = scenarios();
  if (sc.length) { H1('11. Escenarios comparados (simulados)'); table(['Escenario', 'Q [L/s]', 'H [m]', 'h_L [m]', 'P_el [kW]', 'eta inst. [%]'], sc.map(s => [s.name, f(s.Q, 2), f(s.H, 2), f(s.hL, 2), f(s.Pel, 3), f(s.eta, 1)])); img(renderToImage(scenariosConfig(sc)), 66, 'Figura 6. Comparación de escenarios simulados.'); }

  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.8); doc.setTextColor(120, 135, 150); T('HYDROENERGY PRO · Grupo 01 · UCV · Resultados simulados', M, 290); T(`Página ${i} de ${n}`, W - M, 290, { align: 'right' }); }
  doc.save(`HydroEnergyPro_Informe_Grupo01_${now.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.pdf`);
}
