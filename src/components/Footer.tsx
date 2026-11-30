import { STORE } from '@/config';
import { NavLink } from 'react-router-dom';

export function Footer() {
  const whatsappNumber = STORE.whatsappNumber || STORE.whatsappDisplay.replace(/\D/g, '');

  return (
    <footer id="contacto" className="bg-ink text-[#d7ece9]">
      <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-x-12 gap-y-4 px-6 py-8 text-sm">
        <NavLink to="/" className="font-display text-lg font-bold">{STORE.name}</NavLink>
        <a
          href={`https://wa.me/${whatsappNumber}`}
          target="_blank"
          rel="noreferrer"
        >
          WhatsApp: {STORE.whatsappDisplay}
        </a>
        <a href={`mailto:${STORE.email}`}>Email: {STORE.email}</a>
       {/*  <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span> */}
      </div>
    </footer>
  );
}
