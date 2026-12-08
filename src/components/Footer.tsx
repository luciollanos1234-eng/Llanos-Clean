import logo from '@/assets/llanos-clean-logo-light.svg';
import { STORE } from '@/config';
import { NavLink } from 'react-router-dom';

export function Footer() {
  const whatsappNumber = STORE.whatsappNumber || STORE.whatsappDisplay.replace(/\D/g, '');

  return (
    <footer id="contacto" className="bg-[#0e2a2b] text-[#d7ece9]">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-8">
        <NavLink to="/" className="flex items-center">
          <img src={logo} alt={`${STORE.name} - ${STORE.tagline}`} className="h-12 w-auto" />
        </NavLink>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noreferrer"
            className="break-all hover:underline sm:break-normal"
          >
            WhatsApp: {STORE.whatsappDisplay}
          </a>
          <NavLink to="/tips" className="hover:underline">
            Tips de uso
          </NavLink>
          <a href={`mailto:${STORE.email}`} className="break-all hover:underline sm:break-normal">
            Email: {STORE.email}
          </a>
        </div>
       {/*  <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span> */}
      </div>
    </footer>
  );
}
