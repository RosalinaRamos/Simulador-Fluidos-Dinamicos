/** Validación de dominio físico y de unidades para los parámetros de entrada */
import { PARAM_LIMITS } from './constants.js';

const NAMES = {
  Q_Ls: 'Caudal', N_rpm: 'Velocidad de la bomba', rho: 'Densidad', nu_e6: 'Viscosidad cinemática', pv_kPa: 'Presión de vapor',
  eps_mm: 'Rugosidad absoluta', zA: 'Nivel del depósito A', zB: 'Nivel del depósito B', PA_kPa: 'Presión en A', PB_kPa: 'Presión en B',
  Ds_mm: 'Diámetro de aspiración', Ls: 'Longitud de aspiración', D1_mm: 'Diámetro del tramo 1', L1: 'Longitud del tramo 1',
  D2_mm: 'Diámetro del tramo 2', L2: 'Longitud del tramo 2', nElbows: 'Número de codos', Kvalve: 'K de la válvula',
  Kextra: 'ΣK adicional', N0: 'Velocidad de referencia N₀', H0: 'Carga de cierre H₀', Qmax_Ls: 'Caudal máximo Q_máx',
  etaPump: 'Rendimiento de la bomba', etaMotor: 'Rendimiento del motor',
};

export function validateValue(key, value) {
  const lim = PARAM_LIMITS[key];
  if (value === '' || value === null || value === undefined || Number.isNaN(+value)) return `${NAMES[key] ?? key}: introduzca un número.`;
  if (!Number.isFinite(+value)) return `${NAMES[key] ?? key}: valor no finito.`;
  if (lim && (+value < lim[0] || +value > lim[1])) return `${NAMES[key] ?? key} fuera del dominio admitido [${lim[0]}; ${lim[1]}].`;
  return null;
}

export function validateParams(p) {
  const errors = [];
  for (const k of Object.keys(PARAM_LIMITS)) { const e = validateValue(k, p[k]); if (e) errors.push({ key: k, msg: e }); }
  if (p.PA_kPa <= -101.3 || p.PB_kPa <= -101.3) errors.push({ key: 'PA_kPa', msg: 'La presión manométrica no puede ser inferior a −101,3 kPa (vacío absoluto).' });
  return errors;
}
export { NAMES as PARAM_NAMES };
