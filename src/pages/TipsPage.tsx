import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { FloatingCart } from '@/components/FloatingCart';
import { Footer } from '@/components/Footer';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TipCard } from '@/components/TipCard';
import { TipVideoDialog } from '@/components/TipVideoDialog';
import { TopBar } from '@/components/TopBar';
import { SAFETY_RULES, TIPS, type Tip } from '@/data/tips';
import { useCart } from '@/hooks/useCart';
import { useProducts } from '@/hooks/useProducts';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { CATEGORY_COLOR_STYLES } from '@/lib/categoryStyles';
import type { Product } from '@/types';

const ALL = 'Todos';

const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function findProduct(products: Product[], hint?: string): Product | undefined {
  if (!hint) return undefined;
  const needle = normalize(hint.trim());
  if (!needle) return undefined;
  return products.find(
    (product) =>
      product.active && (normalize(product.name).includes(needle) || normalize(product.code) === needle),
  );
}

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
  const [selectedTip, setSelectedTip] = useState<Tip | null>(null);

  const topics = useMemo(() => [ALL, ...Array.from(new Set(TIPS.map((tip) => tip.topic)))], []);
  const featured: Tip | undefined = TIPS.find((tip) => tip.featured) ?? TIPS[0];
  const visible = TIPS.filter((tip) => topic === ALL || tip.topic === topic);
  const showFeatured = featured !== undefined && visible.includes(featured);
  const others = showFeatured ? visible.filter((tip) => tip !== featured) : visible;
  const featuredProduct = featured ? findProduct(products, featured.relatedProduct) : undefined;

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
          <div className="mx-auto flex max-w-[1280px] flex-col items-start gap-4 px-4 py-8 sm:px-6 sm:py-12">
            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-dark dark:text-teal-200">
              Consejos prácticos · Llanos Clean
            </span>
            <h1 className="max-w-3xl font-display text-3xl font-bold leading-tight text-ink sm:text-5xl">
              Aprendé a limpiar mejor, con tutoriales en video
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Elegí un tema y encontrá recomendaciones sencillas para aprovechar tus productos.
            </p>
            <a
              href="#tutoriales"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
            >
              Explorar tutoriales
            </a>
            <div
              className="mt-2 flex w-full gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0"
              role="group"
              aria-label="Filtrar por tema"
            >
              {topics.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={topic === item}
                  onClick={() => setTopic(item)}
                  className={`min-h-11 flex-none rounded-full border px-4 text-sm font-semibold transition-colors sm:px-5 ${
                    topic === item
                      ? 'border-brand bg-brand text-white'
                      : 'border-line bg-white text-strong hover:bg-surface dark:bg-slate-900'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </section>

        <div
          id="tutoriales"
          className="mx-auto flex w-full max-w-[1280px] scroll-mt-5 flex-col gap-8 px-4 py-8 sm:gap-10 sm:px-6 sm:py-12"
        >
          {showFeatured && featured && (
            <section
              aria-labelledby="tip-destacado"
              className="grid min-w-0 gap-5 overflow-hidden rounded-3xl border border-line bg-white p-4 shadow-sm dark:bg-slate-900 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]"
            >
              <button
                type="button"
                onClick={() => setSelectedTip(featured)}
                aria-label={`Ver video: ${featured.title}`}
                className="flex aspect-video min-w-0 flex-col items-center justify-center gap-3 rounded-2xl bg-gradient-to-br from-[#0e2a2b] to-[#176d68] text-white transition-colors hover:from-[#124140] hover:to-[#19877f]"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/40">
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
                <span className="font-bold">Ver video destacado</span>
              </button>
              <div className="flex min-w-0 flex-col gap-4">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-offer px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                    Destacado
                  </span>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${CATEGORY_COLOR_STYLES[featured.color]}`}>
                    {featured.topic}
                  </span>
                </div>
                <h2 id="tip-destacado" className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="text-sm leading-relaxed text-muted sm:text-base">{featured.summary}</p>
                <button
                  type="button"
                  onClick={() => setSelectedTip(featured)}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-white transition-colors hover:bg-brand-dark sm:w-fit sm:px-5"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Ver tutorial
                </button>
                {featuredProduct && (
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
                    <Link to={`/producto/${featuredProduct.id}`} className="min-w-0 hover:underline">
                      <span className="block text-xs text-muted">Producto del tutorial</span>
                      <span className="block truncate font-semibold text-ink">{featuredProduct.name}</span>
                      <span className="block text-sm text-muted">{featuredProduct.size}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => cart.add(featuredProduct.id)}
                      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-5 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
                    >
                      Agregar al pedido
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {others.length > 0 && (
            <section aria-labelledby="todos-los-tips" className="flex flex-col gap-5">
              <h2 id="todos-los-tips" className="font-display text-2xl font-bold text-ink">
                {topic === ALL ? 'Todos los tutoriales' : topic}
              </h2>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                {others.map((tip) => (
                  <TipCard
                    key={tip.id}
                    tip={tip}
                    product={findProduct(products, tip.relatedProduct)}
                    onAdd={cart.add}
                    onWatch={setSelectedTip}
                  />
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

      <Footer />
      <TipVideoDialog tip={selectedTip} onClose={() => setSelectedTip(null)} />
      {cart.totalUnits > 0 && <div aria-hidden="true" className="h-20" />}
      <FloatingCart totalUnits={cart.totalUnits} total={cart.total} />
      <ScrollToTopButton hasFloatingCart={cart.totalUnits > 0} />
    </div>
  );
}
