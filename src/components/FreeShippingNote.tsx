import { useStoreSettings } from '@/hooks/StoreSettingsProvider';
import { formatMoney } from '@/lib/format';
import { missingForFreeShipping } from '@/lib/shipping';

interface FreeShippingNoteProps {
  total: number;
  className?: string;
}

/** Avisa cuánto falta para el envío gratis. No muestra nada si la promoción está desactivada. */
export function FreeShippingNote({ total, className }: FreeShippingNoteProps) {
  const { shipping } = useStoreSettings();
  const missing = missingForFreeShipping(total, shipping);
  if (missing === null) return null;
  return (
    <span className={className}>
      {missing === 0 ? '¡Tenés envío gratis!' : `Envío gratis: faltan ${formatMoney(missing)}`}
    </span>
  );
}
