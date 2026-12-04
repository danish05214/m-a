import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { ALL_MODULES, ALL_PERMISSIONS, DEMO_USERS, MODULE_TITLES } from '../data/demoUsers.js';
import type { AccessLevel, ManagedUser, ModuleAccess, ModuleKey, ModuleRole, UserFields, UserProfile, UserRecord, Workstream } from '../types.js';

const ALL_EDITOR: ModuleAccess = Object.fromEntries(ALL_MODULES.map((m) => [m, 'Editor' as ModuleRole]));

/**
 * Keeps access fields consistent: administrators edit everything; for everyone else `modules` and the
 * summary `accessLevel` are derived from `moduleAccess`.
 */
export function normalizeAccess<T extends Pick<UserFields, 'accessLevel' | 'moduleAccess' | 'modules'>>(u: T): T {
  if (u.accessLevel === 'Administrator') {
    u.moduleAccess = { ...ALL_EDITOR };
    u.modules = [...ALL_MODULES];
    return u;
  }
  const access: ModuleAccess = {};
  for (const m of ALL_MODULES) {
    const role = u.moduleAccess?.[m];
    if (role === 'Editor' || role === 'Viewer') access[m] = role;
  }
  u.moduleAccess = access;
  u.modules = ALL_MODULES.filter((m) => access[m]);
  u.accessLevel = u.modules.some((m) => access[m] === 'Editor') ? 'Editor' : 'Viewer';
  return u;
}
import { hashPassword, verifyPassword } from './password.js';

/**
 * User store backed by a JSON file (backend/data/users.json by default), so changes made in
 * User Management survive a restart. All access goes through the functions exported here,
 * which makes it straightforward to swap in a real database later.
 */
const users = new Map<string, UserRecord>();
let dummyHash = '';
const storeFile = () => path.resolve(config.dataDir, 'users.json');

// Serialise writes so two quick changes can't interleave.
let writeChain: Promise<void> = Promise.resolve();
function persist(): Promise<void> {
  const snapshot = JSON.stringify({ version: 1, users: [...users.values()] }, null, 2);
  writeChain = writeChain.then(async () => {
    await mkdir(path.dirname(storeFile()), { recursive: true });
    const tmp = `${storeFile()}.tmp`;
    await writeFile(tmp, snapshot, { encoding: 'utf8', mode: 0o600 });
    await rename(tmp, storeFile()); // atomic replace
  });
  return writeChain;
}

