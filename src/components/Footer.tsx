import { STORE } from '@/config';
import { NavLink } from 'react-router-dom';

export function Footer() {
  return (
    <footer id="contacto" className="bg-ink text-[#d7ece9]">
      <div className="mx-auto flex max-w-[1280px] flex-wrap justify-between gap-x-12 gap-y-4 px-6 py-8 text-sm">
        <NavLink to="" className="font-display text-lg font-bold">{STORE.name}</NavLink>
        <NavLink to="">WhatsApp: {STORE.whatsappDisplay}</NavLink>
        <NavLink to="">Email: {STORE.email}</NavLink>
       {/*  <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span> */}
      </div>
    </footer>
  );
}
