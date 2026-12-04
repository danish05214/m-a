import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import type { UserProfile } from '../config/currentUser';
import { ApiError, authApi, SESSION_EXPIRED_EVENT } from '../services/authApi';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthValue {
  status: AuthStatus;
  user: UserProfile | null;
  /** True when the user was signed out because their session ended (shown on the sign-in page). */
  expired: boolean;
  login: (username: string, password: string) => Promise<UserProfile>;
  /** Single sign-on. In demo mode the backend signs in the Administrator account. */
  loginWithSso: () => Promise<UserProfile>;
  /** Re-reads the signed-in user's profile (e.g. after an admin edits their own account). */
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [expired, setExpired] = useState(false);

  // Any API call that finds the session gone signs the user out locally; RequireAuth then shows the sign-in page.
  useEffect(() => {
    const onExpired = () => {
      setUser((u) => {
        if (u) setExpired(true);
        return null;
      });
      setStatus('anonymous');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // Restore an existing session (httpOnly cookie) on first load.
  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((u) => !cancelled && (setUser(u), setStatus('authenticated')))
      .catch((e: unknown) => {
        if (cancelled) return;
        if (!(e instanceof ApiError) || e.status !== 401) console.warn('Session check failed:', e);
        setStatus('anonymous');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const u = await authApi.login(username, password);
    setExpired(false);
    setUser(u);
    setStatus('authenticated');
    return u;
  }, []);

  const loginWithSso = useCallback(async () => {
    const u = await authApi.sso();
    setExpired(false);
    setUser(u);
    setStatus('authenticated');
    return u;
  }, []);

  const refresh = useCallback(async () => {
    try {
      setUser(await authApi.me());
    } catch {
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setStatus('anonymous');
    }
  }, []);

  const value = useMemo(() => ({ status, user, expired, login, loginWithSso, refresh, logout }), [status, user, expired, login, loginWithSso, refresh, logout]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** The signed-in user. Only use below <RequireAuth>. */
export function useCurrentUser(): UserProfile {
  const { user } = useAuth();
  if (!user) throw new Error('useCurrentUser must be used inside <RequireAuth>');
  return user;
}

/** Route guard: renders child routes when signed in, otherwise redirects to /login. */
export function RequireAuth() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div role="status" aria-live="polite" className="grid min-h-screen place-items-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <span className="grid size-11 animate-pulse place-items-center rounded-xl bg-linear-to-br from-brand-400 to-brand-600 text-sm font-bold text-white shadow-lg shadow-brand-900/20">SA</span>
          <span className="text-sm text-slate-500">Checking your session…</span>
        </div>
      </div>
    );
  }
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
