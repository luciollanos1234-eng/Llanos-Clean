import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { TIPS } from '../src/data/tips.js';
import { isValidImageUrl } from '../src/lib/imageUrl.js';
import { CATEGORY_COLORS, type Category, type CategoryDraft, type Product, type ProductCatalog, type ProductDraft, type TipDraft } from '../src/types/index.js';
import { HttpError } from './errors.js';
import { parseTips } from './tips.js';

const MAX_PRICE = 10_000_000_000;
const CATEGORY_COLOR_SET = new Set<string>(CATEGORY_COLORS);
export { isValidImageUrl } from '../src/lib/imageUrl.js';

export function parseCatalog(raw: unknown): ProductCatalog {
  if (typeof raw !== 'object' || raw === null) throw new Error('El archivo del catálogo tiene un formato inválido.');
  const data = raw as { categories?: unknown; products?: unknown; tips?: unknown };
  if (!Array.isArray(data.categories) || !Array.isArray(data.products)) {
    throw new Error('El archivo del catálogo debe contener categorías y productos.');
  }

  const categoryIds = new Set<string>();
  const categoryLabels = new Set<string>();
  const categories = data.categories as Category[];
  for (const category of categories) {
    if (
      typeof category !== 'object' ||
      category === null ||
      typeof category.id !== 'string' ||
      !category.id.trim() ||
      typeof category.label !== 'string' ||
      !category.label.trim() ||
      category.label.length > 60 ||
      typeof category.color !== 'string' ||
      !CATEGORY_COLOR_SET.has(category.color)
    ) {
      throw new Error('El archivo del catálogo contiene una categoría inválida.');
    }
    const label = category.label.trim().toLocaleLowerCase();
    if (categoryIds.has(category.id) || categoryLabels.has(label)) {
      throw new Error('El catálogo contiene categorías duplicadas.');
    }
    categoryIds.add(category.id);
    categoryLabels.add(label);
  }

  const ids = new Set<string>();
  const codes = new Set<string>();
  const products = data.products as Product[];
  for (const product of products) {
    if (
      typeof product !== 'object' ||
      product === null ||
      typeof product.id !== 'string' ||
      typeof product.category !== 'string' ||
      !categoryIds.has(product.category) ||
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
      typeof product.description !== 'string' ||
      (product.image !== undefined && (typeof product.image !== 'string' || (product.image !== '' && !isValidImageUrl(product.image)))) ||
      (product.video !== undefined && (typeof product.video !== 'string' || (product.video !== '' && !isValidImageUrl(product.video))))
    ) {
      throw new Error('El archivo del catálogo contiene un producto inválido.');
    }
    if (!product.id.trim() || !product.code.trim() || ids.has(product.id) || codes.has(product.code.toLowerCase())) {
      throw new Error('El catálogo contiene identificadores o códigos duplicados.');
    }
    ids.add(product.id);
    codes.add(product.code.toLowerCase());
  }
  // Los catálogos guardados antes de esta función no tienen tips: arrancan con los originales.
  const tips = data.tips === undefined ? structuredClone(TIPS) : parseTips(data.tips);
  return { categories, products, tips };
}

function persist(file: string, catalog: ProductCatalog): Promise<void> {
  return mkdir(dirname(file), { recursive: true }).then(async () => {
    const temp = `${file}.tmp`;
    await writeFile(temp, JSON.stringify(catalog, null, 2), 'utf8');
    await rename(temp, file);
  });
}

export interface CatalogRepository {
  get(): ProductCatalog;
  refresh(): Promise<void>;
  replace(catalog: ProductCatalog): Promise<ProductCatalog>;
  createProduct(draft: ProductDraft): Promise<ProductCatalog>;
  editProduct(id: string, draft: ProductDraft): Promise<ProductCatalog>;
  createCategory(draft: CategoryDraft): Promise<ProductCatalog>;
  editCategory(id: string, draft: CategoryDraft): Promise<ProductCatalog>;
  deleteCategory(id: string): Promise<ProductCatalog>;
  createTip(draft: TipDraft): Promise<ProductCatalog>;
  editTip(id: string, draft: TipDraft): Promise<ProductCatalog>;
  deleteTip(id: string): Promise<ProductCatalog>;
}

