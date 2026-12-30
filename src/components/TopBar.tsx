import { formatMoney } from '@/lib/format';
import { useStoreSettings } from '@/hooks/StoreSettingsProvider';

export function TopBar() {
  const { store, shipping } = useStoreSettings();
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-1 bg-[#0e2a2b] px-4 py-2.5 text-center text-[13px] text-[#d7ece9]">
      {shipping.freeFromAmount > 0 && (
        <span className="font-semibold">Envío gratis desde {formatMoney(shipping.freeFromAmount)}</span>
      )}
     {/*  <span>Precios mayoristas a partir de {STORE.wholesaleFrom} unidades</span> */}
      <span>Atención: {store.hours}</span>
    </div>
  );
}
