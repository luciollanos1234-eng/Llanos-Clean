/** Formatea un monto en pesos argentinos sin decimales: "$ 2.890" o "-$ 2.890". */
export function formatMoney(amount: number): string {
  const rounded = Math.round(amount);
  return `${rounded < 0 ? '-' : ''}$ ${Math.abs(rounded).toLocaleString('es-AR')}`;
}

/** Stock que ve el cliente. */
export const stockText = (units: number): string =>
  units === 1 ? 'Queda 1 unidad' : `Stock: ${units.toLocaleString('es-AR')} unidades`;

/** Formatea una proporción como porcentaje: 0.125 -> "12,5 %". */
export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;
}

/** Fecha local de hoy en formato YYYY-MM-DD. */
export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
