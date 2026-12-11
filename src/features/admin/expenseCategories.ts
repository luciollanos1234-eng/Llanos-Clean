import type { ExpenseCategory } from './types';

export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string; icon: string }[] = [
  { id: 'rent', label: 'Alquiler', icon: '🏠' },
  { id: 'utilities', label: 'Servicios', icon: '💡' },
  { id: 'shipping', label: 'Envíos', icon: '🚚' },
  { id: 'advertising', label: 'Publicidad', icon: '📣' },
  { id: 'supplies', label: 'Insumos', icon: '🧼' },
  { id: 'taxes', label: 'Impuestos', icon: '🧾' },
  { id: 'maintenance', label: 'Mantenimiento', icon: '🛠️' },
  { id: 'other', label: 'Otros', icon: '💸' },
];

export function expenseCategory(category: ExpenseCategory | undefined) {
  return EXPENSE_CATEGORIES.find((item) => item.id === category) ?? EXPENSE_CATEGORIES[7];
}
