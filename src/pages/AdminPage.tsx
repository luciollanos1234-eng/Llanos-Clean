import { useEffect } from 'react';
import { AuthProvider, useAuth } from '@/features/admin/auth/AuthProvider';
import { LoginScreen } from '@/features/admin/auth/LoginScreen';
import { AdminDashboard } from '@/features/admin/components/AdminDashboard';
import { ScrollToTopButton } from '@/components/ScrollToTopButton';

function AdminGate() {
  const { status } = useAuth();
  return status === 'authed' ? <AdminDashboard /> : <LoginScreen />;
}

export default function AdminPage() {
  // La zona de administración no debe indexarse en buscadores.
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex,nofollow';
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = 'Administración';
    return () => {
      document.head.removeChild(meta);
      document.title = previousTitle;
    };
  }, []);

  return (
    <AuthProvider>
      <>
        <AdminGate />
        <ScrollToTopButton />
      </>
    </AuthProvider>
  );
}
