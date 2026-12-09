import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { ToastProvider } from './context/ToastContext';
import { useTheme } from './lib/theme';
import { Spinner } from './components/ui';
import { Shell } from './components/Shell';
import { AuthPage } from './pages/AuthPage';

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex h-full items-center justify-center text-3xl text-brand"><Spinner /></div>;
  return user ? <DataProvider><Shell /></DataProvider> : <AuthPage />;
}

export default function App() {
  useTheme();
  return (
    <ToastProvider>
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </ToastProvider>
  );
}
