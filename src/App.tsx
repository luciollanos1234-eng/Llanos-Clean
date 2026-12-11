import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import StorePage from '@/pages/StorePage';
import CartPage from '@/pages/CartPage';
import ProductDetailPage from '@/pages/ProductDetailPage';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { StoreSettingsProvider } from '@/hooks/StoreSettingsProvider';

// El panel se carga aparte: los clientes de la tienda no descargan su código.
const AdminPage = lazy(() => import('@/pages/AdminPage'));
const TipsPage = lazy(() => import('@/pages/TipsPage'));

export default function App() {
  return (
    <ThemeProvider>
      <StoreSettingsProvider>
       <BrowserRouter>
        <Routes>
          <Route path="/" element={<StorePage />} />
          <Route path="/carrito" element={<CartPage />} />
          <Route
            path="/tips"
            element={
              <Suspense fallback={<p className="p-8 text-muted">Cargando…</p>}>
                <TipsPage />
              </Suspense>
            }
          />
          <Route path="/producto/:productId" element={<ProductDetailPage />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<p className="p-8 text-muted">Cargando…</p>}>
                <AdminPage />
              </Suspense>
            }
          />
          <Route
            path="/panel"
            element={
              <Suspense fallback={<p className="p-8 text-muted">Cargando…</p>}>
                <AdminPage />
              </Suspense>
            }
          />
          <Route path="*" element={<StorePage />} />
        </Routes>
       </BrowserRouter>
      </StoreSettingsProvider>
    </ThemeProvider>
  );
}
