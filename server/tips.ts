import { isValidImageUrl } from '../src/lib/imageUrl.js';
import { CATEGORY_COLORS, type CategoryColor, type Tip, type TipDraft } from '../src/types/index.js';
import { HttpError } from './errors.js';

const COLORS = new Set<string>(CATEGORY_COLORS);
const MAX_STEPS = 15;

function readText(value: unknown, field: string, max: number): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new HttpError(400, `Falta completar: ${field}.`);
  if (text.length > max) throw new HttpError(400, `El campo ${field} supera los ${max} caracteres.`);
  return text;
}

function readUrl(value: unknown, field: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || !isValidImageUrl(value.trim())) {
    throw new HttpError(400, `${field}: usá un archivo subido o un link https.`);
  }
  return value.trim();
}

function readOptional(value: unknown, field: string): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || value.length > 100) throw new HttpError(400, `${field} inválido.`);
  return value;
}

export function parseTipDraft(raw: unknown): TipDraft {
  if (typeof raw !== 'object' || raw === null) throw new HttpError(400, 'Tip inválido.');
  const body = raw as Record<string, unknown>;
  if (typeof body.color !== 'string' || !COLORS.has(body.color)) throw new HttpError(400, 'Color de tip inválido.');
  if (!Array.isArray(body.steps) || body.steps.length === 0) throw new HttpError(400, 'Agregá al menos un paso.');
  if (body.steps.length > MAX_STEPS) throw new HttpError(400, `Un tip puede tener hasta ${MAX_STEPS} pasos.`);
  const videoUrl = readUrl(body.videoUrl, 'Video');
  const poster = readUrl(body.poster, 'Foto');
  const productId = readOptional(body.productId, 'Producto');
  const relatedProduct = readOptional(body.relatedProduct, 'Producto');
  return {
    topic: readText(body.topic, 'tema', 40),
    color: body.color as CategoryColor,
    title: readText(body.title, 'título', 120),
    summary: readText(body.summary, 'resumen', 300),
    steps: body.steps.map((step) => readText(step, 'pasos', 400)),
    active: body.active !== false,
    ...(videoUrl ? { videoUrl } : {}),
    ...(poster ? { poster } : {}),
    ...(productId ? { productId } : {}),
    ...(relatedProduct ? { relatedProduct } : {}),
    ...(body.featured === true ? { featured: true } : {}),
  };
}

/** Valida los tips guardados o los de un respaldo. */
export function parseTips(raw: unknown): Tip[] {
  if (!Array.isArray(raw)) throw new Error('La lista de tips tiene un formato inválido.');
  const ids = new Set<string>();
  return raw.map((item: unknown) => {
    const id = (item as { id?: unknown } | null)?.id;
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) throw new Error('La lista de tips contiene identificadores inválidos.');
    ids.add(id);
    return { ...parseTipDraft(item), id };
  });
}
