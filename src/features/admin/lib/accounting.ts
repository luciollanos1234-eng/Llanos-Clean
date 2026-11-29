import type { AdminData, Movement } from '../types';

export interface StockPosition {
  stock: number;
  /** Costo promedio ponderado por unidad. */
  avgCost: number;
}

export interface LedgerEntry {
  movement: Movement;
  /** Costo de lo vendido (solo ventas). */
  cogs: number;
  /** Pérdida valuada al costo (solo mermas). */
  lossCost: number;
}

export interface MonthSummary {
  month: string;
  revenue: number;
  cogs: number;
  losses: number;
  expenses: number;
  net: number;
}

export interface Accounting {
  /** Inversión inicial + aportes posteriores. */
  invested: number;
  /** Efectivo: capital + ventas − compras − gastos. */
  cash: number;
  stockValue: number;
  /** Efectivo + stock valuado a costo. */
  equity: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  losses: number;
  expenses: number;
  purchases: number;
  /** Resultado desde la inversión: ganancia bruta − mermas − gastos. */
  net: number;
  /** Resultado neto / inversión (null si no hay inversión cargada). */
  roi: number | null;
  /** Patrimonio / inversión (1 = recuperaste lo invertido). */
  recovered: number | null;
  months: MonthSummary[];
  positions: Map<string, StockPosition>;
  ledger: LedgerEntry[];
}

export function sortMovements(movements: Movement[]): Movement[] {
  return [...movements].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

/**
 * Recalcula todo reproduciendo los movimientos en orden cronológico.
 * Así borrar o corregir un movimiento nunca deja el stock ni los totales desfasados.
 */
export function computeAccounting(data: AdminData): Accounting {
  const positions = new Map<string, StockPosition>();
  const read = (productId: string): StockPosition =>
    positions.get(productId) ?? { stock: 0, avgCost: 0 };

  const monthly = new Map<string, MonthSummary>();
  const bucket = (date: string): MonthSummary => {
    const key = date.slice(0, 7);
    let entry = monthly.get(key);
    if (!entry) {
      entry = { month: key, revenue: 0, cogs: 0, losses: 0, expenses: 0, net: 0 };
      monthly.set(key, entry);
    }
    return entry;
  };

  const ledger: LedgerEntry[] = [];
  let revenue = 0;
  let cogs = 0;
  let losses = 0;
  let expenses = 0;
  let purchases = 0;
  let contributions = 0;

  for (const movement of sortMovements(data.movements)) {
    let entryCogs = 0;
    let entryLoss = 0;

    switch (movement.type) {
      case 'purchase': {
        const position = read(movement.productId);
        const base = Math.max(position.stock, 0);
        const avgCost =
          (base * position.avgCost + movement.quantity * movement.unitCost) / (base + movement.quantity);
        positions.set(movement.productId, { stock: position.stock + movement.quantity, avgCost });
        purchases += movement.quantity * movement.unitCost;
        break;
      }
      case 'sale': {
        const position = read(movement.productId);
        const income = movement.quantity * movement.unitPrice;
        entryCogs = movement.quantity * position.avgCost;
        positions.set(movement.productId, { ...position, stock: position.stock - movement.quantity });
        revenue += income;
        cogs += entryCogs;
        const month = bucket(movement.date);
        month.revenue += income;
        month.cogs += entryCogs;
        break;
      }
      case 'loss': {
        const position = read(movement.productId);
        entryLoss = movement.quantity * position.avgCost;
        positions.set(movement.productId, { ...position, stock: position.stock - movement.quantity });
        losses += entryLoss;
        bucket(movement.date).losses += entryLoss;
        break;
      }
      case 'expense':
        expenses += movement.amount;
        bucket(movement.date).expenses += movement.amount;
        break;
      case 'contribution':
        contributions += movement.amount;
        break;
    }

    ledger.push({ movement, cogs: entryCogs, lossCost: entryLoss });
  }

  let stockValue = 0;
  for (const position of positions.values()) {
    stockValue += position.stock * position.avgCost;
  }

  const invested = data.settings.initialInvestment + contributions;
  const cash = invested + revenue - purchases - expenses;
  const equity = cash + stockValue;
  const grossProfit = revenue - cogs;
  const net = grossProfit - losses - expenses;

  const months = [...monthly.values()]
    .map((month) => ({ ...month, net: month.revenue - month.cogs - month.losses - month.expenses }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    invested,
    cash,
    stockValue,
    equity,
    revenue,
    cogs,
    grossProfit,
    losses,
    expenses,
    purchases,
    net,
    roi: invested > 0 ? net / invested : null,
    recovered: invested > 0 ? equity / invested : null,
    months,
    positions,
    ledger,
  };
}
