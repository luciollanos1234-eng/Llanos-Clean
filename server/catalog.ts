import { PRODUCTS } from '../src/data/products';

/** El servidor es la fuente de verdad de precios: nunca confía en los que manda el navegador. */
export const PRODUCT_BY_ID = new Map(PRODUCTS.map((product) => [product.id, product]));
export const PRODUCT_IDS: ReadonlySet<string> = new Set(PRODUCT_BY_ID.keys());
