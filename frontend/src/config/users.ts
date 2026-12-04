import type { ModuleKey } from '../types';
import type { AccessLevel, ModuleAccess } from './currentUser';
import { MODULE_LIST } from './modules';

/** Choices for each workstream row in the user drawer. '' = no access. */
export const ROLE_OPTIONS = [
  { value: '', label: 'No access' },
  { value: 'Viewer', label: 'Viewer' },
  { value: 'Editor', label: 'Editor' },
];

export const ROLE_HINTS = {
  Editor: 'View, edit, bulk edit, import and export',
  Viewer: 'View and export only',
  None: 'Locked in their sidebar',
};

/** Mirrors permissionsFor() in backend/src/services/userStore.ts — used for the preview only. */
export function permissionsFor(accessLevel: AccessLevel, moduleAccess: ModuleAccess): string[] {
  if (accessLevel === 'Administrator') {
    return ['View all workstreams', 'Edit records', 'Bulk edit', 'Import data', 'Export data', 'View dashboard', 'View audit logs', 'Reset sample data', 'Manage settings', 'Manage users'];
  }
  const mods = MODULE_LIST.filter((m) => moduleAccess[m.key]);
  if (!mods.length) return [];
  return [...mods.map((m) => (moduleAccess[m.key] === 'Editor' ? `Edit & import ${m.title}` : `View ${m.title}`)), 'Export data', 'View dashboards'];
}

/** Summary level for a non-admin: Editor if they can edit any workstream, else Viewer. */
export const summaryLevel = (moduleAccess: ModuleAccess): AccessLevel =>
  Object.values(moduleAccess).includes('Editor') ? 'Editor' : 'Viewer';

/** "Contract · Editor, Vendor · Viewer" (or "All workstreams" for administrators). */
export function accessLabel(u: { accessLevel: AccessLevel; moduleAccess: ModuleAccess }): string {
  if (u.accessLevel === 'Administrator') return 'All workstreams';
  return MODULE_LIST.filter((m) => u.moduleAccess[m.key]).map((m) => `${m.title} · ${u.moduleAccess[m.key]}`).join(', ');
}

export const moduleKeysOf = (access: ModuleAccess): ModuleKey[] => MODULE_LIST.filter((m) => access[m.key]).map((m) => m.key);

/** 2–32 characters: letters, numbers and . _ - & @, starting with a letter or number. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._&@-]{1,31}$/i;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Users who haven't signed in for this many days count as inactive. */
export const INACTIVE_DAYS = 30;
