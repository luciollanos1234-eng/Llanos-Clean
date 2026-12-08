import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { ThemeToggle } from '@/components/ThemeToggle';

export function LoginScreen() {
  const { status, login } = useAuth();
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    const failure = await login(user.trim(), password);
    setBusy(false);
    if (failure) setError(failure);
  };

  if (status === 'checking') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-surface text-muted">
        <div className="fixed right-4 top-4 z-20"><ThemeToggle /></div>
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#0f766e] border-r-transparent" />
          Verificando sesión…
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen bg-surface text-ink lg:grid-cols-[1fr_460px]">
      <div className="fixed right-4 top-4 z-20"><ThemeToggle /></div>
      <section className="hidden flex-col justify-between bg-[#0f766e] p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 text-lg font-bold">A</div>
          <div>
            <p className="font-bold">Administración</p>
            <p className="text-sm text-teal-100">Control de negocio</p>
          </div>
        </div>
        <div className="max-w-xl">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.18em] text-teal-100">Panel privado</p>
          <h1 className="font-display text-5xl leading-tight">Gestioná ventas, stock y resultados.</h1>
        </div>
        <p className="text-sm text-teal-100">Pedidos · Inventario · Movimientos · Configuración</p>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-7 shadow-[0_18px_50px_rgba(15,23,42,0.08)] dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="mb-7">
            <p className="mb-2 text-sm font-bold text-[#0f766e] lg:hidden">Administración</p>
            <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">Iniciar sesión</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Ingresá tus credenciales para abrir el panel.</p>
          </div>

          <label htmlFor="admin-user" className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Usuario
          </label>
          <input
            id="admin-user"
            type="text"
            autoComplete="username"
            value={user}
            onChange={(event) => setUser(event.target.value)}
            className="mb-5 h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-ink outline-none transition focus:border-[#0f766e] focus:ring-4 focus:ring-teal-600/10 dark:border-slate-700 dark:bg-slate-950"
            placeholder="Usuario"
            autoFocus
          />

          <label htmlFor="admin-password" className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200">
            Contraseña
          </label>
          <div className="relative mb-5">
            <input
              id="admin-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 pr-20 text-ink outline-none transition focus:border-[#0f766e] focus:ring-4 focus:ring-teal-600/10 dark:border-slate-700 dark:bg-slate-950"
              placeholder="Contraseña"
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 dark:text-slate-400"
            >
              {showPassword ? 'Ocultar' : 'Ver'}
            </button>
          </div>

          {error && (
            <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !user.trim() || !password}
            className="h-12 w-full rounded-xl bg-[#0f766e] font-bold text-white transition hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Ingresando…' : 'Ingresar al panel'}
          </button>

          <Link
            to="/"
            className="mt-5 block text-center text-sm font-semibold text-[#0f766e] hover:text-[#115e59]"
          >
            Volver a la tienda
          </Link>
        </form>
      </section>
    </main>
  );
}
