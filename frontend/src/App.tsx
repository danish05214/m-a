import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { AppLayout } from './components/layout/AppLayout';
import { DashboardSkeleton } from './components/ui/Skeleton';
import { RequireAuth } from './context/AuthContext';
import { useAccess } from './hooks/useAccess';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ModulePage } from './pages/ModulePage';
import { UsersPage } from './pages/UsersPage';
import { WorkstreamDashboardPage } from './pages/WorkstreamDashboardPage';

// Charts library is large – load the dashboard on demand.
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));


export default function App() {
  const { modules, canViewAuditLogs, canManageUsers } = useAccess();
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          {/* Only the workstreams this user may open get a route; anything else falls back to Home. */}
          {modules.map((m) => (
            // key forces a fresh page (selection, filters) when switching modules
            <Route key={m.key} path={m.path.slice(1)} element={<ModulePage key={m.key} module={m.key} />} />
          ))}
          {/* Overall dashboard: everyone. Workstream dashboards: only the workstreams the user can open (admin: all). */}
          <Route path="dashboard" element={<Suspense fallback={<DashboardSkeleton />}><DashboardPage /></Suspense>} />
          {modules.map((m) => (
            <Route key={`dash-${m.key}`} path={`dashboard/${m.key}`} element={<WorkstreamDashboardPage key={m.key} module={m.key} />} />
          ))}
          {canViewAuditLogs && <Route path="audit-logs" element={<AuditLogsPage />} />}
          {canManageUsers && <Route path="users" element={<UsersPage />} />}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
