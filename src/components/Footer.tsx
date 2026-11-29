import { STORE } from '@/config';

export function Footer() {
  return (
    <footer id="contacto" className="bg-ink text-[#d7ece9]">
      <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-x-12 gap-y-4 px-6 py-8 text-sm">
        <span className="font-display text-lg font-bold">{STORE.name}</span>
        <span>WhatsApp: {STORE.whatsappDisplay}</span>
        <span>Email: {STORE.email}</span>
        <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span>
      </div>
    </footer>
  );
}
