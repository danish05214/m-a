import type { ModuleKey } from '../types';

/**
 * User shapes returned by the backend. Kept in sync with backend/src/types.ts.
 */
export type Workstream = 'Vendor' | 'Contract' | 'IT' | 'FP&A' | 'PMO';
export type AccessLevel = 'Administrator' | 'Editor' | 'Viewer';
export type UserStatus = 'Active' | 'Disabled';
/** Access to one workstream: Editor (view, edit, import, export) or Viewer (view, export). */
export type ModuleRole = 'Editor' | 'Viewer';
export type ModuleAccess = Partial<Record<ModuleKey, ModuleRole>>;

/** Fields an administrator can set in User Management. */
export interface UserFields {
  name: string;
  email: string;
  designation: string;
  department: string;
  employeeId: string;
  location: string;
  /** Administrator, or a summary of `moduleAccess` (Editor if they can edit any workstream, else Viewer). */
  accessLevel: AccessLevel;
  /** Access per workstream; a workstream that isn't listed can't be opened. */
  moduleAccess: ModuleAccess;
  /** Workstreams this user may open (derived from moduleAccess). Administrators get all of them. */
  modules: ModuleKey[];
}

/** The signed-in user (GET /api/auth/me). */
export interface UserProfile extends UserFields {
  username: string;
  /** Primary workstream (PMO for administrators). */
  workstream: Workstream;
  permissions: string[];
  lastLogin: string;
}

/** A user as listed in User Management (admin only). */
export interface ManagedUser extends Omit<UserProfile, 'lastLogin'> {
  status: UserStatus;
  /** Null when the user has never signed in. */
  lastLogin: string | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
}
