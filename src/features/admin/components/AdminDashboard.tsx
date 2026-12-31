import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { useAdminData } from '../hooks/useAdminData';
import { useNewOrders } from '../hooks/useNewOrders';
import { computeAccounting } from '../lib/accounting';
import type { MovementType } from '../types';
import { MovementsTab } from './MovementsTab';
import { OrdersTab } from './OrdersTab';
import { ProductsTab } from './ProductsTab';
import { CategoriesTab } from './CategoriesTab';
import { SettingsTab } from './SettingsTab';
import { StockTab } from './StockTab';
import { SummaryTab } from './SummaryTab';
import { TipsTab } from './TipsTab';
import { ThemeToggle } from '@/components/ThemeToggle';

const TABS = [
  { id: 'summary', label: 'Resumen' },
  { id: 'orders', label: 'Pedidos' },
  { id: 'products', label: 'Productos y precios' },
  { id: 'categories', label: 'Categorías' },
  { id: 'tips', label: 'Tips de uso' },
  { id: 'stock', label: 'Stock' },
  { id: 'movements', label: 'Movimientos' },
  { id: 'settings', label: 'Configuración' },
] as const;

type TabId = (typeof TABS)[number]['id'];

interface Draft {
  type: MovementType;
  productId: string;
  key: number;
}

