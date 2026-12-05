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
              document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

          <div className="flex min-h-12 items-center justify-center gap-3 rounded-[10px] bg-brand-soft px-4">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0b5c56"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 4h2l2.5 11h10l2-8H6" />
              <circle cx="9" cy="19.5" r="1.5" />
              <circle cx="17" cy="19.5" r="1.5" />
            </svg>
            <div className="flex flex-col leading-tight">
              <NavLink to="/carrito" className="text-xs font-semibold text-brand-dark hover:text-brand-deeper">
                Ver carrito: {totalUnits} u.
                <br />
                <span className="text-[15px] font-semibold">{formatMoney(total)}</span>
              </NavLink>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
