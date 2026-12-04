import { CircleAlert, Download, RefreshCw, UserCog, UserPlus, UserX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DataTable } from '../components/data/DataTable';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Select } from '../components/ui/Select';
import { ModulePageSkeleton } from '../components/ui/Skeleton';
import { StatCard } from '../components/ui/StatCard';
import { TempPasswordDialog } from '../components/users/TempPasswordDialog';
import { UserDrawer } from '../components/users/UserDrawer';
import type { ManagedUser, ModuleRole, UserFields } from '../config/currentUser';
import { MODULE_LIST, MODULES, USER_COLUMNS } from '../config/modules';
import { accessLabel, INACTIVE_DAYS } from '../config/users';
import { useAuth, useCurrentUser } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useVisibleColumns } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../services/authApi';
import { usersApi } from '../services/usersApi';
import type { ModuleKey, Row } from '../types';
import { downloadText, toCSV } from '../utils/csv';
import { cn, formatTimestamp, initials, relativeTime } from '../utils/format';

/** "Contract · Editor, Vendor · Viewer" or "All workstreams". */
const workstreamLabel = (u: Pick<ManagedUser, 'accessLevel' | 'moduleAccess'>) => accessLabel(u);

const FIELD_LABELS: Record<keyof UserFields, string> = {
  name: 'Name', email: 'Email', designation: 'Designation', department: 'Department', employeeId: 'Employee ID',
  location: 'Location', accessLevel: 'Access level', modules: 'Workstreams', moduleAccess: 'Workstream access',
};

type DrawerState = { open: boolean; key: number; mode: 'create' | 'edit'; username?: string };
type PasswordState = { open: boolean; name: string; username: string; password: string; reason: 'created' | 'reset' };

