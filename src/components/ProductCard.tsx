import { formatMoney, stockText } from "@/lib/format";
import { finalPrice } from "@/lib/pricing";
import { CATEGORY_COLOR_STYLES } from "@/lib/categoryStyles";
import type { Category, Product } from "@/types";
import { showAddedToCart } from "@/lib/cartToast";
import { useStoreSettings } from "@/hooks/StoreSettingsProvider";
import { Link } from "react-router-dom";

interface ProductCardProps {
  product: Product;
  category: Category;
  onAdd: (productId: string) => boolean;
}

export function ProductCard({ product, category, onAdd }: ProductCardProps) {
  const { isSoldOut, shownStock } = useStoreSettings();
  const soldOut = isSoldOut(product.id);
  const left = shownStock(product.id);
  const onOffer = product.discount > 0;

  return (
    <article className="flex h-full min-h-[420px] min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-white dark:bg-slate-900 md:min-h-0">
      <Link
        to={`/producto/${encodeURIComponent(product.id)}`}
        aria-label={`Ver detalle de ${product.name}`}
        className="flex min-w-0 flex-1 flex-col text-left transition-colors hover:bg-surface/50"
      >
        {product.image ? (
          <div className="relative aspect-[4/3] w-full border-b border-line bg-white">
            <img
              src={product.image}
              alt={`${product.name}, ${product.size}`}
              loading="lazy"
              decoding="async"
              className={`h-full w-full object-contain p-2 ${soldOut ? "opacity-50 grayscale" : ""}`}
            />
            <span
              className={`absolute left-3 top-3 max-w-[55%] truncate rounded-full px-2.5 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[category.color]}`}
            >
              {category.label}
            </span>
            {soldOut && (
              <span className="absolute right-3 top-3 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white">
                Sin stock
              </span>
            )}
            {onOffer && !soldOut && (
              <span className="absolute right-3 top-3 rounded-full bg-offer px-2.5 py-1 text-xs font-semibold text-white">
                -{product.discount}%
              </span>
            )}
          </div>
        ) : (
        <div
          className={`relative flex h-28 flex-col justify-end gap-0.5 p-3 sm:h-[120px] sm:p-4 ${CATEGORY_COLOR_STYLES[category.color]}`}
        >
          <span className="text-xs font-semibold uppercase tracking-[0.06em] opacity-85">
            {category.label}
          </span>
          <span className="break-words font-display text-2xl font-bold tracking-tight sm:text-[30px]">
            {product.model}
          </span>
          {soldOut && (
            <span className="absolute right-3 top-3 rounded-full bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white">
              Sin stock
            </span>
          )}
          {onOffer && !soldOut && (
            <span className="absolute right-3 top-3 rounded-full bg-offer px-2.5 py-1 text-xs font-semibold text-white">
              -{product.discount}%
            </span>
          )}
        </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:gap-2.5 sm:p-4">
          <h3 className="break-words text-sm font-semibold leading-snug sm:text-base">{product.name}</h3>
          <p className="line-clamp-3 min-h-[3.75rem] break-words text-sm leading-5 text-muted">
            {product.description}
          </p>
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-md bg-[#eef3f2] px-2 py-[3px] text-[13px] text-strong dark:bg-slate-700">
              {product.size}
            </span>
            <span className="rounded-md bg-[#eef3f2] px-2 py-[3px] text-[13px] text-strong dark:bg-slate-700">
              Cód. {product.code}
            </span>
          </div>

          <div className="mt-auto flex flex-col gap-0.5 pt-1.5">
            {onOffer && (
              <span className="text-[13px] text-[#566f6c] line-through dark:text-slate-400">
                {formatMoney(product.price)}
              </span>
            )}
            <span className="break-words font-display text-xl font-bold sm:text-2xl">
              {formatMoney(finalPrice(product))}
            </span>
            <span className="text-[13px] text-muted">
              Precio por unidad · IVA incl.
            </span>
            {left !== undefined && (
              <span className="text-[13px] font-semibold text-strong">{stockText(left)}</span>
            )}
            <span className="pt-1 text-xs font-semibold text-brand-dark dark:text-teal-200">
              Ver detalle del producto
            </span>
          </div>
        </div>
      </Link>

      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        <button
          type="button"
          disabled={soldOut}
          onClick={() => {
            showAddedToCart(product.name, onAdd(product.id));
          }}
          className="min-h-11 w-full rounded-[10px] bg-brand px-2 text-xs font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-wa-off sm:px-3 sm:text-sm"
        >
          {soldOut ? "Sin stock" : "Agregar al pedido"}
        </button>
      </div>
    </article>
  );
}
