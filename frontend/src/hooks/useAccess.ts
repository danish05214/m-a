import { useMemo } from 'react';
import { MODULE_LIST } from '../config/modules';
import { useAuth } from '../context/AuthContext';
import type { ModuleConfig, ModuleKey } from '../types';

export interface Access {
  isAdmin: boolean;
  /** Workstream modules the user may open, in sidebar order. */
  modules: ModuleConfig[];
  canAccess: (module: ModuleKey) => boolean;
  /** Audit logs, settings for every page and "Reset sample data" are admin-only. */
  canViewAuditLogs: boolean;
  /** User Management is admin-only (the backend also rejects non-admins). */
  canManageUsers: boolean;
  /** Editor in this workstream (administrators: everywhere). Viewers are read-only there. */
  canEdit: (module: ModuleKey) => boolean;
}

/**
 * What the signed-in user can see. Administrators see everything; workstream users see
 * Home, Dashboard and their own workstream page only.
 *
 * This controls the UI. Data still lives in the browser, so real enforcement belongs on the
 * backend once the data moves there.
 */
export function useAccess(): Access {
  const { user } = useAuth();
  return useMemo(() => {
    const isAdmin = user?.accessLevel === 'Administrator';
    const allowed = new Set<ModuleKey>(isAdmin ? MODULE_LIST.map((m) => m.key) : (user?.modules ?? []));
    return {
      isAdmin,
      modules: MODULE_LIST.filter((m) => allowed.has(m.key)),
      canAccess: (m) => allowed.has(m),
      canViewAuditLogs: isAdmin,
      canManageUsers: isAdmin,
      canEdit: (m) => isAdmin || user?.moduleAccess?.[m] === 'Editor',
    };
  }, [user]);
}
