import { useMemo, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { FloatingCart } from '@/components/FloatingCart';
import { Footer } from '@/components/Footer';
import { ThemeToggle } from '@/components/ThemeToggle';
import { TipCard } from '@/components/TipCard';
import { TipVideo } from '@/components/TipVideo';
import { TopBar } from '@/components/TopBar';
import { STORE } from '@/config';
import { SAFETY_RULES, TIPS, type Tip } from '@/data/tips';
import { useCart } from '@/hooks/useCart';
import { useProducts } from '@/hooks/useProducts';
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
  `flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold transition-colors ${
    isActive
      ? 'bg-brand-soft text-brand-dark dark:text-teal-200'
      : 'text-strong hover:bg-surface'
  }`;

export default function TipsPage() {
  const productsData = useProducts();
  const products = productsData.products;
  const cart = useCart(products);
  const [topic, setTopic] = useState(ALL);

  const topics = useMemo(() => [ALL, ...Array.from(new Set(TIPS.map((tip) => tip.topic)))], []);
  const featured: Tip | undefined = TIPS.find((tip) => tip.featured) ?? TIPS[0];
  const visible = TIPS.filter((tip) => topic === ALL || tip.topic === topic);
  const showFeatured = featured !== undefined && visible.includes(featured);
  const others = showFeatured ? visible.filter((tip) => tip !== featured) : visible;
  const featuredProduct = featured ? findProduct(products, featured.relatedProduct) : undefined;

  const whatsappNumber = STORE.whatsappNumber || STORE.whatsappDisplay.replace(/\D/g, '');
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
                alt={`${STORE.name} - ${STORE.tagline}`}
                className="h-10 w-auto max-w-[calc(100vw-188px)] object-contain sm:h-12 sm:max-w-[240px]"
              />
            </Link>
            <ThemeToggle />
          </div>
          <nav aria-label="Principal" className="flex flex-wrap items-center gap-1">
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
        <section className="border-b border-line bg-white dark:bg-slate-900">
          <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-8 sm:px-6 sm:py-12">
            <span className="self-start rounded-full bg-brand-soft px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-dark dark:text-teal-200">
              Tutoriales
            </span>
            <h1 className="font-display text-3xl font-bold leading-tight text-ink sm:text-5xl">
              Tips de uso de nuestros productos
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
              Aprendé a sacarle el máximo provecho a cada producto, paso a paso.
            </p>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Filtrar por tema">
              {topics.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={topic === item}
                  onClick={() => setTopic(item)}
                  className={`min-h-11 rounded-full border px-5 text-sm font-semibold transition-colors ${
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

        <div className="mx-auto flex max-w-[1280px] flex-col gap-10 px-4 py-8 sm:px-6 sm:py-12">
          {showFeatured && featured && (
            <section
              aria-labelledby="tip-destacado"
              className={`grid gap-6 rounded-3xl border border-line bg-white p-4 dark:bg-slate-900 sm:p-6 ${
                featured.videoUrl ? 'lg:grid-cols-2' : ''
              }`}
            >
              {featured.videoUrl && (
                <TipVideo url={featured.videoUrl} title={featured.title} poster={featured.poster} />
              )}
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
                <ol className="flex flex-col gap-3">
                  {featured.steps.map((step, index) => (
                    <li key={step} className="flex gap-3 text-base leading-relaxed text-strong">
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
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
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {others.map((tip) => (
                  <TipCard
                    key={tip.id}
                    tip={tip}
                    product={findProduct(products, tip.relatedProduct)}
                    onAdd={cart.add}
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
      {cart.totalUnits > 0 && <div aria-hidden="true" className="h-20" />}
      <FloatingCart totalUnits={cart.totalUnits} total={cart.total} />
    </div>
  );
}
