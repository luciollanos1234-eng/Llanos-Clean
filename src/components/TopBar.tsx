import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

export function TopBar() {
  const { store } = useStoreSettings();
  return (
    <div className="flex justify-center bg-[#0e2a2b] px-4 py-2.5 text-center text-[13px] text-[#d7ece9]">
    {/*  <span>Envíos a todo el país desde {STORE.freeShippingFrom} de compra</span> */}
     {/*  <span>Precios mayoristas a partir de {STORE.wholesaleFrom} unidades</span> */}
      <span>Atención: {store.hours}</span>
    </div>
  );
}
