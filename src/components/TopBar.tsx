import { STORE } from '@/config';
import { Link } from 'react-router-dom';

export function TopBar() {
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 bg-[#0e2a2b] px-6 py-2.5 text-center text-[13px] text-[#d7ece9]">
    {/*  <span>Envíos a todo el país desde {STORE.freeShippingFrom} de compra</span> */}
     {/*  <span>Precios mayoristas a partir de {STORE.wholesaleFrom} unidades</span> */}
      <span>Atención: {STORE.hours}</span>
    <Link to="/tips" className="font-semibold text-white underline underline-offset-2 hover:no-underline">
      Tips de uso
    </Link>
    </div>
  );
}
