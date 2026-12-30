import logo from '@/assets/llanos-clean-logo-light.svg';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { NavLink } from 'react-router-dom';

interface FooterProps {
  /** La página muestra el botón flotante del carrito. */
  floatingCart?: boolean;
}

export function Footer({ floatingCart = false }: FooterProps) {
  const { store } = useStoreSettings();
  const whatsappNumber = store.whatsappNumber || store.whatsappDisplay.replace(/\D/g, '');

  return (
    <footer id="contacto" className={`bg-[#0e2a2b] text-[#d7ece9] ${floatingCart ? 'pb-20' : ''}`}>
      <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-4 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-8">
        <NavLink to="/" className="flex shrink-0 items-center">
          <img src={store.logoUrl || logo} alt={`${store.name} - ${store.tagline}`} className="h-12 w-auto" />
        </NavLink>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-x-6 sm:whitespace-nowrap">
          <a
            href={`https://wa.me/${whatsappNumber}`}
            target="_blank"
            rel="noreferrer"
            className="break-all hover:underline sm:break-normal"
          >
            WhatsApp: {store.whatsappDisplay}
          </a>
          <NavLink to="/tips" className="hover:underline">
            Tips de uso
          </NavLink>
          <a href={`mailto:${store.email}`} className="break-all hover:underline sm:break-normal">
            Email: {store.email}
          </a>
        </div>
       {/*  <span>Los precios son de ejemplo y se expresan en pesos argentinos (IVA incluido).</span> */}
      </div>
    </footer>
  );
}
