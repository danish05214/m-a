import { BadgeCheck, Briefcase, Building2, ChevronDown, Clock, IdCard, LogOut, Mail, MapPin, ShieldCheck, UserCog, Workflow } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth, useCurrentUser } from '../../context/AuthContext';
import { MODULE_LIST } from '../../config/modules';
import { useToast } from '../../context/ToastContext';
import { cn, initials, relativeTime } from '../../utils/format';

/** Avatar button in the top bar that opens the signed-in user's profile card. */
export function UserMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const user = useCurrentUser();
  const [signingOut, setSigningOut] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      toast('Couldn’t sign out. Please try again.', 'error');
      setSigningOut(false);
    }
  };
  const WorkstreamIcon = MODULE_LIST.find((m) => m.title === user.workstream)?.icon ?? Workflow;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !rootRef.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const details = [
    { icon: Building2, label: 'Department', value: user.department },
    { icon: ShieldCheck, label: 'Access level', value: user.accessLevel },
    { icon: IdCard, label: 'Employee ID', value: user.employeeId },
    { icon: MapPin, label: 'Location', value: user.location },
    { icon: Clock, label: 'Last sign-in', value: relativeTime(user.lastLogin) },
  ];

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn('flex items-center gap-2.5 rounded-xl py-1 pr-2 pl-1 transition-colors hover:bg-slate-100', open && 'bg-slate-100')}
      >
        <span className="grid size-8 place-items-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700 ring-2 ring-white">{initials(user.name)}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block text-sm font-medium text-slate-800">{user.name}</span>
          <span className="block text-xs text-slate-500">{user.designation}</span>
        </span>
        <ChevronDown className={cn('hidden size-4 text-slate-400 transition-transform duration-200 sm:block', open && 'rotate-180')} />
      </button>

      {open && (
        <div role="dialog" aria-label="User profile" className="animate-dropdown-down absolute top-full right-0 z-40 mt-2 w-80 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10">
          {/* Header */}
          <div className="relative bg-linear-to-br from-brand-700 to-brand-950 px-5 pt-5 pb-4 text-white">
            <div className="absolute -top-10 -right-10 size-32 rounded-full bg-brand-400/25 blur-2xl" />
            <div className="relative flex items-center gap-3.5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/15 text-lg font-semibold ring-1 ring-white/25">{initials(user.name)}</span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate font-semibold">
                  {user.name} <BadgeCheck className="size-4 shrink-0 text-brand-200" aria-label="Verified" />
                </p>
                <p className="flex items-center gap-1.5 text-sm text-brand-100"><Briefcase className="size-3.5" /> {user.designation}</p>
                <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-brand-200"><Mail className="size-3.5 shrink-0" /> {user.email}</p>
              </div>
            </div>
          </div>

          {/* Workstream */}
          <div className="border-b border-slate-100 px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Workstream</p>
            <div className="mt-2 flex items-center gap-3 rounded-xl bg-brand-50 px-3 py-2.5 ring-1 ring-brand-100">
              <span className="grid size-9 place-items-center rounded-lg bg-brand-600 text-white"><WorkstreamIcon className="size-4" /></span>
              <div className="leading-tight">
                <p className="text-sm font-semibold text-brand-900">{user.workstream}</p>
                <p className="text-xs text-brand-700">Primary workstream</p>
              </div>
            </div>
          </div>

          {/* Details */}
          <dl className="space-y-2.5 px-5 py-4 text-sm">
            {details.map((d) => (
              <div key={d.label} className="flex items-center gap-3">
                <d.icon className="size-4 shrink-0 text-slate-400" />
                <dt className="w-24 shrink-0 text-slate-500">{d.label}</dt>
                <dd className="truncate font-medium text-slate-800">{d.value}</dd>
              </div>
            ))}
          </dl>

          {/* Permissions */}
          <div className="border-t border-slate-100 px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Permissions</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {user.permissions.map((p) => (
                <span key={p} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600">{p}</span>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-100 p-2">
            {user.accessLevel === 'Administrator' && (
              <Link
                to="/users"
                onClick={() => setOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-brand-50 hover:text-brand-800"
              >
                <UserCog className="size-4" /> Manage users
              </Link>
            )}
            <button
              onClick={signOut}
              disabled={signingOut}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="size-4" /> {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
