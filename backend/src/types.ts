/** Kept in sync with frontend/src/config/currentUser.ts */
export type Workstream = 'Vendor' | 'Contract' | 'IT' | 'FP&A' | 'PMO';
export type AccessLevel = 'Administrator' | 'Editor' | 'Viewer';
/** Module keys used by the frontend routes (/vendor, /contract, /it, /fpa). */
export type ModuleKey = 'vendor' | 'contract' | 'it' | 'fpa';
export type UserStatus = 'Active' | 'Disabled';
/** Access to one workstream: Editor (view, edit, import, export) or Viewer (view, export). */
export type ModuleRole = 'Editor' | 'Viewer';
export type ModuleAccess = Partial<Record<ModuleKey, ModuleRole>>;

/** Editable profile fields shared by create and update. */
export interface UserFields {
  name: string;
  email: string;
  designation: string;
  department: string;
  employeeId: string;
  location: string;
  /**
   * Administrator, or — for everyone else — a summary derived from `moduleAccess`
   * (Editor if they can edit any workstream, otherwise Viewer).
   */
  accessLevel: AccessLevel;
  /** Access per workstream. A workstream that isn't listed can't be opened. Administrators: Editor everywhere. */
  moduleAccess: ModuleAccess;
  /** Derived from `moduleAccess`: workstreams this user may open, in sidebar order. */
  modules: ModuleKey[];
}

/** Stored user record. The password hash never leaves the server. */
export interface UserRecord extends UserFields {
  username: string;
  status: UserStatus;
  passwordHash: string;
  /** ISO time of the last successful sign-in, or null if never. */
  lastLogin: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  /** Seeded sample account — refused when demo accounts are switched off. */
  demo?: boolean;
}

/** What the signed-in user receives about themself (GET /api/auth/me). */
export interface UserProfile extends UserFields {
  username: string;
  /** Primary workstream, derived from `modules` (PMO for administrators). */
  workstream: Workstream;
  permissions: string[];
  lastLogin: string;
}

/** What administrators see in User Management. */
export interface ManagedUser extends Omit<UserProfile, 'lastLogin'> {
  status: UserStatus;
  lastLogin: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}

/** Claims carried in the session token. Keep it small — no personal data beyond the id. */
export interface SessionClaims {
  sub: string;
}
