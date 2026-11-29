/**
 * Siete experimentos virtuales. Cada uno ejecuta barridos reales del motor físico;
 * la interpretación se genera a partir de los valores calculados (no hay valores fijos).
 */
import { solveSystem, toSI, lossItems, staticHead, pumpHead, requiredSpeed, MATERIALS, G } from '../physics/index.js';
import { fmt } from '../core/format.js';

const range = (a, b, s) => { const o = []; for (let v = a; v <= b + 1e-9; v += s) o.push(+v.toFixed(6)); return o; };
const pctChange = (a, b) => 100 * (b - a) / a;

export const EXPERIMENTS = [
  {
    id: 'e1', title: 'Reducción del diámetro', short: 'D₂ de 100 a 50 mm con caudal fijo',
    objective: 'Determinar cómo la reducción del diámetro del tramo 2 modifica la velocidad, el número de Reynolds, las pérdidas por fricción y la energía que debe aportar la bomba para un mismo caudal.',
    independent: 'Diámetro del tramo 2, D₂ [mm]', dependent: ['Velocidad v₂', 'Reynolds Re₂', 'Factor f₂', 'Pérdida h_f₂', 'Carga requerida h_B', 'Potencia eléctrica'],
    procedure: ['Fijar el modo «caudal especificado» con el caudal del escenario actual.', 'Variar D₂ desde 100 mm hasta 50 mm en pasos de 5 mm.', 'Para cada D₂, resolver continuidad, Reynolds, Colebrook y el balance de energía A → B.', 'Registrar v₂, f₂, h_f₂, h_B y la potencia eléctrica.'],
    run(base) {
      const Q = Math.max(0.5, solveSystem(base).Q * 1000 || base.Q_Ls);
      return { Q, rows: range(50, 100, 5).reverse().map(D => { const r = solveSystem({ ...base, mode: 'flow', Q_Ls: Q, D2_mm: D }); return { x: D, v2: r.segs.b.v, Re: r.segs.b.Re, f: r.segs.b.f, hf: r.segs.b.hf, H: r.H, Pel: r.Pelec / 1000, N: r.N }; }) };
    },
    columns: [['D₂ [mm]', 'x', 0], ['v₂ [m/s]', 'v2', 3], ['Re₂', 'Re', 0], ['f₂', 'f', 5], ['h_f₂ [m]', 'hf', 3], ['h_B [m]', 'H', 3], ['N req. [rpm]', 'N', 0], ['P_el [kW]', 'Pel', 3]],
    chart: { x: 'Diámetro D₂ [mm]', y1: ['v2', 'Velocidad v₂ [m/s]'], y2: ['hf', 'Pérdida h_f₂ [m]'] },
    interpret(o) { const a = o.rows[0], b = o.rows.at(-1); return `Para Q = ${fmt(o.Q, 2)} L/s, reducir D₂ de ${a.x} a ${b.x} mm multiplica la velocidad por ${fmt(b.v2 / a.v2, 2)}, igual a (${a.x}/${b.x})², como exige A₁v₁ = A₂v₂. La pérdida por fricción del tramo pasa de ${fmt(a.hf, 3)} m a ${fmt(b.hf, 2)} m (×${fmt(b.hf / a.hf, 1)}), porque h_f ∝ f·v²/D ∝ D⁻⁵ aproximadamente. La carga requerida sube de ${fmt(a.H, 2)} a ${fmt(b.H, 2)} m y la potencia eléctrica de ${fmt(a.Pel, 2)} a ${fmt(b.Pel, 2)} kW.`; },
    conclusion(o) { const b = o.rows.at(-1); return `El diámetro es la variable de diseño con mayor efecto sobre las pérdidas. Las secciones pequeñas aumentan de forma muy rápida la energía necesaria${b.v2 > 3 ? ' y superan la velocidad recomendada de 3 m/s' : ''}.`; },
  },
  {
    id: 'e2', title: 'Incremento del caudal', short: 'Curva del sistema: Q de 2 a 22 L/s',
    objective: 'Construir la curva del sistema H_sys(Q) y cuantificar cómo crecen las pérdidas y la potencia al aumentar el caudal.',
    independent: 'Caudal Q [L/s]', dependent: ['Carga requerida h_B', 'Pérdidas h_L', 'Potencia hidráulica', 'Potencia eléctrica', 'Velocidad requerida N', 'Rendimiento de la instalación'],
    procedure: ['Seleccionar el modo «caudal especificado».', 'Variar Q de 2 a 22 L/s en pasos de 2 L/s.', 'Calcular h_L, la carga requerida h_B = H_est + h_L y las potencias.', 'Comparar la parte estática con la dinámica de la carga.'],
    run(base) { return { rows: range(2, 22, 2).map(Q => { const r = solveSystem({ ...base, mode: 'flow', Q_Ls: Q }); return { x: Q, H: r.H, hL: r.hL, Ph: r.Ph / 1000, Pel: r.Pelec / 1000, N: r.N, eta: r.etaInstall * 100, Hs: r.Hs }; }) }; },
    columns: [['Q [L/s]', 'x', 1], ['h_B req. [m]', 'H', 3], ['h_L [m]', 'hL', 3], ['P_h [kW]', 'Ph', 3], ['P_el [kW]', 'Pel', 3], ['N req. [rpm]', 'N', 0], ['η inst. [%]', 'eta', 1]],
    chart: { x: 'Caudal Q [L/s]', y1: ['H', 'Carga requerida h_B [m]'], y2: ['Pel', 'Potencia eléctrica [kW]'] },
    interpret(o) { const a = o.rows[0], b = o.rows.at(-1); return `La carga estática permanece en ${fmt(a.Hs, 2)} m, mientras que las pérdidas crecen de ${fmt(a.hL, 3)} m a ${fmt(b.hL, 2)} m al pasar de ${a.x} a ${b.x} L/s. El cociente ${fmt(b.hL / a.hL, 1)} es cercano a (${b.x}/${a.x})² = ${fmt((b.x / a.x) ** 2, 1)}, lo que confirma que h_L ≈ kQ² (f varía levemente con Re). El rendimiento de la instalación cae de ${fmt(a.eta, 1)} % a ${fmt(b.eta, 1)} %.`; },
    conclusion() { return 'La curva del sistema es una parábola desplazada por la carga estática. Operar con caudales altos encarece cada litro bombeado, porque una fracción creciente de la energía se disipa en fricción.'; },
  },
  {
    id: 'e3', title: 'Variación de presión', short: 'Depósito B presurizado: 0 a 150 kPa',
    objective: 'Evaluar el efecto de la presión manométrica del depósito de descarga sobre el punto de operación de la bomba.',
    independent: 'Presión manométrica en B, P_B [kPa]', dependent: ['Caudal Q', 'Carga h_B', 'Presión de salida de la bomba', 'Potencia eléctrica'],
    procedure: ['Mantener la velocidad de la bomba (modo «punto de operación»).', 'Aumentar P_B de 0 a 150 kPa en pasos de 15 kPa.', 'Resolver la intersección de la curva de la bomba con la del sistema.', 'Registrar Q, h_B, la presión PI-02 y la potencia.'],
    run(base) { return { rows: range(0, 150, 15).map(P => { const r = solveSystem({ ...base, mode: 'operating', PB_kPa: P }); return { x: P, Q: r.Q * 1000, H: r.H, Pout: r.Pout / 1000, Pel: r.Pelec / 1000, Hs: r.Hs }; }) }; },
    columns: [['P_B [kPa]', 'x', 0], ['Q [L/s]', 'Q', 3], ['h_B [m]', 'H', 3], ['H_est [m]', 'Hs', 2], ['PI-02 [kPa]', 'Pout', 1], ['P_el [kW]', 'Pel', 3]],
    chart: { x: 'Presión en el depósito B [kPa]', y1: ['Q', 'Caudal Q [L/s]'], y2: ['H', 'Carga h_B [m]'] },
    interpret(o) { const a = o.rows[0], nf = o.rows.find(r => r.Q <= 0), b = o.rows.filter(r => r.Q > 0).at(-1) || a; return `Cada 15 kPa añaden ${fmt(15000 / (998.2 * G), 2)} m de carga estática (P/ρg). Hasta P_B = ${b.x} kPa el caudal baja de ${fmt(a.Q, 2)} a ${fmt(b.Q, 2)} L/s y la carga de la bomba sube de ${fmt(a.H, 2)} a ${fmt(b.H, 2)} m: el punto de operación se desplaza hacia la izquierda de la curva de la bomba.${nf ? ` Con P_B = ${nf.x} kPa la bomba ya no supera la carga estática y el caudal se anula.` : ''}`; },
    conclusion() { return 'Una presión de descarga mayor se comporta como una elevación adicional. La bomba responde con más carga y menos caudal, siguiendo su curva característica.'; },
  },
  {
    id: 'e4', title: 'Modificación de altura', short: 'Cota del depósito B: 5 a 27,5 m',
    objective: 'Determinar la relación entre la carga estática (desnivel geodésico) y el caudal entregado, e identificar el límite de elevación de la bomba.',
    independent: 'Cota del depósito B, z_B [m]', dependent: ['Caudal Q', 'Carga h_B', 'Pérdidas h_L', 'Rendimiento de la instalación'],
    procedure: ['Mantener la velocidad de la bomba.', 'Variar z_B de 5 a 27,5 m en pasos de 2,5 m.', 'Resolver el punto de operación para cada cota.', 'Identificar la cota a partir de la cual no existe flujo.'],
    run(base) { return { rows: range(5, 27.5, 2.5).map(z => { const r = solveSystem({ ...base, mode: 'operating', zB: z }); return { x: z, Q: r.Q * 1000, H: r.H, hL: r.hL, eta: r.etaInstall * 100, Hs: r.Hs }; }) }; },
    columns: [['z_B [m]', 'x', 1], ['H_est [m]', 'Hs', 2], ['Q [L/s]', 'Q', 3], ['h_B [m]', 'H', 3], ['h_L [m]', 'hL', 3], ['η inst. [%]', 'eta', 1]],
    chart: { x: 'Cota del depósito B [m]', y1: ['Q', 'Caudal Q [L/s]'], y2: ['eta', 'η instalación [%]'] },
    interpret(o) { const a = o.rows[0], nf = o.rows.find(r => r.Q <= 0), last = o.rows.filter(r => r.Q > 0).at(-1); return `Al elevar el depósito de ${fmt(a.x, 1)} a ${fmt(last.x, 1)} m, el caudal disminuye de ${fmt(a.Q, 2)} a ${fmt(last.Q, 2)} L/s. Las pérdidas caen de ${fmt(a.hL, 2)} a ${fmt(last.hL, 2)} m porque el caudal es menor. Así, una fracción mayor de la energía se emplea en elevar el fluido (η instalación de ${fmt(a.eta, 1)} % a ${fmt(last.eta, 1)} %).${nf ? ` Para z_B = ${fmt(nf.x, 1)} m la carga estática supera la carga de cierre de la bomba y no hay caudal.` : ''}`; },
    conclusion() { return 'La carga estática fija el inicio de la curva del sistema. La bomba solo entrega caudal si su carga a caudal nulo supera el desnivel más la diferencia de presiones.'; },
  },
  {
    id: 'e5', title: 'Pérdidas por fricción', short: 'Material de la tubería (rugosidad ε)',
    objective: 'Comparar el efecto de la rugosidad absoluta del material sobre el factor de fricción y la energía necesaria para un caudal fijo.',
    independent: 'Rugosidad absoluta ε [mm] (material)', dependent: ['Factor f (tramo 2)', 'Pérdidas primarias', 'Carga requerida h_B', 'Potencia eléctrica'],
    procedure: ['Fijar el caudal del escenario actual (modo «caudal especificado»).', 'Asignar sucesivamente PVC, acero comercial, hierro galvanizado, hierro fundido y concreto.', 'Calcular f con Colebrook en cada tramo y la suma de pérdidas primarias.', 'Comparar con el material más liso.'],
    run(base) {
      const Q = Math.max(0.5, solveSystem(base).Q * 1000 || base.Q_Ls);
      return { Q, rows: ['pvc', 'steel', 'galvanized', 'castiron', 'concrete'].map(k => { const r = solveSystem({ ...base, mode: 'flow', Q_Ls: Q, eps_mm: MATERIALS[k].eps }); return { x: MATERIALS[k].eps, name: MATERIALS[k].label, f: r.segs.b.f, hMaj: r.hMajor, H: r.H, Pel: r.Pelec / 1000 }; }) };
    },
    columns: [['Material', 'name', null], ['ε [mm]', 'x', 4], ['f₂', 'f', 5], ['Σh_f [m]', 'hMaj', 3], ['h_B [m]', 'H', 3], ['P_el [kW]', 'Pel', 3]],
    chart: { x: 'Rugosidad absoluta ε [mm]', y1: ['hMaj', 'Pérdidas primarias Σh_f [m]'], y2: ['f', 'Factor f₂'], logX: true },
    interpret(o) { const a = o.rows[0], b = o.rows.at(-1); return `Con Q = ${fmt(o.Q, 2)} L/s, pasar de «${a.name}» (ε = ${fmt(a.x, 4)} mm) a «${b.name}» (ε = ${fmt(b.x, 2)} mm) eleva f₂ de ${fmt(a.f, 4)} a ${fmt(b.f, 4)} y las pérdidas primarias de ${fmt(a.hMaj, 2)} a ${fmt(b.hMaj, 2)} m (+${fmt(pctChange(a.hMaj, b.hMaj), 0)} %). La potencia eléctrica crece ${fmt(pctChange(a.Pel, b.Pel), 1)} %.`; },
    conclusion() { return 'En régimen turbulento la rugosidad relativa gobierna el factor de fricción. Un factor de fricción constante no es válido para todos los escenarios, y el envejecimiento de una tubería aumenta su consumo energético.'; },
  },
  {
    id: 'e6', title: 'Velocidad de la bomba', short: 'N de 1100 a 2100 rpm',
    objective: 'Analizar cómo la velocidad de giro desplaza la curva de la bomba (leyes de afinidad) y el punto de operación en un sistema con carga estática.',
    independent: 'Velocidad de giro N [rpm]', dependent: ['Caudal Q', 'Carga h_B', 'Potencia eléctrica', 'Caudal predicho por afinidad pura'],
    procedure: ['Mantener la geometría y los niveles.', 'Variar N de 1100 a 2100 rpm en pasos de 100 rpm.', 'Resolver el punto de operación para cada N.', 'Comparar Q con la predicción de afinidad Q ∝ N, válida solo sin carga estática.'],
    run(base) {
      const r0 = solveSystem({ ...base, mode: 'operating', N_rpm: base.N0 });
      return { r0: { Q: r0.Q * 1000, N: base.N0 }, rows: range(1100, 2100, 100).map(N => { const r = solveSystem({ ...base, mode: 'operating', N_rpm: N }); return { x: N, Q: r.Q * 1000, H: r.H, Pel: r.Pelec / 1000, Qaff: r0.Q * 1000 * N / base.N0 }; }) };
    },
    columns: [['N [rpm]', 'x', 0], ['Q [L/s]', 'Q', 3], ['Q afinidad [L/s]', 'Qaff', 3], ['h_B [m]', 'H', 3], ['P_el [kW]', 'Pel', 3]],
    chart: { x: 'Velocidad N [rpm]', y1: ['Q', 'Caudal Q [L/s]'], y2: ['Pel', 'Potencia eléctrica [kW]'], extra: ['Qaff', 'Q por afinidad pura [L/s]'] },
    interpret(o) { const a = o.rows.find(r => r.Q > 0) || o.rows[0], b = o.rows.at(-1); return `El caudal pasa de ${fmt(a.Q, 2)} L/s (${a.x} rpm) a ${fmt(b.Q, 2)} L/s (${b.x} rpm). La afinidad pura predice ${fmt(a.Qaff, 2)} y ${fmt(b.Qaff, 2)} L/s; la diferencia se debe a la carga estática, que no escala con N. La potencia crece de ${fmt(a.Pel, 2)} a ${fmt(b.Pel, 2)} kW, más rápido que el caudal.`; },
    conclusion() { return 'Las leyes de afinidad describen la bomba, no la instalación. Con carga estática, el caudal no es proporcional a la velocidad y existe una velocidad mínima por debajo de la cual no hay flujo.'; },
  },
  {
    id: 'e7', title: 'Comparación del rendimiento', short: 'Regulación por válvula vs. por velocidad',
    objective: 'Comparar la potencia eléctrica necesaria para reducir el caudal mediante estrangulamiento de la válvula frente a la reducción de la velocidad de la bomba.',
    independent: 'Caudal objetivo Q [L/s]', dependent: ['K de válvula necesario', 'Potencia eléctrica (válvula)', 'Velocidad necesaria', 'Potencia eléctrica (velocidad)', 'Ahorro'],
    procedure: ['Tomar como referencia el punto de operación actual (válvula en su K actual, velocidad actual).', 'Para caudales del 40 % al 100 % del actual, calcular el K de válvula que produce ese caudal a velocidad constante.', 'Para los mismos caudales, calcular la velocidad que produce ese caudal sin estrangular.', 'Comparar las potencias eléctricas y el ahorro relativo.'],
    run(base) {
      const r0 = solveSystem({ ...base, mode: 'operating' }); const sp = toSI(base); const Nb = r0.N;
      if (!(r0.Q > 0)) return { rows: [], err: r0.note };
      const A1 = Math.PI * sp.D1 ** 2 / 4, Hs = staticHead(sp);
      return { rows: [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0].map(k => {
        const Q = r0.Q * k, v1 = Q / A1, Hp = pumpHead(sp, Q, Nb), Hsys0 = Hs + lossItems(sp, Q).hL;
        const K = sp.Kv + (Hp - Hsys0) * 2 * G / (v1 * v1);
        const PelV = sp.rho * G * Q * Hp / sp.etaP / sp.etaM, Nreq = requiredSpeed(sp, Q, Hsys0), PelN = sp.rho * G * Q * Hsys0 / sp.etaP / sp.etaM;
        return { x: Q * 1000, K, PelV: PelV / 1000, N: Nreq, PelN: PelN / 1000, save: 100 * (PelV - PelN) / PelV };
      }) };
    },
    columns: [['Q [L/s]', 'x', 2], ['K válvula', 'K', 2], ['P_el válvula [kW]', 'PelV', 3], ['N necesaria [rpm]', 'N', 0], ['P_el velocidad [kW]', 'PelN', 3], ['Ahorro [%]', 'save', 1]],
    chart: { x: 'Caudal objetivo Q [L/s]', y1: ['PelV', 'P eléctrica con válvula [kW]'], y2: ['save', 'Ahorro [%]'], extra: ['PelN', 'P eléctrica con velocidad variable [kW]'] },
    interpret(o) { if (!o.rows.length) return o.err; const a = o.rows[0]; return `Para reducir el caudal al 40 % (${fmt(a.x, 2)} L/s), la válvula debe llevarse a K = ${fmt(a.K, 1)}, con ${fmt(a.PelV, 3)} kW de consumo. Reduciendo la velocidad a ${fmt(a.N, 0)} rpm se obtiene el mismo caudal con ${fmt(a.PelN, 3)} kW, un ahorro del ${fmt(a.save, 1)} %. La válvula disipa como calor la carga sobrante entre la curva de la bomba y la del sistema.`; },
    conclusion() { return 'La regulación por velocidad (variador de frecuencia) es energéticamente superior al estrangulamiento. El ahorro crece cuanto mayor es la reducción de caudal. El análisis supone rendimientos constantes.'; },
  },
];
