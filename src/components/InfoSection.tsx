import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

export function InfoSection() {
  const { store } = useStoreSettings();
  const items = [
    { title: 'Envíos y retiro', text: `Despacho a domicilio o retiro en ${store.address}.` },
    { title: 'Medios de pago', text: `Detalle: ${store.paymentMethods}.` },
  ];
  return (
    <section className="border-t border-line bg-white dark:bg-slate-900">
      <div className="mx-auto grid max-w-[1280px] grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-6 px-6 py-10">
        {items.map(({ title, text }) => (
          <div key={title} className="flex flex-col gap-1.5">
            <h3 className="font-display text-lg font-semibold">{title}</h3>
            <p className="text-sm leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
