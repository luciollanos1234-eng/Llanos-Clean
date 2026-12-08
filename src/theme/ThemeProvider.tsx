import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';

type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeContextValue {
  isDark: boolean;
  toggleTheme: () => void;
}

const STORAGE_KEY = 'llanos-clean-admin-theme';
const ThemeContext = createContext<ThemeContextValue | null>(null);

function getStoredPreference(): ThemePreference {
  const preference = window.localStorage.getItem(STORAGE_KEY);
  return preference === 'light' || preference === 'dark' ? preference : 'system';
}

export function ThemeProvider({ children }: PropsWithChildren) {
  const [preference, setPreference] = useState<ThemePreference>(getStoredPreference);
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  );
  const isDark = preference === 'system' ? systemDark : preference === 'dark';

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = () => setSystemDark(media.matches);
    media.addEventListener('change', updateSystemTheme);
    return () => media.removeEventListener('change', updateSystemTheme);
  }, []);

  const toggleTheme = () => {
    const nextPreference = isDark ? 'light' : 'dark';
    window.localStorage.setItem(STORAGE_KEY, nextPreference);
    setPreference(nextPreference);
  };

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme }}>
      <div
        className={`site-theme min-h-screen bg-surface text-ink ${isDark ? 'dark' : ''}`}
        style={{ colorScheme: isDark ? 'dark' : 'light' }}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme debe usarse dentro de ThemeProvider.');
  return context;
}
