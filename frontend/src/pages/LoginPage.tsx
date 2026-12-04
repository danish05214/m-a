import { ArrowRight, CircleAlert, Eye, EyeOff, FileSpreadsheet, History, KeyRound, Layers, Lock, ShieldCheck, Sparkles, User, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Spinner } from '../components/ui/Skeleton';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/authApi';
import { cn } from '../utils/format';

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Layers, title: 'Unified workstreams', text: 'Vendor, contract, IT and FP&A records in one place' },
  { icon: FileSpreadsheet, title: 'Bulk edit & import', text: 'CSV import with preview and validation before it lands' },
  { icon: History, title: 'Full audit trail', text: 'Field-level before → after history for every change' },
];

const TRUST = ['Role-based access', 'Field-level audit', 'CSV import & export'];

export function LoginPage() {
  const { status, expired, login, loginWithSso } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState<'password' | 'sso' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Sign in · SOT - ALIGN';
  }, []);

  if (status === 'authenticated') return <Navigate to="/" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Enter your user name and password.');
      return;
    }
    setSubmitting('password');
    setError(null);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true }); // always land on Home
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign-in failed. Please try again.');
      setPassword('');
      passwordRef.current?.focus();
    } finally {
      setSubmitting(null);
    }
  };

  const onSso = async () => {
    setSubmitting('sso');
    setError(null);
    try {
      await loginWithSso();
      navigate('/', { replace: true }); // always land on Home
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Single sign-on failed. Please try again.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-[1.05fr_1fr]">
      {/* ── Brand panel ─────────────────────────────────────────── */}
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-brand-800 via-brand-900 to-brand-950 px-14 py-12 text-white lg:flex lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 size-[34rem] rounded-full border-[56px] border-white/[0.04]" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-44 -left-32 size-[26rem] rounded-full border-[44px] border-white/[0.04]" />
        <div aria-hidden="true" className="pointer-events-none absolute top-1/3 -right-24 size-80 rounded-full bg-brand-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-10 left-1/4 size-72 rounded-full bg-fuchsia-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3.5">
          <span className="grid size-12 place-items-center rounded-xl bg-white text-base font-bold text-brand-700 shadow-lg shadow-black/20">SA</span>
          <div className="leading-tight">
            <p className="text-xl font-semibold tracking-tight">SOT - ALIGN</p>
            <p className="text-xs font-semibold tracking-[0.18em] text-brand-200 uppercase">M&amp;A Integration Hub</p>
          </div>
        </div>

        <div className="relative my-auto max-w-2xl py-12">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-brand-100 ring-1 ring-white/15">
            <Sparkles className="size-3.5" /> Built for M&amp;A integration teams
          </p>
          <h1 className="mt-6 text-5xl leading-[1.05] font-bold tracking-tight text-balance xl:text-6xl">
            Integration data, aligned and audit-ready.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-brand-100/90">
            One source of truth for vendor, contract, IT and FP&amp;A data across both companies — with every change tracked from day one to close.
          </p>

          <ul className="mt-10 grid grid-cols-3 gap-3">
            {FEATURES.map((f) => (
              <li key={f.title} className="rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur-sm">
                <span className="grid size-9 place-items-center rounded-lg bg-white text-brand-700"><f.icon className="size-[18px]" /></span>
                <p className="mt-3 text-sm font-semibold">{f.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-brand-200">{f.text}</p>
              </li>
            ))}
          </ul>
        </div>

        <ul className="relative flex flex-wrap gap-x-6 gap-y-2 text-xs text-brand-200">
          {TRUST.map((t) => (
            <li key={t} className="flex items-center gap-1.5"><ShieldCheck className="size-3.5 text-brand-300" /> {t}</li>
          ))}
        </ul>
      </aside>

      {/* ── Sign-in form ────────────────────────────────────────── */}
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="animate-page-in w-full max-w-md">
          {/* Compact brand for small screens */}
          <div className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="grid size-10 place-items-center rounded-xl bg-linear-to-br from-brand-400 to-brand-600 text-sm font-bold text-white shadow-lg shadow-brand-900/20">SA</span>
            <div className="leading-tight">
              <p className="font-semibold tracking-tight text-slate-900">SOT - ALIGN</p>
              <p className="text-[11px] text-slate-500">M&amp;A Integration Hub</p>
            </div>
          </div>

          <p className="text-xs font-semibold tracking-[0.18em] text-brand-600 uppercase">Welcome back</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Sign in to SOT - ALIGN</h2>
          <p className="mt-2 text-slate-500">Use your organization credentials to continue.</p>

          <form onSubmit={onSubmit} noValidate className="mt-8 space-y-5">
            {expired && !error && (
              <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                Your session has ended. Please sign in again.
              </div>
            )}
            {error && (
              <div role="alert" className="animate-fade-in flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
                <CircleAlert className="mt-0.5 size-4 shrink-0" /> {error}
              </div>
            )}

            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-slate-800">User name</label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-slate-400" />
                <input
                  id="username"
                  name="username"
                  autoComplete="username"
                  autoFocus
                  spellCheck={false}
                  placeholder="e.g. vendor"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-invalid={!!error || undefined}
                  className="input h-12 rounded-xl pl-11 text-[15px]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-800">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-slate-400" />
                <input
                  ref={passwordRef}
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={!!error || undefined}
                  className="input h-12 rounded-xl pr-12 pl-11 text-[15px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting !== null}
              aria-busy={submitting === 'password' || undefined}
              className={cn(
                'group flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 text-[15px] font-semibold text-white shadow-md shadow-brand-900/20 transition-colors',
                'hover:bg-brand-700 active:bg-brand-800 disabled:cursor-default disabled:opacity-80',
              )}
            >
              {submitting === 'password' ? <><Spinner /> Signing in…</> : <>Sign in securely <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>}
            </button>
          </form>

          <div className="my-6 flex items-center gap-4 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={onSso}
            disabled={submitting !== null}
            aria-busy={submitting === 'sso' || undefined}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white text-[15px] font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 disabled:cursor-default disabled:opacity-70"
          >
            {submitting === 'sso' ? <><Spinner /> Signing in…</> : <><KeyRound className="size-[18px] text-slate-500" /> Continue with SSO</>}
          </button>

          {import.meta.env.DEV && (
            <div className="mt-6 rounded-xl border border-amber-200/70 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-800">
              Demo sign-in: <code className="font-mono text-[13px] font-semibold">admin</code>, <code className="font-mono text-[13px] font-semibold">vendor</code>,{' '}
              <code className="font-mono text-[13px] font-semibold">contract</code>, <code className="font-mono text-[13px] font-semibold">it</code> or{' '}
              <code className="font-mono text-[13px] font-semibold">fp&amp;a</code> — the password is the same as the user name. <strong className="font-semibold">Continue with SSO</strong> signs in as admin. Not for production use.
            </div>
          )}

          <p className="mt-10 text-center text-xs text-slate-400">Access is restricted to authorized integration team members. Activity is logged.</p>
        </div>
      </main>
    </div>
  );
}
