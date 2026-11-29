import type { MovementType } from './types';

export const MOVEMENT_LABELS: Record<MovementType, string> = {
  purchase: 'Compra de stock',
  sale: 'Venta',
  loss: 'Merma / rotura',
  expense: 'Gasto',
  contribution: 'Aporte de capital',
};

export const MOVEMENT_TYPES = Object.keys(MOVEMENT_LABELS) as MovementType[];
