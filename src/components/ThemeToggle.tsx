import logo from '@/assets/llanos-clean-logo.svg';
import { useTheme } from '@/theme/ThemeProvider';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const nextTheme = isDark ? 'claro' : 'oscuro';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label="Modo oscuro"
      title={`Cambiar al modo ${nextTheme}`}
      className="relative z-10 flex h-10 shrink-0 touch-manipulation items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-brand hover:bg-brand-soft active:scale-[0.98] focus-visible:outline-brand dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500 dark:hover:bg-slate-700"
    >
      <span className="h-6 w-6 shrink-0 overflow-hidden rounded-md bg-brand-soft">
        <img src={logo} alt="" className="h-6 w-auto max-w-none" />
      </span>
      <span className={compact ? 'hidden sm:inline' : 'whitespace-nowrap'}>{isDark ? 'Oscuro' : 'Claro'}</span>
      <span
        aria-hidden="true"
        className={`flex h-4 w-8 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          isDark ? 'bg-brand' : 'bg-slate-300 dark:bg-slate-600'
        } ${compact ? 'hidden sm:flex' : ''}`}
      >
        <span
          className={`h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${
            isDark ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
