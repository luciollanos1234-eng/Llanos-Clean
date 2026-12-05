import { STORE } from '@/config';
import { formatMoney } from '@/lib/format';
import {  NavLink } from 'react-router-dom';

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
  totalUnits: number;
  total: number;
}

export function Header({ query, onQueryChange, totalUnits, total }: HeaderProps) {
  return (
    <header className="contents sm:block sm:border-b sm:border-line sm:bg-white">
      <div className="contents sm:mx-auto sm:flex sm:max-w-[1280px] sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-8 sm:gap-y-4 sm:px-6 sm:py-4">
        <div className="order-1 flex w-full items-center justify-center gap-3 bg-white px-4 py-4 sm:order-none sm:w-auto sm:bg-transparent sm:px-0 sm:py-0">
          <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
            <rect width="40" height="40" rx="10" fill="#0f766e" />
            <path d="M20 9c-4 6-8 9.5-8 14a8 8 0 0 0 16 0c0-4.5-4-8-8-14z" fill="#ffffff" />
          </svg>
          <div className="flex flex-col leading-[1.1]">
            <span className="font-display text-[22px] font-bold">{STORE.name}</span>
            <span className="text-xs text-muted">{STORE.tagline}</span>
          </div>
        </div>

        <div className="order-3 flex w-full flex-col items-center gap-4 border-b border-line bg-white px-4 py-4 sm:contents">
          <form
            className="flex w-full min-w-0 gap-2 sm:w-auto sm:flex-[1_1_320px]"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const target =
                document.getElementById('resultados-catalogo') ?? document.getElementById('catalogo');
              target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <label htmlFor="search" className="sr-only">
              Buscar producto
            </label>
            <div className="relative min-w-0 flex-1">
              <input
                id="search"
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="Buscar producto, modelo o código…"
                className="h-12 w-full rounded-[10px] border border-field bg-surface px-4 pr-24 text-[15px] text-ink"
              />
              <button
                type="submit"
                className="absolute right-1 top-1 inline-flex h-10 items-center justify-center rounded-lg bg-brand px-3 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                Buscar
              </button>
            </div>
          </form>

          <NavLink
            to="/carrito"
            className="flex min-h-14 w-full items-center justify-between rounded-xl bg-brand px-4 py-3 text-white shadow-sm transition-colors hover:bg-brand-dark sm:min-h-12 sm:w-auto sm:justify-center sm:gap-3 sm:rounded-[10px] sm:bg-brand-soft sm:px-4 sm:py-0 sm:text-brand-dark sm:shadow-none sm:hover:bg-brand sm:hover:text-white"
          >
            <span className="flex items-center gap-3">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 4h2l2.5 11h10l2-8H6" />
                <circle cx="9" cy="19.5" r="1.5" />
                <circle cx="17" cy="19.5" r="1.5" />
              </svg>
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-bold">Ver carrito</span>
                <span className="text-xs opacity-80">{totalUnits} unidades</span>
              </span>
            </span>
            <span className="text-sm font-bold">{formatMoney(total)}</span>
          </NavLink>
        </div>
      </div>
    </header>
  );
}
