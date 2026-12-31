import type { AdminData, Movement, Order } from '../types';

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
  /** Envío cobrado en el pedido (solo en la primera venta de cada pedido). */
  shipping: number;
}

/** Resultado acumulado de un producto. */
export interface ProductStats {
  units: number;
  revenue: number;
  /** Ventas − costo de lo vendido. */
  profit: number;
}

export interface MonthSummary {
  month: string;
  revenue: number;
  shipping: number;
  cogs: number;
  losses: number;
  expenses: number;
  net: number;
}

export interface Accounting {
  /** Capital inicial + aportes posteriores (solo se usa para calcular el efectivo). */
  capital: number;
  /** Inversión: todo lo gastado en compras de stock. */
  invested: number;
  /** Efectivo: capital + ventas + envíos − compras − gastos. */
  cash: number;
  stockValue: number;
  /** Efectivo + stock valuado a costo. */
  equity: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  /** Envíos cobrados en pedidos concretados. */
  shippingIncome: number;
  losses: number;
  expenses: number;
  /** Ganancia de las ventas: ganancia bruta + envíos cobrados − mermas − gastos. */
  net: number;
  /** Ganancia − inversión: negativo es lo que falta recuperar; positivo, lo que la supera. */
  balance: number;
  /** Ganancia / inversión (1 = recuperaste lo invertido; null si no hay compras de stock). */
  recovered: number | null;
  months: MonthSummary[];
  positions: Map<string, StockPosition>;
  ledger: LedgerEntry[];
  productStats: Map<string, ProductStats>;
}

export function sortMovements(movements: Movement[]): Movement[] {
  return [...movements].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

/**
 * Recalcula todo reproduciendo los movimientos en orden cronológico.
 * Así borrar o corregir un movimiento nunca deja el stock ni los totales desfasados.
 */
export function computeAccounting(data: AdminData & { orders?: Order[] }): Accounting {
  const positions = new Map<string, StockPosition>();
  const read = (productId: string): StockPosition =>
    positions.get(productId) ?? { stock: 0, avgCost: 0 };

  const monthly = new Map<string, MonthSummary>();
  const bucket = (date: string): MonthSummary => {
    const key = date.slice(0, 7);
    let entry = monthly.get(key);
    if (!entry) {
      entry = { month: key, revenue: 0, shipping: 0, cogs: 0, losses: 0, expenses: 0, net: 0 };
      monthly.set(key, entry);
    }
    return entry;
  };

  const ledger: LedgerEntry[] = [];
  let revenue = 0;
  let cogs = 0;
  let losses = 0;
  let expenses = 0;
  let invested = 0;
  let contributions = 0;
  let shippingIncome = 0;
  const productStats = new Map<string, ProductStats>();
  /** Envíos por contar: salen del pedido, así también suman los que se concretaron antes de esta función. */
  const pendingFees = new Map(
    (data.orders ?? []).filter((order) => order.status === 'completed').map((order) => [order.id, order.delivery?.fee ?? 0]),
  );

  for (const movement of sortMovements(data.movements)) {
    let entryCogs = 0;
    let entryLoss = 0;
    let entryShipping = 0;

    switch (movement.type) {
      case 'purchase': {
        const position = read(movement.productId);
        const base = Math.max(position.stock, 0);
        const avgCost =
          (base * position.avgCost + movement.quantity * movement.unitCost) / (base + movement.quantity);
        positions.set(movement.productId, { stock: position.stock + movement.quantity, avgCost });
        invested += movement.quantity * movement.unitCost;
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
        const stats = productStats.get(movement.productId) ?? { units: 0, revenue: 0, profit: 0 };
        productStats.set(movement.productId, {
          units: stats.units + movement.quantity,
          revenue: stats.revenue + income,
          profit: stats.profit + income - entryCogs,
        });
        if (movement.orderId) {
          entryShipping = pendingFees.get(movement.orderId) ?? 0;
          pendingFees.delete(movement.orderId);
          shippingIncome += entryShipping;
          month.shipping += entryShipping;
        }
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

    ledger.push({ movement, cogs: entryCogs, lossCost: entryLoss, shipping: entryShipping });
  }

  let stockValue = 0;
  for (const position of positions.values()) {
    stockValue += position.stock * position.avgCost;
  }

  const capital = data.settings.initialInvestment + contributions;
  const cash = capital + revenue + shippingIncome - invested - expenses;
  const equity = cash + stockValue;
  const grossProfit = revenue - cogs;
  const net = grossProfit + shippingIncome - losses - expenses;

  const months = [...monthly.values()]
    .map((month) => ({ ...month, net: month.revenue + month.shipping - month.cogs - month.losses - month.expenses }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    capital,
    invested,
    cash,
    stockValue,
    equity,
    revenue,
    cogs,
    grossProfit,
    shippingIncome,
    losses,
    expenses,
    net,
    balance: net - invested,
    recovered: invested > 0 ? net / invested : null,
    months,
    positions,
    ledger,
    productStats,
  };
}