function readText(body: Record<string, unknown>, field: string, max: number): string {
  const value = body[field];
  if (typeof value !== 'string') throw new HttpError(400, `Campo inválido: ${field}.`);
  const normalized = value.trim();
  if (!normalized) throw new HttpError(400, `Falta completar: ${field}.`);
  if (normalized.length > max) throw new HttpError(400, `El campo ${field} es demasiado largo.`);
  return normalized;
}

export function parseProductDraft(
  raw: unknown,
  current: Product[],
  categories: Category[],
  excludeId?: string,
): ProductDraft {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Producto inválido.');
  const body = raw as Record<string, unknown>;
  const category = body.category;
  const price = body.price;
  const discount = body.discount;
  const active = body.active;
  const description = body.description;
  const image = typeof body.image === 'string' ? body.image.trim() : '';
  const video = typeof body.video === 'string' ? body.video.trim() : '';
  if (typeof category !== 'string' || !categories.some((item) => item.id === category)) {
    throw new HttpError(400, 'Categoría inválida.');
  }
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0 || price > MAX_PRICE) {
    throw new HttpError(400, 'Precio inválido.');
  }
  if (typeof discount !== 'number' || !Number.isFinite(discount) || discount < 0 || discount > 100) {
    throw new HttpError(400, 'Descuento inválido.');
  }
  if (typeof active !== 'boolean') throw new HttpError(400, 'Estado de producto inválido.');
  if (typeof description !== 'string' || description.trim().length > 500) {
    throw new HttpError(400, 'Descripción inválida.');
  }
  if (image && !isValidImageUrl(image)) {
    throw new HttpError(400, 'La foto debe ser una ruta que empiece con / o una URL https.');
  }
  if (video && !isValidImageUrl(video)) {
    throw new HttpError(400, 'El video debe ser una ruta que empiece con / o una URL https.');
  }

  const draft: ProductDraft = {
    category,
    name: readText(body, 'name', 120),
    model: readText(body, 'model', 80),
    code: readText(body, 'code', 40),
    size: readText(body, 'size', 80),
    active,
    price,
    discount,
    description: description.trim(),
    ...(image ? { image } : {}),
    ...(video ? { video } : {}),
  };
  if (current.some((product) => product.id !== excludeId && product.code.toLowerCase() === draft.code.toLowerCase())) {
    throw new HttpError(409, 'Ya existe un producto con ese código.');
  }
  return draft;
}

export function parseCategoryDraft(raw: unknown, current: Category[], excludeId?: string): CategoryDraft {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Categoría inválida.');
  const body = raw as Record<string, unknown>;
  const label = readText(body, 'label', 60);
  const color = body.color;
  if (typeof color !== 'string' || !CATEGORY_COLOR_SET.has(color)) {
    throw new HttpError(400, 'Color de categoría inválido.');
  }
  if (
    current.some(
      (category) => category.id !== excludeId && category.label.toLocaleLowerCase() === label.toLocaleLowerCase(),
    )
  ) {
    throw new HttpError(409, 'Ya existe una categoría con ese nombre.');
  }
  return { label, color: color as CategoryDraft['color'] };
}

export class CatalogStore implements CatalogRepository {
  private queue: Promise<unknown> = Promise.resolve();

  private constructor(
    private catalog: ProductCatalog,
    private readonly persistCatalog: (catalog: ProductCatalog) => Promise<void>,
    private readonly readCatalog: (() => Promise<ProductCatalog>) | null,
  ) {}

  static async open(file: string): Promise<CatalogStore> {
    const read = async () => parseCatalog(JSON.parse(await readFile(file, 'utf8')));
    const catalog = await read();
    return new CatalogStore(catalog, (next) => persist(file, next), read);
  }

  static fromRemote(
    catalog: ProductCatalog,
    persistCatalog: (catalog: ProductCatalog) => Promise<void>,
    readCatalog: () => Promise<ProductCatalog>,
  ): CatalogStore {
    return new CatalogStore(parseCatalog(catalog), persistCatalog, readCatalog);
  }

  get(): ProductCatalog {
    return structuredClone(this.catalog);
  }

  refresh(): Promise<void> {
    const readCatalog = this.readCatalog;
    if (!readCatalog) return Promise.resolve();
    const run = this.queue.then(async () => {
      this.catalog = parseCatalog(await readCatalog());
    });
    this.queue = run.catch(() => undefined);
    return run;
  }

