/** Texto para comparar en búsquedas: sin mayúsculas ni tildes ("Jabón" y "jabon" son lo mismo). */
export const searchText = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