export async function initUserStore(): Promise<void> {
  dummyHash = await hashPassword('timing-equaliser');
  try {
    const parsed = JSON.parse(await readFile(storeFile(), 'utf8')) as { users?: UserRecord[] };
    let migrated = 0;
    for (const u of parsed.users ?? []) {
      // Older files had one access level for all workstreams: give each workstream that level.
      if (!u.moduleAccess) {
        const role: ModuleRole = u.accessLevel === 'Viewer' ? 'Viewer' : 'Editor';
        u.moduleAccess = Object.fromEntries((u.modules ?? []).map((m) => [m, role]));
        migrated++;
      }
      users.set(u.username.toLowerCase(), normalizeAccess(u));
    }
    console.log(`[users] Loaded ${users.size} user(s) from ${storeFile()}`);
    if (migrated) {
      await persist();
      console.log(`[users] Converted ${migrated} user(s) to per-workstream access.`);
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }

  if (users.size === 0 && config.demoUsersEnabled) {
    const now = new Date().toISOString();
    for (const { password, ...u } of DEMO_USERS) {
      users.set(u.username, {
        ...u,
        status: 'Active',
        passwordHash: await hashPassword(password),
        lastLogin: null,
        createdAt: now,
        createdBy: 'System',
        updatedAt: now,
        updatedBy: 'System',
        demo: true,
      });
    }
    await persist();
    console.log(`[users] Created demo accounts: ${DEMO_USERS.map((u) => u.username).join(', ')} (password = user name).`);
  }
  if (users.size === 0) console.warn('[users] No users found. Add users to the store before anyone can sign in.');
}

/* ── Lookups ──────────────────────────────────────────────────────── */

/** Users that may sign in: active, and not a demo account when demo mode is off. */
const usable = (u: UserRecord | undefined) => (u && (!u.demo || config.demoUsersEnabled) ? u : undefined);

function find(login: string): UserRecord | undefined {
  const key = login.trim().toLowerCase();
  return usable(users.get(key) ?? [...users.values()].find((u) => u.email.toLowerCase() === key));
}

export function getUser(username: string): UserRecord | undefined {
  return usable(users.get(username.toLowerCase()));
}

export function listUsers(): UserRecord[] {
  return [...users.values()].filter((u) => usable(u)).sort((a, b) => a.name.localeCompare(b.name));
}

export type AuthResult = { ok: true; user: UserRecord } | { ok: false; reason: 'invalid' | 'disabled' };

/** Checks credentials. Never reveals whether a user name exists unless the password was right. */
export async function authenticate(login: string, password: string): Promise<AuthResult> {
  const user = find(login);
  const ok = await verifyPassword(password, user?.passwordHash ?? dummyHash);
  if (!user || !ok) return { ok: false, reason: 'invalid' };
  if (user.status !== 'Active') return { ok: false, reason: 'disabled' };
  return { ok: true, user };
}

/** Records a sign-in and returns the time of the previous one. */
export async function recordLogin(user: UserRecord): Promise<string> {
  const previous = user.lastLogin ?? new Date().toISOString();
  user.lastLogin = new Date().toISOString();
  await persist();
  return previous;
}

/* ── Derived fields ───────────────────────────────────────────────── */

/** Kept in sync with permissionsFor() in frontend/src/config/users.ts (used for the preview). */
export function permissionsFor(accessLevel: AccessLevel, moduleAccess: ModuleAccess): string[] {
  if (accessLevel === 'Administrator') return ALL_PERMISSIONS;
  const mods = ALL_MODULES.filter((m) => moduleAccess[m]);
  if (!mods.length) return [];
  return [
    ...mods.map((m) => (moduleAccess[m] === 'Editor' ? `Edit & import ${MODULE_TITLES[m]}` : `View ${MODULE_TITLES[m]}`)),
    'Export data',
    'View dashboards',
  ];
}

const effectiveModules = (u: UserFields): ModuleKey[] =>
  u.accessLevel === 'Administrator' ? ALL_MODULES : ALL_MODULES.filter((m) => u.moduleAccess[m]);

const primaryWorkstream = (u: UserFields): Workstream =>
  u.accessLevel === 'Administrator' || !u.modules[0] ? 'PMO' : MODULE_TITLES[effectiveModules(u)[0]!];

export function toProfile(user: UserRecord, lastLogin = user.lastLogin ?? new Date().toISOString()): UserProfile {
  const modules = effectiveModules(user);
  return {
    username: user.username,
    name: user.name,
    email: user.email,
    designation: user.designation,
    department: user.department,
    employeeId: user.employeeId,
    location: user.location,
    accessLevel: user.accessLevel,
    moduleAccess: user.accessLevel === 'Administrator' ? { ...ALL_EDITOR } : { ...user.moduleAccess },
    modules,
    workstream: primaryWorkstream(user),
    permissions: permissionsFor(user.accessLevel, user.moduleAccess),
    lastLogin,
  };
}

export function toManaged(user: UserRecord): ManagedUser {
  return {
    ...toProfile(user),
    lastLogin: user.lastLogin,
    status: user.status,
    createdAt: user.createdAt,
    createdBy: user.createdBy,
    updatedAt: user.updatedAt,
    updatedBy: user.updatedBy,
  };
}

/* ── Changes (admin only — routes check permissions) ──────────────── */

/** Readable one-time password, e.g. "kX3v-9QpT-mW2z". */
const temporaryPassword = () =>
  randomBytes(9).toString('base64url').replace(/[-_]/g, 'x').match(/.{4}/g)!.slice(0, 3).join('-');

export class UserError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const activeAdmins = () => [...users.values()].filter((u) => usable(u) && u.status === 'Active' && u.accessLevel === 'Administrator');

export async function createUser(input: UserFields & { username: string }, actor: string): Promise<{ user: UserRecord; temporaryPassword: string }> {
  const username = input.username.trim().toLowerCase();
  if (users.has(username)) throw new UserError('That user name is already taken.', 409);
  if ([...users.values()].some((u) => u.email.toLowerCase() === input.email.toLowerCase())) {
    throw new UserError('Another user already has that email address.', 409);
  }
  const password = temporaryPassword();
  const now = new Date().toISOString();
  const fields = normalizeAccess({ ...input });
  if (fields.accessLevel !== 'Administrator' && fields.modules.length === 0) throw new UserError('Give access to at least one workstream.', 400);
  const user: UserRecord = {
    ...fields,
    username,
    status: 'Active',
    passwordHash: await hashPassword(password),
    lastLogin: null,
    createdAt: now,
    createdBy: actor,
    updatedAt: now,
    updatedBy: actor,
  };
  users.set(username, user);
  await persist();
  return { user, temporaryPassword: password };
}

export async function updateUser(
  username: string,
  changes: Partial<UserFields> & { status?: UserRecord['status'] },
  actor: UserRecord,
): Promise<UserRecord> {
  const user = getUser(username);
  if (!user) throw new UserError('User not found.', 404);
  const isSelf = user.username === actor.username;

  const wasAdmin = user.accessLevel === 'Administrator';
  const adminChanges = changes.accessLevel !== undefined && (changes.accessLevel === 'Administrator') !== wasAdmin;
  const losesAdmin = wasAdmin && user.status === 'Active' && (adminChanges || changes.status === 'Disabled');
  if (isSelf && adminChanges) {
    throw new UserError('You can’t change your own administrator access. Ask another administrator.', 403);
  }
  if (isSelf && changes.status === 'Disabled') throw new UserError('You can’t disable your own account.', 403);
  if (losesAdmin && activeAdmins().length <= 1) {
    throw new UserError('This is the last active administrator. Make someone else an administrator first.', 409);
  }
  if (changes.email && [...users.values()].some((u) => u !== user && u.email.toLowerCase() === changes.email!.toLowerCase())) {
    throw new UserError('Another user already has that email address.', 409);
  }

  // Work out the resulting access before changing anything, so a rejected change leaves the user as is.
  const next = normalizeAccess({
    accessLevel: changes.accessLevel !== undefined ? (changes.accessLevel === 'Administrator' ? 'Administrator' : 'Editor') : user.accessLevel,
    moduleAccess: changes.moduleAccess ?? user.moduleAccess,
    modules: user.modules,
  } as Pick<UserFields, 'accessLevel' | 'moduleAccess' | 'modules'>);
  if (next.accessLevel !== 'Administrator' && next.modules.length === 0) throw new UserError('Give access to at least one workstream.', 400);

  Object.assign(user, changes, next);
  user.updatedAt = new Date().toISOString();
  user.updatedBy = actor.name;
  await persist();
  return user;
}

export async function resetPassword(username: string, actor: UserRecord): Promise<string> {
  const user = getUser(username);
  if (!user) throw new UserError('User not found.', 404);
  const password = temporaryPassword();
  user.passwordHash = await hashPassword(password);
  user.updatedAt = new Date().toISOString();
  user.updatedBy = actor.name;
  await persist();
  return password;
}
