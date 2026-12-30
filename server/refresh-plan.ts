/**
 * Qué hay que releer de Vercel Blob antes de atender cada ruta. El plan gratis incluye 10.000 lecturas
 * por mes y, si se superan, bloquea el almacenamiento 30 días: solo se lee lo que la ruta usa.
 */
export function refreshPlan(url: string): { data: boolean; catalog: boolean } {
  const path = url.split('?')[0].replace(/\/+$/, '');
  if (path === '/api/health' || path === '/api/shipping/quote' || path.startsWith('/api/auth/') || /^\/api\/(admin\/)?media/.test(path)) {
    return { data: false, catalog: false };
  }
  if (path === '/api/products') return { data: false, catalog: true };
  if (path === '/api/store-settings' || path === '/api/admin/live' || /^\/api\/admin\/orders\/[^/]+\/route$/.test(path)) {
    return { data: true, catalog: false };
  }
  return { data: true, catalog: true };
}
