import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, type Me } from '../api';
import type { LoginResult } from '../api/backend';
import { tokens, whenSignedOut } from '../api/http';
import { DEMO } from '../lib/env';

interface AuthApi {
  user: Me | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  finish: (user: Me) => void;
  logout: () => Promise<void>;
  isStaff: boolean;
}

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [loading, setLoading] = useState(!DEMO && !!tokens.access);

  useEffect(() => {
    whenSignedOut(() => setUser(null));
    if (DEMO || !tokens.access) return;
    api.me().then(setUser).catch(() => tokens.set(null, null)).finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login(email, password);
    if ('accessToken' in result) setUser(result.user);
    return result;
  }, []);

  const logout = useCallback(async () => {
    await api.logout().catch(() => undefined);
    setUser(null);
  }, []);

  const value = useMemo<AuthApi>(
    () => ({ user, loading, login, finish: setUser, logout, isStaff: !!user && user.role !== 'customer' }),
    [user, loading, login, logout],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthApi {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
