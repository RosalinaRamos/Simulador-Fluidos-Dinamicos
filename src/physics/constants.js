/**
 * HYDROENERGY PRO · Constantes físicas y bases de datos de propiedades.
 * Todas las magnitudes en unidades SI salvo que se indique lo contrario.
 * Fuentes de propiedades: Çengel & Cimbala (2018), tablas A-3 y 8-4;
 * Mott & Untener (2015), apéndices A y tabla 10.2.
 */
export const G = 9.80665;            // aceleración de la gravedad estándar [m/s²]
export const P_ATM = 101325;         // presión atmosférica estándar [Pa]
export const RE_LAMINAR = 2300;      // límite superior del régimen laminar
export const RE_TURBULENT = 4000;    // límite inferior del régimen turbulento

/** Fluidos: ρ [kg/m³], ν [m²/s], Pv presión de vapor [Pa] */
export const FLUIDS = {
  water20:  { label: 'Agua a 20 °C',            rho: 998.2,  nu: 1.004e-6, pv: 2339 },
  water40:  { label: 'Agua a 40 °C',            rho: 992.2,  nu: 0.658e-6, pv: 7384 },
  water60:  { label: 'Agua a 60 °C',            rho: 983.2,  nu: 0.475e-6, pv: 19946 },
  seawater: { label: 'Agua de mar a 20 °C',     rho: 1025.0, nu: 1.05e-6,  pv: 2300 },
  oil32:    { label: 'Aceite ISO VG 32 a 40 °C', rho: 857.0, nu: 32e-6,    pv: 10 },
  glycerin: { label: 'Glicerina a 20 °C',       rho: 1260.0, nu: 1.183e-3, pv: 0.1 },
  custom:   { label: 'Personalizado',           rho: 1000,   nu: 1.0e-6,   pv: 2339 },
};

/** Rugosidad absoluta ε [mm] (Çengel & Cimbala, tabla 8-2; Mott, tabla 8.2) */
export const MATERIALS = {
  pvc:       { label: 'PVC / plástico',          eps: 0.0015 },
  steel:     { label: 'Acero comercial',         eps: 0.045 },
  galvanized:{ label: 'Hierro galvanizado',      eps: 0.15 },
  castiron:  { label: 'Hierro fundido',          eps: 0.26 },
  concrete:  { label: 'Concreto (acabado medio)', eps: 1.0 },
  custom:    { label: 'Personalizado',           eps: 0.045 },
};

/** Coeficientes de pérdida localizada K (Çengel & Cimbala, tabla 8-4) */
export const FITTINGS = {
  entrance: {
    sharp:     { label: 'Entrada con arista viva', K: 0.5 },
    reentrant: { label: 'Entrada reentrante',      K: 0.8 },
    rounded:   { label: 'Entrada redondeada',      K: 0.03 },
  },
  elbow: {
    flanged:  { label: 'Codo 90° bridado liso', K: 0.3 },
    threaded: { label: 'Codo 90° roscado',      K: 0.9 },
    miter:    { label: 'Codo 90° en inglete',   K: 1.1 },
  },
  valve: {
    gateOpen:    { label: 'Compuerta totalmente abierta', K: 0.2 },
    gateQuarter: { label: 'Compuerta ¼ cerrada',          K: 0.3 },
    gateHalf:    { label: 'Compuerta ½ cerrada',          K: 2.1 },
    gate3q:      { label: 'Compuerta ¾ cerrada',          K: 17 },
    globeOpen:   { label: 'Globo totalmente abierta',     K: 10 },
    ballOpen:    { label: 'Bola totalmente abierta',      K: 0.05 },
  },
  checkSwing: 2.0,   // válvula de retención de bisagra
  exit: 1.0,         // salida a depósito (factor de corrección de energía cinética α = 1)
};

/** Escenario base documentado del laboratorio (valores introducidos) */
export const DEFAULT_PARAMS = Object.freeze({
  mode: 'operating',        // 'operating' (punto de operación) | 'flow' (caudal especificado)
  Q_Ls: 12,                 // caudal especificado [L/s] (modo 'flow')
  N_rpm: 1750,              // velocidad de giro de la bomba [rpm] (modo 'operating')
  fluid: 'water20', rho: 998.2, nu_e6: 1.004, pv_kPa: 2.339,
  material: 'steel', eps_mm: 0.045,
  zA: 2.0,  PA_kPa: 0,      // nivel y presión manométrica en el depósito de aspiración
  zB: 17.0, PB_kPa: 0,      // nivel y presión manométrica en el depósito de descarga
  Ds_mm: 125, Ls: 6,        // tubería de aspiración
  D1_mm: 100, L1: 24,       // impulsión, tramo 1
  D2_mm: 75,  L2: 40,       // impulsión, tramo 2 (tras la reducción)
  entrance: 'sharp',
  elbowType: 'flanged', nElbows: 2,
  valveType: 'gateOpen', Kvalve: 0.2,
  Kextra: 0,                // pérdidas localizadas adicionales (ΣK, tramo 2)
  N0: 1750, H0: 30, Qmax_Ls: 24,  // modelo parabólico de la bomba a N0
  etaPump: 72, etaMotor: 90,      // rendimientos [%]
});

export const PARAM_LIMITS = {
  Q_Ls: [0.1, 60], N_rpm: [300, 3600], rho: [500, 2000], nu_e6: [0.1, 2000], pv_kPa: [0, 100],
  eps_mm: [0, 5], zA: [-6, 20], zB: [-10, 60], PA_kPa: [-80, 1000], PB_kPa: [-80, 1000],
  Ds_mm: [15, 400], Ls: [0.5, 500], D1_mm: [15, 400], L1: [0.5, 2000], D2_mm: [15, 400], L2: [0.5, 2000],
  nElbows: [0, 20], Kvalve: [0, 500], Kextra: [0, 200], N0: [500, 3600], H0: [1, 200], Qmax_Ls: [0.5, 300],
  etaPump: [5, 95], etaMotor: [30, 99],
};
