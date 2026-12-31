import { useState } from 'react';
import { Link, NavLink, useSearchParams } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { FloatingCart } from '@/components/FloatingCart';
import { Footer } from '@/components/Footer';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TipCard } from '@/components/TipCard';
import { TipDialog } from '@/components/TipDialog';
import { TipMedia } from '@/components/TipMedia';
import { TipProduct } from '@/components/TipProduct';
import { TopBar } from '@/components/TopBar';
import { SAFETY_RULES } from '@/data/tips';
import { useCart } from '@/hooks/useCart';
import { useProducts } from '@/hooks/useProducts';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import { searchText } from '@/lib/text';
import { findTipProduct } from '@/lib/tips';
import type { Tip } from '@/types';

const ALL = 'Todos';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-11 w-full items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors sm:w-auto sm:px-4 sm:text-sm ${
    isActive
      ? 'bg-brand-soft text-brand-dark dark:text-teal-200'
      : 'text-strong hover:bg-surface'
  }`;

export default function TipsPage() {
  const { store } = useStoreSettings();
  const productsData = useProducts();
  const products = productsData.products;
  const cart = useCart(products);
  const [topic, setTopic] = useState(ALL);
  const [query, setQuery] = useState('');
  // El tip abierto va en la dirección: se puede compartir y "Atrás" lo cierra.
  const [params, setParams] = useSearchParams();
  const { tips } = productsData;
  const selectedTip = tips.find((tip) => tip.id === params.get('tip'));
  const openTip = (tip: Tip) => setParams({ tip: tip.id });

  const topics = [ALL, ...new Set(tips.map((tip) => tip.topic))];
  const activeTopic = topics.includes(topic) ? topic : ALL;
  const term = searchText(query);
  const visible = tips.filter(
    (tip) =>
      (activeTopic === ALL || tip.topic === activeTopic) &&
      (!term || searchText([tip.title, tip.summary, tip.topic, ...tip.steps].join(' ')).includes(term)),
  );
  // El destacado solo se separa cuando se ve la lista completa.
  const featured = activeTopic === ALL && !term ? (tips.find((tip) => tip.featured) ?? tips[0]) : undefined;
  const others = visible.filter((tip) => tip !== featured);
  const featuredProduct = featured && findTipProduct(featured, products);

  const whatsappNumber = store.whatsappNumber || store.whatsappDisplay.replace(/\D/g, '');
  const consultHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    'Hola, tengo una consulta sobre cómo usar un producto.',
  )}`;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar />

      <header className="border-b border-line bg-white dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-4">
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="flex min-w-0 items-center">
              <BrandLogo
                alt={`${store.name} - ${store.tagline}`}
                className="h-10 w-auto max-w-[calc(100vw-188px)] object-contain sm:h-12 sm:max-w-[240px]"
                srcOverride={store.logoUrl}
              />
            </Link>
            <ThemeToggle />
          </div>
          <nav aria-label="Principal" className="grid w-full grid-cols-3 gap-1 sm:flex sm:w-auto sm:flex-wrap">
            <NavLink to="/" end className={navClass}>
              Catálogo
            </NavLink>
            <NavLink to="/tips" className={navClass}>
              Tips de uso
            </NavLink>
            <NavLink to="/carrito" className={navClass}>
              Carrito{cart.totalUnits > 0 ? ` (${cart.totalUnits})` : ''}
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-line bg-gradient-to-br from-white via-white to-[#e9f5f2] dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-7 sm:px-6 sm:py-10">
            <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight text-ink sm:text-5xl">Tips para limpiar mejor</h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Consejos cortos, paso a paso, para aprovechar cada producto.
            </p>
            <label htmlFor="tips-search" className="sr-only">Buscar tips</label>
            <input
              id="tips-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="¿Qué querés limpiar? Vidrios, grasa, baño…"
              className="h-12 w-full max-w-xl rounded-xl border border-field bg-white px-4 text-base text-ink dark:bg-slate-950"
            />
            {topics.length > 2 && (
              <div
                className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
                role="group"
                aria-label="Filtrar por tema"
              >
                {topics.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={activeTopic === item}
                    onClick={() => setTopic(item)}
                    className={`min-h-11 flex-none rounded-full border px-4 text-sm font-semibold transition-colors sm:px-5 ${
                      activeTopic === item
                        ? 'border-brand bg-brand text-white'
                        : 'border-line bg-white text-strong hover:bg-surface dark:bg-slate-900'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-10">
          {productsData.error && (
            <p role="alert" className="text-sm font-medium text-danger">
              No se pudieron actualizar los tips: {productsData.error}{' '}
              <button type="button" onClick={() => void productsData.refresh()} className="font-bold underline">Reintentar</button>
            </p>
          )}
          {productsData.loading && <p role="status" className="py-12 text-center text-sm font-semibold text-muted">Cargando tips…</p>}
          {!productsData.loading && !productsData.error && visible.length === 0 && (
            <div className="rounded-2xl border border-dashed border-field bg-white px-6 py-12 text-center dark:bg-slate-900">
              <p className="font-semibold text-strong">
                {tips.length === 0 ? 'Todavía no hay tips publicados.' : 'No encontramos tips con esa búsqueda.'}
              </p>
              {tips.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setTopic(ALL);
                  }}
                  className="mt-3 min-h-11 px-3 text-sm font-bold text-brand-dark underline dark:text-teal-200"
                >
                  Ver todos los tips
                </button>
              )}
            </div>
          )}

          {featured && (
            <section
              aria-labelledby="tip-destacado"
              className="grid min-w-0 overflow-hidden rounded-3xl border border-line bg-white shadow-sm dark:bg-slate-900 lg:grid-cols-2"
            >
              <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => openTip(featured)} className="flex min-w-0 items-stretch">
                <TipMedia tip={featured} large />
              </button>
              <div className="flex min-w-0 flex-col gap-4 p-4 sm:p-7">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">Destacado</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[featured.color]}`}>
                    {featured.topic}
                  </span>
                </div>
                <h2 id="tip-destacado" className="break-words font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="break-words text-sm leading-relaxed text-muted sm:text-base">{featured.summary}</p>
                <button
                  type="button"
                  onClick={() => openTip(featured)}
                  className="min-h-11 w-full rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-dark sm:w-fit"
                >
                  {featured.videoUrl ? 'Ver video y pasos' : 'Ver los pasos'}
                </button>
                {featuredProduct && (
                  <div className="mt-auto rounded-2xl bg-surface p-4">
                    <TipProduct product={featuredProduct} onAdd={cart.add} />
                  </div>
                )}
              </div>
            </section>
          )}

          {others.length > 0 && (
            <section aria-labelledby="todos-los-tips" className="flex flex-col gap-5">
              <h2 id="todos-los-tips" className="font-display text-2xl font-bold text-ink">
                {term ? `${others.length} ${others.length === 1 ? 'resultado' : 'resultados'}` : featured ? 'Más tips' : activeTopic}
              </h2>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {others.map((tip) => (
                  <TipCard key={tip.id} tip={tip} product={findTipProduct(tip, products)} onAdd={cart.add} onOpen={openTip} />
                ))}
              </div>
            </section>
          )}

          <section
            aria-labelledby="seguridad"
            className="grid gap-6 rounded-3xl border border-[#e8cf9f] bg-[#fdeed9] p-5 dark:border-amber-900 dark:bg-amber-950 sm:p-8 lg:grid-cols-[1fr_2fr]"
          >
            <div className="flex flex-col gap-2">
              <span className="self-start rounded-full bg-offer px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                Seguridad
              </span>
              <h2 id="seguridad" className="font-display text-2xl font-bold leading-tight text-[#4a2e05] dark:text-amber-100">
                Antes de usar cualquier producto
              </h2>
            </div>
            <ul className="grid gap-3 sm:grid-cols-2">
              {SAFETY_RULES.map((rule) => (
                <li key={rule} className="flex gap-3 text-[15px] leading-relaxed text-[#4a2e05] dark:text-amber-100">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="mt-0.5 flex-none"
                  >
                    <path d="M5 12l5 5 9-10" />
                  </svg>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-line bg-white p-5 dark:bg-slate-900 sm:flex-row sm:items-center sm:p-8">
            <div className="flex flex-col gap-1">
              <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
                ¿Dudas sobre cómo usar un producto?
              </h2>
              <p className="text-sm text-muted sm:text-base">Escribinos y te respondemos por WhatsApp.</p>
            </div>
            <a
              href={consultHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-wa px-7 text-base font-bold text-white transition-opacity hover:opacity-90"
            >
              Consultar por WhatsApp
            </a>
          </section>
        </div>
      </main>

      <FloatingCart totalUnits={cart.totalUnits} total={cart.total} />
      <Footer floatingCart={cart.totalUnits > 0} />
      {selectedTip && (
        <TipDialog
          key={selectedTip.id}
          tip={selectedTip}
          product={findTipProduct(selectedTip, products)}
          onAdd={cart.add}
          onClose={() => setParams({}, { replace: true })}
        />
      )}
      <ScrollToTopButton hasFloatingCart={cart.totalUnits > 0} />
    </div>
  );
}
