import type { Category, CategoryId } from '@/types';

export const CATEGORIES: Category[] = [
  { id: 'pisos', label: 'Pisos y superficies', tile: 'bg-[#d8eeea] text-[#0b4a45]' },
  { id: 'banos', label: 'Baños', tile: 'bg-[#dde7fa] text-[#1c3566]' },
  { id: 'cocina', label: 'Cocina', tile: 'bg-[#fdeed9] text-[#6b4208]' },
  { id: 'ropa', label: 'Ropa y lavandería', tile: 'bg-[#ecdff5] text-[#4b2a66]' },
  { id: 'utensilios', label: 'Utensilios', tile: 'bg-[#e6efd3] text-[#34450f]' },
  { id: 'papel', label: 'Papel y descartables', tile: 'bg-[#f5e3e0] text-[#6a2a22]' },
  { id: 'desinfeccion', label: 'Desinfección', tile: 'bg-[#d9eef7] text-[#0f4258]' },
  { id: 'piscina', label: 'Piscina', tile: 'bg-[#f5f5f5] text-[#333]' },
  { id: 'venenos', label: 'Venenos', tile: 'bg-[#f5e3e0] text-[#6a2a22]' },
];

export const CATEGORY_BY_ID = Object.fromEntries(
  CATEGORIES.map((category) => [category.id, category]),
) as Record<CategoryId, Category>;
