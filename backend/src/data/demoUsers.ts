import type { ModuleKey, UserFields, Workstream } from '../types.js';

/** Every module (page with a table) in the app. */
export const ALL_MODULES: ModuleKey[] = ['vendor', 'contract', 'it', 'fpa'];

export const MODULE_TITLES: Record<ModuleKey, Exclude<Workstream, 'PMO'>> = {
  vendor: 'Vendor',
  contract: 'Contract',
  it: 'IT',
  fpa: 'FP&A',
};

/** Every permission in the app. Administrators always get the full list. */
export const ALL_PERMISSIONS = [
  'View all workstreams',
  'Edit records',
  'Bulk edit',
  'Import data',
  'Export data',
  'View dashboard',
  'View audit logs',
  'Reset sample data',
  'Manage settings',
  'Manage users',
];

/** Account used by "Continue with SSO" in demo mode. */
export const SSO_DEMO_USERNAME = 'admin';

type DemoUser = UserFields & { username: string; password: string };

const workstreamUser = (username: string, name: string, module: ModuleKey, department: string, employeeId: string): DemoUser => ({
  username,
  password: username,
  name,
  designation: `${MODULE_TITLES[module]} Workstream Lead`,
  department,
  accessLevel: 'Editor',
  email: `${username.replace('&', '')}@example.com`,
  employeeId,
  location: 'Columbus, OH',
  moduleAccess: { [module]: 'Editor' },
  modules: [module],
});

/**
 * Sample accounts, written to the user store the first time the server starts in development.
 * The password is the same as the user name. Never used when demo accounts are switched off.
 */
export const DEMO_USERS: DemoUser[] = [
  {
    username: 'admin',
    password: 'admin',
    name: 'Admin User',
    designation: 'Integration Lead',
    department: 'M&A Integration Office',
    accessLevel: 'Administrator',
    email: 'admin@example.com',
    employeeId: 'EMP-10001',
    location: 'Columbus, OH',
    moduleAccess: { vendor: 'Editor', contract: 'Editor', it: 'Editor', fpa: 'Editor' },
    modules: ALL_MODULES,
  },
  workstreamUser('vendor', 'Vendor User', 'vendor', 'Procurement', 'EMP-10101'),
  workstreamUser('contract', 'Contract User', 'contract', 'Legal & Procurement', 'EMP-10201'),
  workstreamUser('it', 'IT User', 'it', 'Information Technology', 'EMP-10301'),
  workstreamUser('fp&a', 'FP&A User', 'fpa', 'Finance', 'EMP-10401'),
];
