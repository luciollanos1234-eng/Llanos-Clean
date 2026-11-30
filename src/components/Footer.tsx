import { STORE } from '@/config';
import { NavLink } from 'react-router-dom';

export function Footer() {
  const whatsappNumber = STORE.whatsappNumber || STORE.whatsappDisplay.replace(/\D/g, '');

  return (
    <footer id="contacto" className="bg-ink text-[#d7ece9]">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-8">
        <NavLink to="/" className="flex items-center gap-3 font-display text-lg font-bold">
          <svg className="h-10 w-10 shrink-0" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="#0f766e" />
            <path d="M20 9c-4 6-8 9.5-8 14a8 8 0 0 0 16 0c0-4.5-4-8-8-14z" fill="#ffffff" />
          </svg>
          <span>{STORE.name}</span>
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
          <a href={`mailto:${STORE.email}`} className="break-all hover:underline sm:break-normal">
            Email: {STORE.email}
          </a>
        </div>
       {/*  <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span> */}
      </div>
    </footer>
  );
}