  createProduct(draft: ProductDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      this.assertProductDraft(catalog, draft);
      catalog.products.push({ ...draft, id: randomUUID() });
    });
  }

  editProduct(id: string, draft: ProductDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      const index = catalog.products.findIndex((product) => product.id === id);
      if (index < 0) throw new HttpError(404, 'Producto no encontrado.');
      this.assertProductDraft(catalog, draft, id);
      catalog.products[index] = { ...draft, id };
    });
  }

  createCategory(draft: CategoryDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      this.assertCategoryDraft(catalog, draft);
      catalog.categories.push({ ...draft, id: randomUUID() });
    });
  }

  editCategory(id: string, draft: CategoryDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      const index = catalog.categories.findIndex((category) => category.id === id);
      if (index < 0) throw new HttpError(404, 'Categoría no encontrada.');
      this.assertCategoryDraft(catalog, draft, id);
      catalog.categories[index] = { ...draft, id };
    });
  }

  deleteCategory(id: string): Promise<ProductCatalog> {
    return this.update((catalog) => {
      const category = catalog.categories.find((item) => item.id === id);
      if (!category) throw new HttpError(404, 'Categoría no encontrada.');
      if (catalog.products.some((product) => product.category === id)) {
        throw new HttpError(409, 'Reasigná los productos antes de eliminar esta categoría.');
      }
      catalog.categories = catalog.categories.filter((item) => item.id !== id);
    });
  }

  createTip(draft: TipDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      if (catalog.tips.length >= 200) throw new HttpError(409, 'Llegaste al máximo de 200 tips.');
      this.releaseFeatured(catalog, draft);
      catalog.tips.push({ ...draft, id: randomUUID() });
    });
  }

  editTip(id: string, draft: TipDraft): Promise<ProductCatalog> {
    return this.update((catalog) => {
      const index = catalog.tips.findIndex((tip) => tip.id === id);
      if (index < 0) throw new HttpError(404, 'Tip no encontrado.');
      this.releaseFeatured(catalog, draft);
      catalog.tips[index] = { ...draft, id };
    });
  }

  deleteTip(id: string): Promise<ProductCatalog> {
    return this.update((catalog) => {
      if (!catalog.tips.some((tip) => tip.id === id)) throw new HttpError(404, 'Tip no encontrado.');
      catalog.tips = catalog.tips.filter((tip) => tip.id !== id);
    });
  }

  /** Hay un solo tip destacado. */
  private releaseFeatured(catalog: ProductCatalog, draft: TipDraft): void {
    if (draft.featured) for (const tip of catalog.tips) delete tip.featured;
  }

  replace(catalog: ProductCatalog): Promise<ProductCatalog> {
    const validated = parseCatalog(catalog);
    return this.update((current) => {
      current.categories = validated.categories;
      current.products = validated.products;
      current.tips = validated.tips;
    });
  }

  private assertProductDraft(catalog: ProductCatalog, draft: ProductDraft, excludeId?: string): void {
    if (!catalog.categories.some((category) => category.id === draft.category)) {
      throw new HttpError(400, 'La categoría seleccionada ya no existe.');
    }
    if (
      catalog.products.some(
        (product) => product.id !== excludeId && product.code.toLowerCase() === draft.code.toLowerCase(),
      )
    ) {
      throw new HttpError(409, 'Ya existe un producto con ese código.');
    }
  }

  private assertCategoryDraft(catalog: ProductCatalog, draft: CategoryDraft, excludeId?: string): void {
    if (
      catalog.categories.some(
        (category) => category.id !== excludeId && category.label.toLocaleLowerCase() === draft.label.toLocaleLowerCase(),
      )
    ) {
      throw new HttpError(409, 'Ya existe una categoría con ese nombre.');
    }
  }

  private update(change: (catalog: ProductCatalog) => void): Promise<ProductCatalog> {
    const run = this.queue.then(async () => {
      const draft = structuredClone(this.catalog);
      change(draft);
      await this.persistCatalog(draft);
      this.catalog = draft;
      return this.get();
    });
    this.queue = run.catch(() => undefined);
    return run;
  }
}
