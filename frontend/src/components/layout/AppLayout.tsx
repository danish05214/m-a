import { Bell, ChevronRight, Gauge, History, House, Lock, Menu, PanelLeftClose, Settings, UserCog, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { COLUMN_PAGES, columnPagePath, MODULE_LIST } from '../../config/modules';
import { useData } from '../../context/DataContext';
import { useToast } from '../../context/ToastContext';
import { AssistantBubble } from '../assistant/AssistantBubble';
import { useAccess } from '../../hooks/useAccess';
import { MOCK_LATENCY_MS } from '../../services/mockApi';
import { cn } from '../../utils/format';
import { Tooltip } from '../ui/Tooltip';
import { ColumnSettings } from './ColumnSettings';
import { UserMenu } from './UserMenu';

/** `locked`: shown in the menu but not openable by this user (no access to that workstream yet). */
interface NavItem { to: string; label: string; icon: LucideIcon; locked?: boolean }

const COLLAPSE_KEY = 'sot-align-sidebar-collapsed';

/*
 * Collapse animation: the width eases over 300 ms. Text fades out quickly when collapsing,
 * and fades in only after a short delay when expanding, so labels never wrap or jump.
 * Icons keep a fixed left offset in both states, so they stay perfectly still.
 */
const EASE = 'duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]';
const fade = (hidden: boolean) =>
  cn('transition-[opacity,transform]', hidden ? 'pointer-events-none -translate-x-1 opacity-0 duration-100' : 'translate-x-0 opacity-100 delay-150 duration-200');

export function AppLayout() {
  const { logs, status: dataStatus, error: dataError, reload } = useData();
  const { canAccess, canViewAuditLogs, canManageUsers } = useAccess();
  const toast = useToast();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [routeLoading, setRouteLoading] = useState(true);
  const [settings, setSettings] = useState<{ open: boolean; key: number } | null>(null);

  useEffect(() => {
    try { localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0'); } catch { /* ignore */ }
  }, [collapsed]);

  // Close mobile menu + show the top progress bar on every navigation.
  useEffect(() => {
    setMobileOpen(false);
    setRouteLoading(true);
    const t = setTimeout(() => setRouteLoading(false), MOCK_LATENCY_MS.page);
    return () => clearTimeout(t);
  }, [pathname]);

  // Every page is listed; ones the user can't open are shown locked so they know to request access.
  // Audit Logs and User Management can only be opened by admins.
  const sections: { title: string; items: NavItem[] }[] = [
    { title: 'Overview', items: [{ to: '/', label: 'Home', icon: House }] },
    {
      title: 'Dashboards',
      items: [
        { to: '/dashboard', label: 'Overall Completeness', icon: Gauge },
        ...MODULE_LIST.map((m) => ({ to: `/dashboard/${m.key}`, label: m.title, icon: m.icon, locked: !canAccess(m.key) })),
      ],
    },
    { title: 'Workstreams', items: MODULE_LIST.map((m) => ({ to: m.path, label: m.title, icon: m.icon, locked: !canAccess(m.key) })) },
    {
      title: 'Governance',
      items: [
        { to: '/audit-logs', label: 'Audit Logs', icon: History, locked: !canViewAuditLogs },
        { to: '/users', label: 'User Management', icon: UserCog, locked: !canManageUsers },
      ],
    },
  ].filter((s) => s.items.length > 0);
  const columnPages = COLUMN_PAGES.filter((p) => (p.key === 'audit' ? canViewAuditLogs : p.key === 'users' ? canManageUsers : canAccess(p.key)));
  const current = sections.flatMap((s) => s.items).find((i) => i.to === pathname);

  useEffect(() => {
    document.title = current && current.to !== '/' ? `${current.label} · SOT - ALIGN` : 'SOT - ALIGN';
  }, [current]);

  const sidebar = (isMobile: boolean) => {
    const mini = collapsed && !isMobile;
    return (
      <div className="flex h-full flex-col overflow-hidden bg-brand-950 text-brand-100">
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center gap-3 px-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-400 to-brand-600 text-sm font-bold text-white shadow-lg shadow-black/30">SA</span>
          <div className={cn('min-w-0 flex-1 leading-tight whitespace-nowrap', fade(mini))}>
            <p className="font-semibold tracking-tight text-white">SOT - ALIGN</p>
            <p className="text-[11px] text-brand-300">M&amp;A Integration Hub</p>
          </div>
          {isMobile && (
            <button onClick={() => setMobileOpen(false)} className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10" aria-label="Close menu">
              <X className="size-5" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {sections.map((section) => (
            <div key={section.title}>
              <div className="relative mb-2 h-4">
                <p className={cn('absolute inset-0 px-3 text-[11px] font-semibold tracking-wider whitespace-nowrap text-brand-400 uppercase', fade(mini))}>
                  {section.title}
                </p>
                <span className={cn('absolute top-1/2 left-[19px] h-px w-4 bg-white/15 transition-opacity duration-200', mini ? 'opacity-100 delay-150' : 'opacity-0')} />
              </div>
              <ul className="space-y-1">
                {section.items.map((item) => (
                  <li key={item.to}>
                    {item.locked ? (
                      <Tooltip label={<>{item.label} <span className="text-brand-300">· Ask an admin for access</span></>}>
                        <span
                          role="link"
                          aria-disabled="true"
                          tabIndex={0}
                          aria-label={`${item.label} — no access. Ask an admin for access.`}
                          onClick={() => toast(`You don’t have access to ${item.label} yet. Ask an admin to grant it.`, 'error')}
                          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toast(`You don’t have access to ${item.label} yet. Ask an admin to grant it.`, 'error'))}
                          className="relative flex h-10 cursor-not-allowed items-center gap-3 rounded-lg px-[17px] text-sm font-medium whitespace-nowrap text-brand-200/40 select-none"
                        >
                          <span className="relative shrink-0">
                            <item.icon className="size-[18px] text-brand-400/45" />
                            {/* Small lock badge so locked items are recognisable when the sidebar is collapsed */}
                            <Lock className={cn('absolute -right-1.5 -bottom-1 size-2.5 text-brand-300/80 transition-opacity duration-200', mini ? 'opacity-100 delay-150' : 'opacity-0')} />
                          </span>
                          <span className={cn('min-w-0 flex-1', fade(mini))}><span className="block truncate">{item.label}</span></span>
                          <Lock className={cn('size-3.5 shrink-0 text-brand-300/50', fade(mini))} />
                        </span>
                      </Tooltip>
                    ) : (
                    <Tooltip label={item.label} enabled={mini}>
                    <NavLink
                      to={item.to}
                      end
                      aria-label={mini ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'group relative flex h-10 items-center gap-3 rounded-lg px-[17px] text-sm font-medium whitespace-nowrap transition-colors',
                          isActive ? 'bg-white/12 text-white' : 'text-brand-200 hover:bg-white/6 hover:text-white',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && <span className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-brand-300" />}
                          {/* Hover: icon zooms (more when collapsed, less on the current page); label nudges right. */}
                          <item.icon
                            className={cn(
                              'size-[18px] shrink-0 transition-[scale,color] duration-200 ease-out',
                              isActive ? 'text-brand-200 group-hover:scale-105' : cn('text-brand-400 group-hover:text-brand-200', mini ? 'group-hover:scale-125' : 'group-hover:scale-115'),
                            )}
                          />
                          <span className={cn('min-w-0 flex-1', fade(mini))}>
                            <span className={cn('block truncate transition-transform duration-200 ease-out', !isActive && 'group-hover:translate-x-1')}>{item.label}</span>
                          </span>
                        </>
                      )}
                    </NavLink>
                    </Tooltip>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* Collapse toggle */}
        {!isMobile && (
          <div className="shrink-0 border-t border-white/10 p-3">
            <Tooltip label="Expand sidebar" enabled={mini}>
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="group flex h-10 w-full items-center gap-3 rounded-lg px-[17px] text-sm whitespace-nowrap text-brand-300 hover:bg-white/6 hover:text-white"
              aria-label={mini ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!mini}
            >
              <PanelLeftClose className={cn('size-[18px] shrink-0 transition-[rotate,scale]', EASE, mini ? 'rotate-180 group-hover:scale-125' : 'group-hover:scale-115')} />
              <span className={fade(mini)}>
                <span className="block transition-transform duration-200 ease-out group-hover:translate-x-1">Collapse</span>
              </span>
            </button>
            </Tooltip>
          </div>
        )}
      </div>
    );
  };

  const recentCount = logs.filter((l) => Date.now() - new Date(l.timestamp).getTime() < 86400000).length;

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-30 hidden transition-[width] lg:block', EASE, collapsed ? 'w-[76px]' : 'w-64')}>
        {sidebar(false)}
      </aside>

      {/* Mobile sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <aside className="animate-pop-in absolute inset-y-0 left-0 w-72 shadow-2xl">{sidebar(true)}</aside>
        </div>
      )}

      <div className={cn('transition-[padding]', EASE, collapsed ? 'lg:pl-[76px]' : 'lg:pl-64')}>
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md sm:px-6">
          {/* Route progress bar */}
          <div className={cn('absolute inset-x-0 bottom-0 h-0.5 overflow-hidden transition-opacity duration-300', routeLoading ? 'opacity-100' : 'opacity-0')} aria-hidden="true">
            <div className="animate-progress h-full w-full origin-left bg-linear-to-r from-brand-400 via-brand-600 to-brand-400" />
          </div>

          <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label="Breadcrumb">
            <Link to="/" className="text-slate-500 hover:text-slate-800">SOT - ALIGN</Link>
            {current && current.to !== '/' && (
              <>
                <ChevronRight className="size-4 text-slate-300" />
                <span className="truncate font-medium text-slate-900">{current.label}</span>
              </>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <button
              onClick={() => setSettings({ open: true, key: Date.now() })}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 [&:hover>svg]:rotate-45"
              aria-label="Settings"
              title="Settings"
            >
              <Settings className="size-5 transition-transform duration-300" />
            </button>
            {canViewAuditLogs && (
            <Link to="/audit-logs" className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800" aria-label={`${recentCount} changes in the last 24 hours`} title="Recent activity">
              <Bell className="size-5" />
              {recentCount > 0 && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-brand-500 ring-2 ring-white" />}
            </Link>
            )}
            <div className="mx-1 h-6 w-px bg-slate-200" />
            <UserMenu />
          </div>
        </header>

        {settings && (
          <ColumnSettings
            key={settings.key}
            open={settings.open}
            pages={columnPages}
            initialPage={columnPages.find((p) => columnPagePath(p.key) === pathname)?.key}
            onClose={() => setSettings((s) => (s ? { ...s, open: false } : s))}
            onExited={() => setSettings(null)}
          />
        )}

        <main key={pathname} className="animate-page-in mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {dataStatus === 'ready' ? (
            <Outlet />
          ) : dataStatus === 'error' ? (
            <div role="alert" className="card mx-auto mt-10 max-w-md p-6 text-center">
              <p className="font-semibold text-slate-900">Couldn’t load the workstream data</p>
              <p className="mt-1 text-sm text-slate-500">{dataError}</p>
              <button onClick={() => void reload()} className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">Try again</button>
            </div>
          ) : (
            <div role="status" className="flex items-center justify-center gap-3 py-24 text-sm text-slate-500">
              <span className="size-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" /> Loading workstream data…
            </div>
          )}
        </main>
      </div>

      {/* Floating assistant, on every signed-in page */}
      <AssistantBubble pageTitle={current?.label ?? 'Home'} />
    </div>
  );
}
