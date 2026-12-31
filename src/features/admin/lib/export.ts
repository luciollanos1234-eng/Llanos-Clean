import type { Product } from '@/types';
import { MOVEMENT_LABELS } from '../constants';
import { expenseCategory } from '../expenseCategories';
import type { LedgerEntry } from './accounting';

export function downloadFile(filename: string, content: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Efecto en caja de un movimiento (las mermas no mueven caja: se muestran como pérdida al costo). */
export function movementAmount(entry: LedgerEntry): number {
  const { movement } = entry;
  switch (movement.type) {
    case 'purchase':
      return -movement.quantity * movement.unitCost;
    case 'sale':
      return movement.quantity * movement.unitPrice;
    case 'loss':
      return -entry.lossCost;
    case 'expense':
      return -movement.amount;
    case 'contribution':
      return movement.amount;
  }
}

/** CSV con separador ";" y BOM para que Excel en español lo abra bien. */
export function ledgerToCsv(ledger: LedgerEntry[], productById: Map<string, Product>): string {
  const header = ['Fecha', 'Tipo', 'Categoría', 'Código', 'Producto', 'Cantidad', 'Importe', 'Envío cobrado', 'Nota'];
  const rows = ledger.map((entry) => {
    const { movement } = entry;
    const product = 'productId' in movement ? productById.get(movement.productId) : undefined;
    return [
      movement.date,
      MOVEMENT_LABELS[movement.type],
      movement.type === 'expense' ? expenseCategory(movement.expenseCategory).label : '',
      product?.code ?? '',
      product?.name ?? '',
      'quantity' in movement ? movement.quantity : '',
      Math.round(movementAmount(entry)),
      entry.shipping > 0 ? Math.round(entry.shipping) : '',
      movement.note,
    ];
  });
  const body = [header, ...rows].map((row) => row.map(csvCell).join(';')).join('\n');
  return `﻿${body}`;
}
