import { STORE } from '@/config';

const ITEMS = [
  {
    title: 'Compra por mayor',
    text: `Escalas de precio por caja y por pallet. Consultá condiciones: ${STORE.wholesaleTerms}.`,
  },
  {
    title: 'Envíos y retiro',
    text: `Despacho a domicilio o retiro en ${STORE.address}.`,
  },
  {
    title: 'Medios de pago',
    text: `Transferencia, tarjetas y efectivo. Detalle: ${STORE.paymentMethods}.`,
  },
];

export function InfoSection() {
  return (
    <section className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6 px-6 py-10">
        {ITEMS.map(({ title, text }) => (
          <div key={title} className="flex flex-col gap-1.5">
            <h3 className="font-display text-lg font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
