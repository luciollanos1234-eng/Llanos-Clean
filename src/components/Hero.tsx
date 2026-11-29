import { STORE } from '@/config';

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
    <div className={`flex flex-col gap-1 rounded-[14px] p-5 ${className}`}>
      <span className="font-display text-[32px] font-bold">{value}</span>
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function Hero({ totalProducts, totalOffers, totalCategories }: HeroProps) {
  return (
    <section className="bg-white">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-8 px-6 py-12">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-4">
          <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-brand-dark">
            Catálogo completo · Edición 2026
          </span>
          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl">
            Todo lo que necesitás para dejar cada espacio impecable
          </h1>
          <p className="max-w-[560px] text-[17px] leading-relaxed text-strong">
            Más de {Math.floor(totalProducts / 10) * 10} productos en {totalCategories} categorías, con modelo,
            presentación y precio por unidad. Filtrá, ordená y armá tu pedido en minutos.
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="#catalogo"
              className="inline-flex min-h-12 items-center rounded-[10px] bg-brand px-6 font-semibold text-white hover:bg-brand-dark"
            >
              Ver catálogo
            </a>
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
          <Stat value={totalOffers} label="productos en oferta" className="bg-[#fdeed9] text-[#5a3a0a]" />
          <Stat value={totalCategories} label="categorías" className="bg-[#e8eefb] text-[#243a66]" />
          {/* <Stat value={STORE.dispatchHours} label="tiempo de despacho" className="bg-[#eef1e2] text-[#3b4a14]" /> */}
        </div>
      </div>
    </section>
  );
}
