import { Router, type Response } from 'express';
import { ALL_MODULES } from '../data/demoUsers.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { createUser, listUsers, resetPassword, toManaged, updateUser, UserError } from '../services/userStore.js';
import type { AccessLevel, ModuleAccess, ModuleKey, ModuleRole, UserFields, UserRecord } from '../types.js';

/** User Management API. Every route is admin-only. */
export const usersRouter = Router();
usersRouter.use(requireAuth, requireAdmin);

const ACCESS_LEVELS: AccessLevel[] = ['Administrator', 'Editor', 'Viewer'];
const USERNAME = /^[a-z0-9][a-z0-9._&@-]{1,31}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class ValidationError extends Error {}

const text = (v: unknown, field: string, { required = false, max = 120 } = {}): string | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'string') throw new ValidationError(`${field} must be text.`);
  const s = v.trim();
  if (required && !s) throw new ValidationError(`${field} is required.`);
  if (s.length > max) throw new ValidationError(`${field} must be ${max} characters or fewer.`);
  return s;
};

/** Validates editable fields. `partial` allows missing fields (PATCH). */
function parseFields(body: Record<string, unknown>, partial: boolean): Partial<UserFields> {
  const out: Partial<UserFields> = {};
  const req = !partial;
  const name = text(body.name, 'Name', { required: req || body.name !== undefined, max: 80 });
  const email = text(body.email, 'Email', { required: req || body.email !== undefined, max: 254 });
  if (email !== undefined && !EMAIL.test(email)) throw new ValidationError('Enter a valid email address.');
  for (const [key, label] of [['designation', 'Designation'], ['department', 'Department'], ['employeeId', 'Employee ID'], ['location', 'Location']] as const) {
    const v = text(body[key], label, { max: 80 });
    if (v !== undefined) out[key] = v;
    else if (req) out[key] = '';
  }
  if (name !== undefined) out.name = name;
  if (email !== undefined) out.email = email.toLowerCase();

  if (body.accessLevel !== undefined || req) {
    if (!ACCESS_LEVELS.includes(body.accessLevel as AccessLevel)) throw new ValidationError('Choose an access level.');
    out.accessLevel = body.accessLevel as AccessLevel;
  }
  if (body.moduleAccess !== undefined) {
    const raw = body.moduleAccess;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ValidationError('Workstream access is invalid.');
    const access: ModuleAccess = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (!ALL_MODULES.includes(k as ModuleKey)) throw new ValidationError('Workstream access is invalid.');
      if (v === null || v === 'None') continue; // no access
      if (v !== 'Editor' && v !== 'Viewer') throw new ValidationError('Workstream access must be Editor, Viewer or no access.');
      access[k as ModuleKey] = v as ModuleRole;
    }
    out.moduleAccess = access;
  } else if (body.modules !== undefined) {
    // Older clients: a list of workstreams that all get the chosen access level.
    if (!Array.isArray(body.modules) || body.modules.some((m) => !ALL_MODULES.includes(m as ModuleKey))) {
      throw new ValidationError('Workstreams are invalid.');
    }
    const role: ModuleRole = out.accessLevel === 'Viewer' ? 'Viewer' : 'Editor';
    out.moduleAccess = Object.fromEntries((body.modules as ModuleKey[]).map((m) => [m, role]));
  } else if (req) {
    out.moduleAccess = {};
  }
  return out;
}

function sendError(res: Response, err: unknown): void {
  if (err instanceof ValidationError) res.status(400).json({ error: err.message });
  else if (err instanceof UserError) res.status(err.status).json({ error: err.message });
  else throw err;
}

const log = (actor: UserRecord, what: string) => console.log(`[users] ${actor.username}: ${what}`);

usersRouter.get('/', (_req, res) => {
  res.json({ users: listUsers().map(toManaged) });
});

usersRouter.post('/', async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const username = text(body.username, 'User name', { required: true, max: 32 })!;
    if (!USERNAME.test(username)) {
      throw new ValidationError('User name must be 2–32 characters: letters, numbers and . _ - & @ (starting with a letter or number).');
    }
    const fields = parseFields(body, false) as Omit<UserFields, 'modules'>;
    // createUser derives `modules` from moduleAccess and rejects a non-admin with no workstream.
    const { user, temporaryPassword } = await createUser({ ...fields, modules: [], username }, req.user!.name);
    log(req.user!, `created ${user.username} (${user.accessLevel})`);
    res.status(201).json({ user: toManaged(user), temporaryPassword });
  } catch (err) {
    try { sendError(res, err); } catch (e) { next(e); }
  }
});

usersRouter.patch('/:username', async (req, res, next) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const changes: Partial<UserFields> & { status?: UserRecord['status'] } = parseFields(body, true);
    if (body.status !== undefined) {
      if (body.status !== 'Active' && body.status !== 'Disabled') throw new ValidationError('Status is invalid.');
      changes.status = body.status;
    }
    const user = await updateUser(String(req.params.username), changes, req.user!);
    log(req.user!, `updated ${user.username} (${Object.keys(changes).join(', ')})`);
    res.json({ user: toManaged(user) });
  } catch (err) {
    try { sendError(res, err); } catch (e) { next(e); }
  }
});

usersRouter.post('/:username/reset-password', async (req, res, next) => {
  try {
    const temporaryPassword = await resetPassword(String(req.params.username), req.user!);
    log(req.user!, `reset password for ${req.params.username}`);
    res.json({ temporaryPassword });
  } catch (err) {
    try { sendError(res, err); } catch (e) { next(e); }
  }
});
