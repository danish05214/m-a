import { CircleAlert, History, KeyRound, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { ManagedUser, ModuleAccess, ModuleRole, UserFields } from '../../config/currentUser';
import { MODULE_LIST } from '../../config/modules';
import { EMAIL_PATTERN, permissionsFor, ROLE_HINTS, ROLE_OPTIONS, summaryLevel, USERNAME_PATTERN } from '../../config/users';
import { ApiError } from '../../services/authApi';
import type { AuditLog, ModuleKey } from '../../types';
import { cn, formatTimestamp, initials, relativeTime } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Overlay } from '../ui/Overlay';
import { Select } from '../ui/Select';

interface Form {
  username: string;
  name: string;
  email: string;
  designation: string;
  department: string;
  employeeId: string;
  location: string;
  isAdmin: boolean;
  /** Access per workstream for non-administrators. */
  moduleAccess: ModuleAccess;
}
type Errors = Partial<Record<keyof Form | 'modules' | 'form', string>>;

const ALL_EDITOR: ModuleAccess = Object.fromEntries(MODULE_LIST.map((m) => [m.key, 'Editor' as ModuleRole]));
/** Same keys in sidebar order, so before/after comparisons are reliable. */
const ordered = (a: ModuleAccess): ModuleAccess => Object.fromEntries(MODULE_LIST.filter((m) => a[m.key]).map((m) => [m.key, a[m.key]]));

const emptyForm = (): Form => ({
  username: '', name: '', email: '', designation: '', department: '', employeeId: '', location: '', isAdmin: false, moduleAccess: {},
});

const fromUser = (u: ManagedUser): Form => ({
  username: u.username, name: u.name, email: u.email, designation: u.designation, department: u.department,
  employeeId: u.employeeId, location: u.location, isAdmin: u.accessLevel === 'Administrator', moduleAccess: { ...u.moduleAccess },
});

interface Props {
  mode: 'create' | 'edit';
  user?: ManagedUser;
  /** The signed-in administrator. They can't change their own access level or disable themself. */
  currentUsername: string;
  activity: AuditLog[];
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  /** Create or update; resolve when saved, throw ApiError to show the message in the drawer. */
  onSave: (form: { username: string }, changes: Partial<UserFields>) => Promise<void>;
  onResetPassword: (user: ManagedUser) => Promise<void>;
  onToggleStatus: (user: ManagedUser) => Promise<void>;
}

