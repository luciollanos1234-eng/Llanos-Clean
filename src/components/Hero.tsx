
import { Link } from 'react-router-dom';

interface HeroProps {
  totalProducts: number;
  totalOffers: number;
  totalCategories: number;
}

interface StatProps {
  value: string | number;
  label: string;
  className: string;
}

function Stat({ value, label, className }: StatProps) {
  return (
    <div className={`flex flex-col gap-1 rounded-[14px] p-3 sm:p-5 ${className}`}>
      <span className="font-display text-2xl font-bold sm:text-[32px]">{value}</span>
      <span className="text-xs sm:text-sm">{label}</span>
    </div>
  );
}

export function Hero({ totalProducts, totalOffers, totalCategories }: HeroProps) {
  return (
    <section className="bg-white dark:bg-slate-900">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-5 px-4 py-6 sm:gap-8 sm:px-6 sm:py-12">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 sm:gap-4">
          <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand-dark dark:text-teal-200">
            Catálogo completo · Edición 2026
          </span>
          <h1 className="font-display text-3xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            Todo lo que necesitás para dejar cada espacio impecable
          </h1>
          <p className="max-w-[560px] text-[15px] leading-relaxed text-strong sm:text-[17px]">
            Más de {Math.floor(totalProducts / 10) * 10} productos en {totalCategories} categorías, con modelo,
            presentación y precio por unidad. Filtrá, ordená y armá tu pedido en minutos.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="#catalogo"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-dark sm:px-6"
            >
              Ver catálogo
            </a>
            <Link
              to="/tips"
              className="inline-flex min-h-12 items-center justify-center rounded-[10px] border border-brand px-5 font-semibold text-brand-dark transition-colors hover:bg-brand-soft dark:text-teal-200 sm:px-6"
            >
              Tips de uso
            </Link>
           {/*  <a
              href="#contacto"
              className="inline-flex min-h-12 items-center rounded-[10px] border border-brand px-6 font-semibold text-brand-dark hover:bg-brand-soft"
            >
              Pedir lista mayorista
            </a> */}
          </div>
        </div>

        <div className="grid min-w-0 flex-[1_1_320px] grid-cols-2 gap-3">
          <Stat value={totalProducts} label="productos en catálogo" className="bg-brand-soft text-strong" />
          <Stat value={totalOffers} label="productos en oferta" className="bg-[#fdeed9] text-[#5a3a0a] dark:bg-amber-950 dark:text-amber-200" />
          <Stat value={totalCategories} label="categorías" className="bg-[#e8eefb] text-[#243a66] dark:bg-blue-950 dark:text-blue-200" />
          {/* <Stat value={STORE.dispatchHours} label="tiempo de despacho" className="bg-[#eef1e2] text-[#3b4a14]" /> */}
        </div>
      </div>
    </section>
  );
}