export function AdminDashboard() {
  const { logout } = useAuth();
  const admin = useAdminData();
  const { data } = admin;
  const { newOrders, dismiss } = useNewOrders(data?.orders);
  const [tab, setTab] = useState<TabId>('summary');
  const [draft, setDraft] = useState<Draft>({ type: 'purchase', productId: '', key: 0 });

  const accounting = useMemo(() => (data ? computeAccounting(data) : null), [data]);

  /** El menú queda fijo al bajar: al cambiar de sección se empieza desde arriba. */
  const openTab = (next: TabId) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  const quickAction = useCallback((type: MovementType, productId: string) => {
    setDraft((prev) => ({ type, productId, key: prev.key + 1 }));
    setTab('movements');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (!data || !accounting) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface p-8 text-center text-ink">
        {admin.loadError ? (
          <>
            <p role="alert" className="max-w-md rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-medium text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
              {admin.loadError}
            </p>
            <button
              type="button"
              onClick={() => void admin.refresh()}
              className="h-11 rounded-xl bg-[#0f766e] px-5 font-bold text-white"
            >
              Reintentar
            </button>
          </>
        ) : (
          <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#0f766e] border-r-transparent" />
            Cargando información del panel…
          </div>
        )}
      </main>
    );
  }

  const pendingOrders = data.orders.filter((order) => order.status === 'pending').length;
  const activeLabel = TABS.find((item) => item.id === tab)?.label ?? 'Resumen';

  return (
    <div className="min-h-screen bg-surface text-ink">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col bg-[#123d3a] text-white md:flex">
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 font-display text-lg font-bold">A</div>
          <div>
            <p className="font-bold">Administración</p>
            <p className="text-xs text-teal-100">Catálogo Limpieza</p>
          </div>
        </div>

        <nav aria-label="Secciones del panel" className="flex-1 p-4">
          <ul className="space-y-1">
            {TABS.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-current={tab === item.id ? 'page' : undefined}
                  onClick={() => openTab(item.id)}
                  className={`flex min-h-11 w-full items-center justify-between rounded-xl px-4 text-left text-sm font-semibold transition ${
                    tab === item.id
                      ? 'bg-white text-[#123d3a] shadow-sm'
                      : 'text-teal-50 hover:bg-white/10'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'orders' && pendingOrders > 0 && (
                    <span className="rounded-full bg-[#e3a62f] px-2 py-0.5 text-xs text-white">
                      {pendingOrders}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-white/10 p-4">
          <Link
            to="/"
            className="mb-2 flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-teal-50 hover:bg-white/10"
          >
            Ver tienda
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="flex min-h-11 w-full items-center rounded-xl px-4 text-sm font-semibold text-teal-50 hover:bg-white/10"
          >
            Cerrar sesión
          </button>
        </div>
      </aside>

      <div className="md:pl-60">
        <header className="border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-700 dark:bg-slate-900/95 md:sticky md:top-0 md:z-10">
          <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 px-4 py-2 md:flex-nowrap md:px-8 md:py-0">
            <div className="min-w-0 w-full md:flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Panel privado</p>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">{activeLabel}</h1>
              <p role="status" className={`text-xs font-medium ${admin.liveError ? 'text-danger' : 'text-muted'}`}>
                {admin.liveError
                  ? 'Sin conexión: los datos pueden estar desactualizados'
                  : admin.updatedAt && `En vivo · actualizado ${new Date(admin.updatedAt).toLocaleTimeString('es-AR', { hour12: false })}`}
              </p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <ThemeToggle compact />
              <div className="flex items-center gap-2 md:hidden">
                <Link
                  to="/"
                  className="grid h-10 place-items-center rounded-lg border border-slate-200 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  Tienda
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="h-10 rounded-lg border border-slate-200 px-3 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800"
                >
                  Salir
                </button>
              </div>
            </div>
          </div>
        </header>

        <nav aria-label="Secciones del panel" className="sticky top-0 z-10 overflow-x-auto border-b border-slate-200 bg-white md:hidden dark:border-slate-700 dark:bg-slate-900">
          <div className="flex px-2">
            {TABS.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => openTab(item.id)}
                className={`min-h-12 shrink-0 border-b-2 px-4 text-sm font-semibold ${
                  tab === item.id ? 'border-[#0f766e] text-[#0f766e]' : 'border-transparent text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.label}
                {item.id === 'orders' && pendingOrders > 0 && (
                  <span className="ml-1.5 rounded-full bg-[#e3a62f] px-2 py-0.5 text-xs text-[#3d2604]">{pendingOrders}</span>
                )}
              </button>
            ))}
          </div>
        </nav>

        <main className="mx-auto max-w-[1280px] px-3 py-5 sm:px-4 sm:py-6 md:px-8 md:py-8">
          {newOrders.length > 0 && (
            <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3a62f] bg-[#fdeed9] p-4 text-[#6b4208] dark:bg-amber-950 dark:text-amber-200">
              <p className="font-semibold">
                {newOrders.length === 1
                  ? `Entró el pedido N° ${newOrders[0].number} de ${newOrders[0].customer.name}`
                  : `Entraron ${newOrders.length} pedidos nuevos`}
              </p>
              <button
                type="button"
                onClick={() => {
                  openTab('orders');
                  dismiss();
                }}
                className="min-h-11 rounded-xl bg-[#6b4208] px-4 text-sm font-bold text-white"
              >
                Ver pedidos
              </button>
            </div>
          )}
          {tab === 'summary' && <SummaryTab accounting={accounting} settings={data.settings} products={data.products} />}
          {tab === 'orders' && <OrdersTab orders={data.orders} products={data.products} onSetStatus={admin.setOrderStatus} onSetDetails={admin.setOrderDetails} />}
          {tab === 'products' && (
            <ProductsTab
              products={data.products}
              categories={data.categories}
              onAdd={admin.addProduct}
              onEdit={admin.editProduct}
            />
          )}
          {tab === 'categories' && (
            <CategoriesTab
              categories={data.categories}
              products={data.products}
              onAdd={admin.addCategory}
              onEdit={admin.editCategory}
              onDelete={admin.deleteCategory}
            />
          )}
          {tab === 'tips' && (
            <TipsTab
              tips={data.tips}
              products={data.products}
              onAdd={admin.addTip}
              onEdit={admin.editTip}
              onDelete={admin.deleteTip}
            />
          )}
          {tab === 'stock' && (
            <StockTab
              products={data.products}
              categories={data.categories}
              accounting={accounting}
              settings={data.settings}
              onSetMinStock={(productId, value) => admin.updateSettings({ minStock: { [productId]: value } })}
              onQuickAction={quickAction}
            />
          )}
          {tab === 'movements' && (
            <MovementsTab
              products={data.products}
              accounting={accounting}
              draft={draft}
              onAdd={admin.addMovement}
              onAddPurchase={admin.addPurchase}
              onUpdate={admin.updateMovement}
              onDelete={admin.deleteMovement}
            />
          )}
          {/* Queda montada para no perder lo que se estaba editando al cambiar de sección. */}
          <div hidden={tab !== 'settings'}>
            <SettingsTab
              data={data}
              products={data.products}
              accounting={accounting}
              onSetInvestment={(amount, date) => admin.updateSettings({ initialInvestment: amount, investmentDate: date })}
              onUpdateSettings={admin.updateSettings}
              onRestoreBackup={admin.restoreBackup}
            />
          </div>
        </main>
      </div>
    </div>
  );
}
