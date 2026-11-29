/** Formato numérico académico: coma decimal y espacio fino como separador de miles */
export function fmt(x, d = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
  const s = Math.abs(x).toFixed(d);
  let [i, f] = s.split('.');
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  return (x < 0 && +s !== 0 ? '−' : '') + i + (f ? ',' + f : '');
}
/** Notación científica legible: 1,23 × 10⁻⁴ */
export function sci(x, d = 2) {
  if (x === 0) return '0';
  if (!Number.isFinite(x)) return fmt(x);
  const e = Math.floor(Math.log10(Math.abs(x))), m = x / 10 ** e;
  const sup = String(e).replace(/-/g, '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]);
  return `${fmt(m, d)} × 10${sup}`;
}
export const pct = (x, d = 1) => `${fmt(x, d)} %`;
export const kW = (W, d = 2) => fmt(W / 1000, d);
