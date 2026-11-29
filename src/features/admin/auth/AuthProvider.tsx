import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { adminApi, UNAUTHORIZED_EVENT } from '../lib/api';

type AuthStatus = 'checking' | 'locked' | 'authed';

interface AuthContextValue {
  status: AuthStatus;
  /** Devuelve un mensaje de error, o null si salió bien. */
  login: (user: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking');

  // Al abrir el panel se le pregunta al servidor si la sesión sigue vigente.
  useEffect(() => {
    let active = true;
    adminApi
      .me()
      .then(({ authenticated }) => active && setStatus(authenticated ? 'authed' : 'locked'))
      .catch(() => active && setStatus('locked'));
    return () => {
      active = false;
    };
  }, []);

  // Si cualquier llamada responde 401 (sesión vencida), vuelve al login.
  useEffect(() => {
    const onUnauthorized = () => setStatus('locked');
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (user: string, password: string) => {
    try {
      await adminApi.login(user, password);
      const { authenticated } = await adminApi.me();
      if (authenticated) {
        setStatus('authed');
        return null;
      }
      return 'La sesión no pudo iniciarse. Probá nuevamente.';
    } catch (error) {
      return error instanceof Error ? error.message : 'No se pudo iniciar sesión.';
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminApi.logout();
    } finally {
      setStatus('locked');
    }
  }, []);

  const value = useMemo(() => ({ status, login, logout }), [status, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de <AuthProvider>.');
  return context;
}