/** Add / edit a user: profile, access, permissions preview, account actions and recent activity. */
export function UserDrawer({ mode, user, currentUsername, activity, open, onClose, onExited, onSave, onResetPassword, onToggleStatus }: Props) {
  const [form, setForm] = useState<Form>(() => (user ? fromUser(user) : emptyForm()));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState<'save' | 'reset' | 'status' | null>(null);
  const isSelf = user?.username === currentUsername;
  const isAdmin = form.isAdmin;
  /** What the user will actually get (administrators: Editor everywhere). */
  const effective = isAdmin ? ALL_EDITOR : ordered(form.moduleAccess);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, modules: undefined, form: undefined }));
  };
  const setRole = (key: ModuleKey, role: string) => {
    const next = { ...form.moduleAccess };
    if (role === 'Editor' || role === 'Viewer') next[key] = role;
    else delete next[key];
    set('moduleAccess', next);
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (mode === 'create' && !USERNAME_PATTERN.test(form.username.trim())) {
      e.username = '2–32 characters: letters, numbers and . _ - & @, starting with a letter or number.';
    }
    if (!form.name.trim()) e.name = 'Enter a name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) e.email = 'Enter a valid email address.';
    if (!isAdmin && Object.keys(effective).length === 0) e.modules = 'Give access to at least one workstream.';
    return e;
  };

  /** Only the fields that changed (edit) or every field (create). `modules` is derived on the server. */
  const changes = (): Partial<UserFields> => {
    const trimmed: Omit<UserFields, 'modules'> = {
      name: form.name.trim(), email: form.email.trim().toLowerCase(), designation: form.designation.trim(), department: form.department.trim(),
      employeeId: form.employeeId.trim(), location: form.location.trim(),
      accessLevel: isAdmin ? 'Administrator' : summaryLevel(effective),
      moduleAccess: effective,
    };
    if (!user) return trimmed;
    const before: Omit<UserFields, 'modules'> = { ...user, moduleAccess: ordered(user.moduleAccess) };
    const out: Partial<UserFields> = {};
    for (const k of Object.keys(trimmed) as (keyof typeof trimmed)[]) {
      if (JSON.stringify(trimmed[k]) !== JSON.stringify(before[k])) (out as Record<string, unknown>)[k] = trimmed[k];
    }
    return out;
  };

  const save = async () => {
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    setBusy('save');
    try {
      await onSave({ ...form, username: form.username.trim() }, changes());
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Couldn’t save. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  const run = async (kind: 'reset' | 'status', fn: () => Promise<void>) => {
    setBusy(kind);
    setErrors({});
    try {
      await fn();
    } catch (err) {
      setErrors({ form: err instanceof ApiError ? err.message : 'Something went wrong. Please try again.' });
    } finally {
      setBusy(null);
    }
  };

  const field = (key: 'name' | 'email' | 'designation' | 'department' | 'employeeId' | 'location', label: string, opts: { required?: boolean; type?: string; placeholder?: string } = {}) => (
    <Field label={label} htmlFor={`u-${key}`} required={opts.required} error={errors[key]}>
      <input
        id={`u-${key}`}
        type={opts.type ?? 'text'}
        className="input"
        value={form[key]}
        placeholder={opts.placeholder}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={!!errors[key] || undefined}
        maxLength={key === 'email' ? 254 : 80}
      />
    </Field>
  );

  return (
    <Overlay
      variant="drawer"
      size="lg"
      open={open}
      onClose={() => !busy && onClose()}
      onExited={onExited}
      title={mode === 'create' ? 'Add user' : user!.name}
      description={mode === 'create' ? 'A temporary password is generated when you create the user.' : `@${user!.username}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={!!busy}>Cancel</Button>
          <Button onClick={save} loading={busy === 'save'} disabled={!!busy && busy !== 'save'}>{mode === 'create' ? 'Create user' : 'Save changes'}</Button>
        </>
      }
    >
      <div className="space-y-7">
        {errors.form && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
            <CircleAlert className="mt-0.5 size-4 shrink-0" /> {errors.form}
          </div>
        )}

        {/* Profile */}
        <Section title="Profile">
          <div className="grid gap-4 sm:grid-cols-2">
            {field('name', 'Full name', { required: true, placeholder: 'e.g. Elena Morris' })}
            <Field label="User name" htmlFor="u-username" required={mode === 'create'} error={errors.username}
              hint={mode === 'edit' ? 'User names can’t be changed.' : undefined}>
              <input
                id="u-username"
                className="input font-mono"
                value={form.username}
                disabled={mode === 'edit'}
                placeholder="e.g. elena.morris"
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => set('username', e.target.value)}
                aria-invalid={!!errors.username || undefined}
                maxLength={32}
              />
            </Field>
            {field('email', 'Email', { required: true, type: 'email', placeholder: 'name@company.com' })}
            {field('department', 'Department', { placeholder: 'e.g. Finance' })}
            {field('designation', 'Designation', { placeholder: 'e.g. Contract Analyst' })}
            {field('employeeId', 'Employee ID', { placeholder: 'e.g. EMP-10427' })}
            {field('location', 'Location', { placeholder: 'e.g. Columbus, OH' })}
          </div>
        </Section>

        {/* Access */}
        <Section title="Access">
          {/* Administrator switch */}
          <label
            className={cn(
              'flex items-start gap-3 rounded-xl border px-4 py-3 transition-colors',
              isAdmin ? 'border-brand-300 bg-brand-50/60' : 'border-slate-200',
              isSelf ? 'cursor-default' : 'cursor-pointer hover:bg-slate-50',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900">Administrator</span>
              <span className="block text-xs text-slate-500">
                {isSelf ? 'You can’t change your own administrator access.' : 'Full access to every workstream, Audit Logs, User Management and settings.'}
              </span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={isAdmin}
              disabled={isSelf}
              onChange={(e) => set('isAdmin', e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={cn(
                'relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500',
                isAdmin ? 'bg-brand-600' : 'bg-slate-300',
                isSelf && 'opacity-50',
              )}
            >
              <span className={cn('absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform', isAdmin && 'translate-x-5')} />
            </span>
          </label>

          {/* One access level per workstream */}
          <fieldset className="mt-4">
            <legend className="mb-1.5 text-sm font-medium text-slate-700">
              Workstream access {!isAdmin && <span className="text-red-500">*</span>}
            </legend>
            <div className={cn('divide-y divide-slate-100 rounded-xl border', errors.modules ? 'border-red-300' : 'border-slate-200', isAdmin && 'bg-slate-50')}>
              {MODULE_LIST.map((m) => {
                const role = effective[m.key];
                return (
                  <div key={m.key} className="flex items-center gap-3 px-3 py-2.5">
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', role ? 'bg-brand-50 text-brand-600' : 'bg-slate-100 text-slate-400')}>
                      <m.icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn('block text-sm font-medium', role ? 'text-slate-900' : 'text-slate-500')}>{m.title}</span>
                      <span className="block text-xs text-slate-500">{role ? ROLE_HINTS[role] : ROLE_HINTS.None}</span>
                    </span>
                    <div className="w-36 shrink-0">
                      <Select
                        size="sm"
                        value={role ?? ''}
                        onChange={(v) => setRole(m.key, v)}
                        options={ROLE_OPTIONS}
                        disabled={isAdmin}
                        aria-label={`${m.title} access`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <p className={cn('mt-1.5 text-xs', errors.modules ? 'text-red-600' : 'text-slate-500')}>
              {errors.modules ?? (isAdmin ? 'Administrators are Editors in every workstream.' : 'Workstreams with no access appear locked in the user’s sidebar.')}
            </p>
          </fieldset>

          <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 ring-1 ring-slate-200/70">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <ShieldCheck className="size-3.5" /> Permissions preview
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {permissionsFor(isAdmin ? 'Administrator' : summaryLevel(effective), effective).map((p) => (
                <span key={p} className="rounded-md bg-white px-2 py-0.5 text-xs text-slate-600 ring-1 ring-slate-200">{p}</span>
              ))}
            </div>
          </div>
        </Section>

        {mode === 'edit' && user && (
          <>
            {/* Account */}
            <Section title="Account">
              <dl className="grid grid-cols-[120px_1fr] gap-y-2 text-sm">
                <dt className="text-slate-500">Status</dt>
                <dd><Badge value={user.status} /></dd>
                <dt className="text-slate-500">Last sign-in</dt>
                <dd className="text-slate-800">{user.lastLogin ? <span title={formatTimestamp(user.lastLogin)}>{relativeTime(user.lastLogin)}</span> : 'Never'}</dd>
                <dt className="text-slate-500">Created</dt>
                <dd className="text-slate-800">{formatTimestamp(user.createdAt)} · {user.createdBy}</dd>
                <dt className="text-slate-500">Last updated</dt>
                <dd className="text-slate-800">{formatTimestamp(user.updatedAt)} · {user.updatedBy}</dd>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => run('reset', () => onResetPassword(user))} loading={busy === 'reset'} disabled={!!busy && busy !== 'reset'}>
                  <KeyRound /> Reset password
                </Button>
                {user.status === 'Active' ? (
                  <Button
                    variant="secondary"
                    className="text-red-700 hover:bg-red-50 hover:text-red-800"
                    onClick={() => run('status', () => onToggleStatus(user))}
                    loading={busy === 'status'}
                    disabled={isSelf || (!!busy && busy !== 'status')}
                    title={isSelf ? 'You can’t disable your own account.' : undefined}
                  >
                    <UserX /> Disable account
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => run('status', () => onToggleStatus(user))} loading={busy === 'status'} disabled={!!busy && busy !== 'status'}>
                    <UserCheck /> Enable account
                  </Button>
                )}
              </div>
              {user.status === 'Disabled' && <p className="mt-2 text-xs text-slate-500">Disabled users can’t sign in. Their history stays in Audit Logs.</p>}
            </Section>

            {/* Activity */}
            <Section
              title="Recent activity"
              action={<Link to="/audit-logs" className="text-xs font-medium text-brand-700 hover:underline">Open Audit Logs</Link>}
            >
              {activity.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                  <History className="mx-auto mb-1.5 size-5 text-slate-300" /> No recorded activity yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {activity.slice(0, 5).map((l) => (
                    <li key={l.id} className="flex gap-3 px-4 py-3">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{initials(l.user)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-700">{l.action} in <span className="font-medium">{l.module}</span>
                          {l.recordId !== '—' && <span className="ml-1 font-mono text-xs text-brand-700">{l.recordId}</span>}</p>
                        <p className="truncate text-xs text-slate-500" title={l.details}>{l.details}</p>
                      </div>
                      <time className="shrink-0 text-xs text-slate-400" dateTime={l.timestamp}>{relativeTime(l.timestamp)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          </>
        )}
      </div>
    </Overlay>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Field({ label, htmlFor, required, error, hint, children }: { label: string; htmlFor: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
      {(error || hint) && <p className={cn('mt-1 text-xs', error ? 'text-red-600' : 'text-slate-500')}>{error ?? hint}</p>}
    </div>
  );
}
