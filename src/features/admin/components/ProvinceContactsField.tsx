import { PROVINCES } from '@/lib/provinces';
import type { ProvinceContact } from '@/types';
import { ProvinceLocalField } from './ProvinceLocalField';
import { dangerButton, inputClass, secondaryButton } from '../ui';

interface ProvinceContactsFieldProps {
  value: ProvinceContact[];
  onChange: (value: ProvinceContact[]) => void;
}

/** Provincias con WhatsApp o local propio. */
export function ProvinceContactsField({ value, onChange }: ProvinceContactsFieldProps) {
  const edit = (index: number, change: Partial<ProvinceContact>) =>
    onChange(value.map((contact, position) => (position === index ? { ...contact, ...change } : contact)));
  const used = new Set(value.map((contact) => contact.province));

  return (
    <fieldset className="flex min-w-0 flex-col gap-3 rounded-xl border border-line p-3 sm:p-4 md:col-span-2">
      <legend className="px-1 text-sm font-semibold">Números secundarios y locales por provincia</legend>
      <p className="text-sm text-muted">
        El cliente elige su provincia al hacer el pedido: el mensaje va a ese número y el envío se calcula desde ese
        local. Lo que no cargues usa el WhatsApp y el local principales.
      </p>
      {value.map((contact, index) => (
        <div key={index} className="flex flex-col gap-3 border-t border-line pt-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold">
              Provincia
              <select
                required
                value={contact.province}
                onChange={(event) => edit(index, {
                    province: event.target.value,
                    // La ubicación anterior quedó en otra provincia.
                    ...(contact.local ? { local: { ...contact.local, point: null } } : {}),
                  })}
                className={inputClass}
              >
                <option value="" disabled>
                  Elegí una provincia
                </option>
                {PROVINCES.filter((name) => name === contact.province || !used.has(name)).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-semibold">
              WhatsApp secundario (sin 0 ni 15)
              <input
                required={!contact.local}
                type="tel"
                maxLength={30}
                value={contact.whatsappNumber}
                onChange={(event) => edit(index, { whatsappNumber: event.target.value })}
                placeholder="54 9 351 ..."
                className={inputClass}
              />
            </label>
            <button
              type="button"
              aria-label={`Quitar ${contact.province || 'la provincia sin elegir'}`}
              onClick={() => onChange(value.filter((_, position) => position !== index))}
              className={dangerButton}
            >
              Quitar
            </button>
          </div>
          <ProvinceLocalField
            key={contact.province}
            province={contact.province}
            value={contact.local}
            onChange={(local) => edit(index, { local })}
          />
        </div>
      ))}
      {value.length < PROVINCES.length && (
        <button
          type="button"
          onClick={() => onChange([...value, { province: '', whatsappNumber: '' }])}
          className={`${secondaryButton} self-start`}
        >
          Agregar número o local de otra provincia
        </button>
      )}
    </fieldset>
  );
}
