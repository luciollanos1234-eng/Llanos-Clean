import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { CATEGORIES } from '../src/data/categories';
import type { CategoryId, Product, ProductDraft } from '../src/types';
import { HttpError } from './errors';

const MAX_PRICE = 10_000_000_000;
const CATEGORY_IDS = new Set<string>(CATEGORIES.map((category) => category.id));

function assertProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) throw new Error('El archivo del catálogo debe contener una lista de productos.');
  const ids = new Set<string>();
  const codes = new Set<string>();
  for (const product of raw) {
    if (
      typeof product !== 'object' ||
      product === null ||
      typeof product.id !== 'string' ||
      typeof product.category !== 'string' ||
      !CATEGORY_IDS.has(product.category) ||
      typeof product.name !== 'string' ||
      typeof product.model !== 'string' ||
      typeof product.code !== 'string' ||
      typeof product.size !== 'string' ||
      typeof product.active !== 'boolean' ||
      typeof product.price !== 'number' ||
      !Number.isFinite(product.price) ||
      product.price < 0 ||
      product.price > MAX_PRICE ||
      typeof product.discount !== 'number' ||
      !Number.isFinite(product.discount) ||
      product.discount < 0 ||
      product.discount > 100 ||
      typeof product.description !== 'string'
    ) {
      throw new Error('El archivo del catálogo contiene un producto inválido.');
    }
    if (!product.id.trim() || !product.code.trim() || ids.has(product.id) || codes.has(product.code.toLowerCase())) {
      throw new Error('El catálogo contiene identificadores o códigos duplicados.');
    }
    ids.add(product.id);
    codes.add(product.code.toLowerCase());
  }
  return raw as Product[];
}

function persist(file: string, products: Product[]): Promise<void> {
  return mkdir(dirname(file), { recursive: true }).then(async () => {
    const temp = `${file}.tmp`;
    await writeFile(temp, JSON.stringify(products, null, 2), 'utf8');
    await rename(temp, file);
  });
}

export function parseProductDraft(raw: unknown, current: Product[], excludeId?: string): ProductDraft {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Producto inválido.');
  const body = raw as Record<string, unknown>;
  const text = (field: string, max: number, required = true): string => {
    const value = body[field];
    if (typeof value !== 'string') throw new HttpError(400, `Campo inválido: ${field}.`);
    const normalized = value.trim();
    if (required && !normalized) throw new HttpError(400, `Falta completar: ${field}.`);
    if (normalized.length > max) throw new HttpError(400, `El campo ${field} es demasiado largo.`);
    return normalized;
  };

  const category = body.category;
  const price = body.price;
  const discount = body.discount;
  const active = body.active;
  if (typeof category !== 'string' || !CATEGORY_IDS.has(category)) {
    throw new HttpError(400, 'Categoría inválida.');
  }
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > MAX_PRICE) {
    throw new HttpError(400, 'Precio inválido.');
  }
  if (typeof discount !== 'number' || !Number.isFinite(discount) || discount < 0 || discount > 100) {
    throw new HttpError(400, 'Descuento inválido.');
  }
  if (typeof active !== 'boolean') throw new HttpError(400, 'Estado de producto inválido.');

  const draft: ProductDraft = {
    category: category as CategoryId,
    name: text('name', 120),
    model: text('model', 80),
    code: text('code', 40),
    size: text('size', 80),
    active,
    price,
    discount,
    description: text('description', 500, false),
  };

  if (current.some((product) => product.id !== excludeId && product.code.toLowerCase() === draft.code.toLowerCase())) {
    throw new HttpError(409, 'Ya existe un producto con ese código.');
  }
  return draft;
}

export class CatalogStore {
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private products: Product[],
    private readonly file: string,
  ) {}

  static async open(file: string): Promise<CatalogStore> {
    const products = assertProducts(JSON.parse(await readFile(file, 'utf8')));
    return new CatalogStore(products, file);
  }

  get(): Product[] {
    return structuredClone(this.products);
  }

  create(draft: ProductDraft): Promise<Product[]> {
    return this.update((products) => {
      if (products.some((product) => product.code.toLowerCase() === draft.code.toLowerCase())) {
        throw new HttpError(409, 'Ya existe un producto con ese código.');
      }
      products.push({ ...draft, id: randomUUID() });
    });
  }

  edit(id: string, draft: ProductDraft): Promise<Product[]> {
    return this.update((products) => {
      const index = products.findIndex((product) => product.id === id);
      if (index < 0) throw new HttpError(404, 'Producto no encontrado.');
      if (products.some((product) => product.id !== id && product.code.toLowerCase() === draft.code.toLowerCase())) {
        throw new HttpError(409, 'Ya existe un producto con ese código.');
      }
      products[index] = { ...draft, id };
    });
  }

  private update(change: (products: Product[]) => void): Promise<Product[]> {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.products);
      change(draft);
      await persist(this.file, draft);
      this.products = draft;
      return this.get();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
