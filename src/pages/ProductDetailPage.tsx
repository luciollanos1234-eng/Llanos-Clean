import { Footer } from '@/components/Footer';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { TopBar } from '@/components/TopBar';
import { BrandLogo } from '@/components/BrandLogo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TipVideo } from '@/components/TipVideo';
import { useCart } from '@/hooks/useCart';
import { useProducts } from '@/hooks/useProducts';
import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import { formatMoney, stockText } from '@/lib/format';
import { finalPrice } from '@/lib/pricing';
import { Link, useParams } from 'react-router-dom';
import { buildWhatsAppUrl } from '@/lib/whatsapp';
import { showAddedToCart } from '@/lib/cartToast';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

export default function ProductDetailPage() {
  const { store, isSoldOut, shownStock } = useStoreSettings();
  const { productId } = useParams();
  const productsData = useProducts();
  const cart = useCart(productsData.products);
  const product = productsData.products.find((item) => item.id === productId);
  const category = product
    ? productsData.categories.find((item) => item.id === product.category)
    : undefined;

  const soldOut = product !== undefined && isSoldOut(product.id);
  const left = product && shownStock(product.id);

  const addToCart = () => {
    if (!product || soldOut) return;
    showAddedToCart(product.name, cart.add(product.id));
  };

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />
      <header className="border-b border-line bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-2 sm:flex-1">
            <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
              <BrandLogo
                alt={`${store.name} - ${store.tagline}`}
                className="h-10 w-auto max-w-[calc(100vw-188px)] object-contain sm:h-12 sm:max-w-[240px]"
                srcOverride={store.logoUrl}
              />
            </Link>
            <ThemeToggle />
          </div>
          <div className="grid w-full grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:w-auto sm:flex sm:items-center">
            <Link
              to="/tips"
              className="inline-flex min-h-14 items-center justify-center rounded-xl border border-brand px-3 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-soft dark:text-teal-200 sm:min-h-12 sm:rounded-[10px] sm:px-4"
            >
              Tips de uso
            </Link>
            <Link
              to="/carrito"
              className="flex min-h-14 min-w-0 items-center justify-between rounded-xl bg-brand px-3 py-3 text-white shadow-sm transition-colors hover:bg-brand-dark sm:min-h-12 sm:w-auto sm:justify-center sm:gap-3 sm:rounded-[10px] sm:bg-brand-soft sm:px-4 sm:py-0 sm:text-brand-dark sm:shadow-none sm:hover:bg-brand sm:hover:text-white sm:dark:text-teal-200"
            >
              <span className="flex min-w-0 items-center gap-2 sm:gap-3">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 4h2l2.5 11h10l2-8H6" />
                  <circle cx="9" cy="19.5" r="1.5" />
                  <circle cx="17" cy="19.5" r="1.5" />
                </svg>
                <span className="flex flex-col leading-tight">
                  <span className="text-sm font-bold">Ver carrito</span>
                  <span className="text-xs opacity-80">{cart.totalUnits} unidades</span>
                </span>
              </span>
              <span className="shrink-0 text-xs font-bold sm:text-sm">{formatMoney(cart.total)}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1080px] flex-1 px-4 py-6 sm:px-6 sm:py-12">
        <Link
          to="/"
          className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-dark hover:underline dark:text-teal-200"
        >
          <span aria-hidden="true">←</span> Volver al catálogo
        </Link>

        {productsData.error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
            No se pudo actualizar el catálogo: {productsData.error}{' '}
            <button type="button" onClick={() => void productsData.refresh()} className="font-bold underline">
              Reintentar
            </button>
          </div>
        )}

        {productsData.loading ? (
          <p role="status" className="py-16 text-center text-sm font-semibold text-muted">
            Cargando producto…
          </p>
        ) : !product || !category ? (
          <div className="rounded-3xl border border-line bg-white px-6 py-16 text-center dark:bg-slate-900">
            <h1 className="font-display text-2xl font-bold">No encontramos este producto</h1>
            <p className="mt-2 text-sm text-muted">Puede que ya no esté disponible en el catálogo.</p>
            <Link to="/" className="mt-6 inline-flex min-h-11 items-center rounded-[10px] bg-brand px-5 font-semibold text-white hover:bg-brand-dark">
              Explorar productos
            </Link>
          </div>
        ) : (
          <article className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-sm dark:bg-slate-900 sm:rounded-3xl">
            {product.image && (
              <div className="relative flex justify-center border-b border-line bg-white p-4 sm:p-8">
                <img
                  src={product.image}
                  alt={`${product.name}, ${product.size}`}
                  decoding="async"
                  className="max-h-[380px] w-full object-contain"
                />
                {product.discount > 0 && (
                  <span className="absolute right-4 top-4 rounded-full bg-offer px-3 py-2 text-xs font-bold text-white sm:right-6 sm:top-6 sm:px-4 sm:text-sm">
                    Oferta · {product.discount}% OFF
                  </span>
                )}
              </div>
            )}
            <div className={`relative flex flex-col justify-end p-5 sm:p-12 ${product.image ? 'min-h-[140px] sm:min-h-[180px]' : 'min-h-[220px] sm:min-h-[320px]'} ${CATEGORY_COLOR_STYLES[category.color]}`}>
              {!product.image && product.discount > 0 && (
                <span className="absolute right-4 top-4 rounded-full bg-offer px-3 py-2 text-xs font-bold text-white sm:right-6 sm:top-6 sm:px-4 sm:text-sm">
                  Oferta · {product.discount}% OFF
                </span>
              )}
              <span className="mt-10 break-words text-sm font-bold uppercase tracking-[0.12em] opacity-80 [overflow-wrap:anywhere] sm:mt-0">
                {category.label}
              </span>
              <span className="mt-2 break-words font-display text-4xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-7xl">
                {product.model}
              </span>
              <span className="mt-3 break-words text-sm font-medium opacity-80 [overflow-wrap:anywhere]">
                Código de producto: {product.code}
              </span>
            </div>

            <div className="grid min-w-0 gap-6 p-5 sm:gap-8 sm:p-10 md:grid-cols-[minmax(0,1fr)_auto] md:gap-12">
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold uppercase tracking-wide text-brand-dark [overflow-wrap:anywhere] dark:text-teal-200">
                  {category.label}
                </p>
                <h1 className="mt-2 break-words font-display text-3xl font-bold leading-tight [overflow-wrap:anywhere] sm:text-4xl">
                  {product.name}
                </h1>
                <h2 className="mt-6 text-sm font-semibold uppercase tracking-wide text-strong">
                  Descripción del producto
                </h2>
                <p className="mt-2 max-w-2xl break-words whitespace-pre-line text-base leading-7 text-muted [overflow-wrap:anywhere]">
                  {product.description}
                </p>

                {product.video && (
                  <section aria-label="Video del producto" className="mt-6 max-w-2xl">
                    <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-strong">Video</h2>
                    <TipVideo url={product.video} title={product.name} poster={product.image} />
                  </section>
                )}

                <dl className="mt-8 grid gap-3 sm:max-w-lg sm:grid-cols-2">
                  <div className="rounded-xl bg-surface p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Presentación</dt>
                    <dd className="mt-1 break-words font-semibold [overflow-wrap:anywhere]">{product.size}</dd>
                  </div>
                  <div className="rounded-xl bg-surface p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">Código</dt>
                    <dd className="mt-1 break-words font-semibold [overflow-wrap:anywhere]">{product.code}</dd>
                  </div>
                </dl>
              </div>

              <aside className="flex min-w-0 w-full flex-col justify-center rounded-2xl bg-surface p-5 sm:p-6 md:w-[280px] md:min-w-[240px]">
                <span className="text-sm font-semibold text-muted">Precio por unidad</span>
                {product.discount > 0 && (
                  <span className="mt-2 text-sm text-muted line-through">
                    {formatMoney(product.price)}
                  </span>
                )}
                <span className="mt-1 break-words font-display text-3xl font-bold">
                  {formatMoney(finalPrice(product))}
                </span>
                <span className="mt-1 text-xs text-muted">IVA incluido</span>
                {left !== undefined && (
                  <span className="mt-2 text-sm font-semibold text-strong">
                    {stockText(left)}
                  </span>
                )}
                <button
                  type="button"
                  onClick={addToCart}
                  disabled={soldOut}
                  className="mt-6 min-h-12 rounded-[10px] bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-wa-off"
                >
                  {soldOut ? 'Sin stock' : 'Agregar al pedido'}
                </button>
                <Link
                  to="/carrito"
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-[10px] border border-brand px-5 text-sm font-semibold text-brand-dark hover:bg-brand-soft dark:text-teal-200"
                >
                  Ver carrito ({cart.totalUnits})
                </Link>
                <a
                  href={buildWhatsAppUrl(
                    '',
                    `Mirá este producto de ${store.name}: ${product.name} (${product.size}) a ${formatMoney(finalPrice(product))}\n${window.location.origin}/producto/${encodeURIComponent(product.id)}`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-dark underline dark:text-teal-200"
                >
                  Compartir por WhatsApp
                </a>
              </aside>
            </div>
          </article>
        )}
      </main>
      <Footer />
      <ScrollToTopButton />
    </div>
  );
}