/** Admin-only: manage who can sign in and what they can open. */
export function UsersPage() {
  const me = useCurrentUser();
  const { refresh } = useAuth();
  const { logs, logEvent } = useData();
  const toast = useToast();
  const columns = useVisibleColumns('users', USER_COLUMNS);

  const [users, setUsers] = useState<ManagedUser[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [workstream, setWorkstream] = useState<ModuleKey | 'all'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [password, setPassword] = useState<PasswordState | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setUsers(await usersApi.list());
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Couldn’t load users.');
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const replace = (u: ManagedUser) => setUsers((list) => (list ?? []).map((x) => (x.username === u.username ? u : x)));
  const afterSelfChange = (u: ManagedUser) => u.username === me.username && void refresh();

  const rows: Row[] = useMemo(
    () =>
      (users ?? [])
        .filter((u) => workstream === 'all' || u.accessLevel === 'Administrator' || u.modules.includes(workstream))
        .map((u) => ({
          username: u.username, name: u.name, email: u.email, accessLevel: u.accessLevel, workstreams: workstreamLabel(u), status: u.status,
          lastLogin: u.lastLogin ?? '', department: u.department, designation: u.designation, employeeId: u.employeeId, location: u.location,
          createdAt: u.createdAt, createdBy: u.createdBy,
        })),
    [users, workstream],
  );

  if (loadError) {
    return (
      <>
        <PageHeader icon={UserCog} title="User Management" description="Manage who can sign in and what they can open" />
        <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
          <CircleAlert className="size-8 text-red-500" />
          <p className="text-slate-700">{loadError}</p>
          <Button variant="secondary" onClick={load}><RefreshCw /> Try again</Button>
        </div>
      </>
    );
  }
  if (!users) return <ModulePageSkeleton />;

  /* ── Stats ── */
  const cutoff = Date.now() - INACTIVE_DAYS * 86400000;
  const active = users.filter((u) => u.status === 'Active');
  const inactive = active.filter((u) => !u.lastLogin || new Date(u.lastLogin).getTime() < cutoff);

  /* ── Actions ── */
  const editing = drawer?.username ? users.find((u) => u.username === drawer.username) : undefined;
  const closeDrawer = () => setDrawer((d) => (d ? { ...d, open: false } : d));

  const save = async (form: { username: string }, changes: Partial<UserFields>) => {
    if (drawer?.mode === 'create') {
      const { user, temporaryPassword } = await usersApi.create({ ...(changes as UserFields), username: form.username });
      setUsers((list) => [...(list ?? []), user].sort((a, b) => a.name.localeCompare(b.name)));
      logEvent('Users', 'Create', user.username, `Created ${user.name} — ${user.accessLevel}, ${workstreamLabel(user)}`);
      closeDrawer();
      setPassword({ open: true, name: user.name, username: user.username, password: temporaryPassword, reason: 'created' });
      return;
    }
    if (!editing) return;
    if (Object.keys(changes).length === 0) {
      toast('No changes to save.');
      closeDrawer();
      return;
    }
    const updated = await usersApi.update(editing.username, changes);
    const details = (Object.keys(changes) as (keyof UserFields)[])
      .map((k) => {
        const show = (u: ManagedUser) => (k === 'modules' || k === 'moduleAccess' ? workstreamLabel(u) : String(u[k] ?? ''));
        return `${FIELD_LABELS[k]}: "${show(editing)}" → "${show(updated)}"`;
      })
      .join('; ');
    replace(updated);
    afterSelfChange(updated);
    logEvent('Users', 'Update', updated.username, details);
    toast(`Saved changes to ${updated.name}.`);
    closeDrawer();
  };

  const toggleStatus = async (u: ManagedUser) => {
    const disabling = u.status === 'Active';
    if (disabling && !window.confirm(`Disable ${u.name}? They will be signed out and won’t be able to sign in until re-enabled.`)) return;
    const updated = await usersApi.update(u.username, { status: disabling ? 'Disabled' : 'Active' });
    replace(updated);
    logEvent('Users', disabling ? 'Disable' : 'Enable', u.username, `${disabling ? 'Disabled' : 'Enabled'} ${u.name}`);
    toast(`${u.name} ${disabling ? 'disabled' : 'enabled'}.`);
  };

  const resetPassword = async (u: ManagedUser) => {
    if (!window.confirm(`Reset the password for ${u.name}? Their current password will stop working.`)) return;
    const temporaryPassword = await usersApi.resetPassword(u.username);
    logEvent('Users', 'Password reset', u.username, `Issued a temporary password for ${u.name}`);
    closeDrawer();
    setPassword({ open: true, name: u.name, username: u.username, password: temporaryPassword, reason: 'reset' });
  };

  /** Bulk actions report per-user failures (e.g. the last-admin guard) without stopping the rest. */
  const runBulk = async (label: string, targets: ManagedUser[], fn: (u: ManagedUser) => Promise<ManagedUser | null>) => {
    setBulkBusy(true);
    const results = await Promise.allSettled(targets.map(fn));
    setBulkBusy(false);
    let done = 0;
    const failed: string[] = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value) {
        replace(r.value);
        done++;
      } else if (r.status === 'rejected') failed.push(`${targets[i]!.name}: ${r.reason instanceof ApiError ? r.reason.message : 'failed'}`);
    });
    setSelected(new Set());
    if (done) toast(`${label} — ${done} user(s) updated.`);
    if (failed.length) toast(`Not updated: ${failed.join(' · ')}`, 'error');
    if (!done && !failed.length) toast('Nothing to change for the selected users.');
  };

  const selectedUsers = users.filter((u) => selected.has(u.username));

  /** value = "<workstream>:<Editor|Viewer>" — gives that access to every selected (non-admin) user. */
  const addWorkstream = (value: string) => {
    const [key, role] = value.split(':') as [ModuleKey, ModuleRole];
    void runBulk(`Gave ${MODULES[key].title} · ${role}`, selectedUsers, async (u) => {
      if (u.accessLevel === 'Administrator' || u.moduleAccess[key] === role) return null;
      const updated = await usersApi.update(u.username, { moduleAccess: { ...u.moduleAccess, [key]: role } });
      logEvent('Users', 'Update', u.username, `Workstreams: "${workstreamLabel(u)}" → "${workstreamLabel(updated)}"`);
      return updated;
    });
  };

  const bulkDisable = () => {
    const targets = selectedUsers.filter((u) => u.status === 'Active' && u.username !== me.username);
    if (!targets.length) return toast('No active users selected (you can’t disable yourself).', 'error');
    if (!window.confirm(`Disable ${targets.length} user(s)? They will be signed out and won’t be able to sign in.`)) return;
    void runBulk('Disabled', targets, async (u) => {
      const updated = await usersApi.update(u.username, { status: 'Disabled' });
      logEvent('Users', 'Disable', u.username, `Disabled ${u.name}`);
      return updated;
    });
  };

  const exportCsv = () => {
    downloadText(
      `users-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV([
        ['User name', 'Name', 'Email', 'Access level', 'Workstreams', 'Status', 'Last sign-in (UTC)', 'Department', 'Designation', 'Employee ID', 'Location', 'Created (UTC)', 'Created by'],
        ...users.map((u) => [u.username, u.name, u.email, u.accessLevel, workstreamLabel(u), u.status, u.lastLogin ?? 'Never', u.department, u.designation, u.employeeId, u.location, u.createdAt, u.createdBy]),
      ]),
    );
    toast(`Exported ${users.length} users.`);
  };

  return (
    <>
      <PageHeader
        icon={UserCog}
        title="User Management"
        description="Manage who can sign in and which workstreams they can open"
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv}><Download /> Export CSV</Button>
            <Button onClick={() => setDrawer({ open: true, key: Date.now(), mode: 'create' })}><UserPlus /> Add user</Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard stat={{ label: 'Total users', value: String(users.length), tone: 'brand' }} />
        <StatCard stat={{ label: 'Active', value: String(active.length), hint: `${users.length - active.length} disabled`, tone: 'green' }} />
        <StatCard stat={{ label: 'Administrators', value: String(active.filter((u) => u.accessLevel === 'Administrator').length), hint: 'Active admins', tone: 'blue' }} />
        <StatCard stat={{ label: `Inactive ${INACTIVE_DAYS}+ days`, value: String(inactive.length), hint: `${inactive.filter((u) => !u.lastLogin).length} never signed in`, tone: 'amber' }} />
        <StatCard stat={{ label: 'Disabled', value: String(users.length - active.length), hint: 'Can’t sign in', tone: 'red' }} />
      </div>

      {/* Workstream filter (users can belong to several, so it sits outside the table's single-value filters) */}
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by workstream">
        <span className="mr-1 text-xs font-medium text-slate-500">Workstream</span>
        {[{ key: 'all' as const, title: 'All' }, ...MODULE_LIST].map((m) => (
          <button
            key={m.key}
            onClick={() => setWorkstream(m.key)}
            aria-pressed={workstream === m.key}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors',
              workstream === m.key ? 'bg-brand-600 text-white ring-brand-600' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50',
            )}
          >
            {m.title}
          </button>
        ))}
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        idKey="username"
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        onEditRow={(row) => {
          setDrawer({ open: true, key: Date.now(), mode: 'edit', username: row.username });
          void load(); // refresh last sign-in etc. in the background
        }}
        defaultPageSize={10}
        emptyMessage="No users match your filters."
        bulkActions={
          <>
            <Select
              size="sm"
              value=""
              placeholder="Give workstream access…"
              options={MODULE_LIST.flatMap((m) => [{ value: `${m.key}:Viewer`, label: `${m.title} · Viewer` }, { value: `${m.key}:Editor`, label: `${m.title} · Editor` }])}
              onChange={addWorkstream}
              disabled={bulkBusy}
              aria-label="Give the selected users access to a workstream"
            />
            <Button size="sm" variant="secondary" className="text-red-700 hover:bg-red-50" onClick={bulkDisable} loading={bulkBusy}>
              <UserX /> Disable
            </Button>
          </>
        }
        renderCell={(col, row) => {
          switch (col.key) {
            case 'name':
              return (
                <span className="flex items-center gap-2.5 font-sans text-sm">
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold', row.status === 'Disabled' ? 'bg-slate-100 text-slate-400' : 'bg-brand-100 text-brand-700')}>
                    {initials(row.name!)}
                  </span>
                  <span className={cn('font-medium', row.status === 'Disabled' ? 'text-slate-400' : 'text-slate-900')}>{row.name}</span>
                  {row.username === me.username && <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700 ring-1 ring-brand-100">You</span>}
                </span>
              );
            case 'username':
              return <span className="font-mono text-xs text-slate-600">{row.username}</span>;
            case 'workstreams':
              return row.accessLevel === 'Administrator' ? (
                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 ring-1 ring-brand-100">All workstreams</span>
              ) : (
                <span className="flex flex-wrap gap-1">
                  {row.workstreams!.split(', ').filter(Boolean).map((w) => {
                    const [title, role] = w.split(' · ');
                    return (
                      // Name only; the access level shows on hover and in the user's drawer.
                      <span key={w} title={`${title}: ${role}`} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                        {title}
                      </span>
                    );
                  })}
                </span>
              );
            case 'lastLogin':
              return row.lastLogin ? (
                <span title={formatTimestamp(row.lastLogin)} className="text-slate-700">{relativeTime(row.lastLogin)}</span>
              ) : (
                <span className="text-slate-400 italic">Never</span>
              );
            case 'createdAt':
              return <span className="text-slate-700">{formatTimestamp(row.createdAt!)}</span>;
            case 'accessLevel':
            case 'status':
              return <Badge value={row[col.key]!} />;
            default:
              return undefined;
          }
        }}
      />

      {drawer && (
        <UserDrawer
          key={drawer.key}
          mode={drawer.mode}
          user={editing}
          currentUsername={me.username}
          activity={editing ? logs.filter((l) => l.user === editing.name || (l.module === 'Users' && l.recordId === editing.username)) : []}
          open={drawer.open}
          onClose={closeDrawer}
          onExited={() => setDrawer(null)}
          onSave={save}
          onResetPassword={resetPassword}
          onToggleStatus={toggleStatus}
        />
      )}

      {password && (
        <TempPasswordDialog
          {...password}
          onClose={() => setPassword((p) => (p ? { ...p, open: false } : p))}
          onExited={() => setPassword(null)}
        />
      )}
    </>
  );
}
