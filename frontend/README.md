# SOT - ALIGN — Frontend

M&A source-of-truth alignment app — Vendor, Contract, IT and FP&A workstreams.

**Stack:** React 19 · TypeScript · Vite 8 · Tailwind CSS 4 · React Router 8 · Recharts 3 · lucide-react

## Run

Requires Node.js 22.12+.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build → dist/
```

> The scripts call `node node_modules/...` directly because the `&` in the folder name `m&a`
> breaks npm's Windows `.cmd` shims.

## Features

| Page | What it does |
|---|---|
| **Home** | Hero with record counts, workstream cards with progress, recent activity, “needs attention” list |
| **Vendor / Contract / IT / FP&A** | KPI cards; table with search, quick filters, sorting, 5/10/20/50 rows per page, row selection; Edit (single-row drawer or bulk edit); CSV Import (drag & drop, preview, warnings, add/update or replace); CSV Export (all or selected) |
| **Dashboard** | KPIs + charts (vendor approvals, IT disposition × readiness, budget vs actual, contract value by type) |
| **Audit Logs** | Field-level before → after history, filter by module/action, CSV export |

Sidebar collapses to icons on desktop and becomes a slide-in menu on mobile.

## Mock data

`src/data/mockData.ts` generates repeatable sample data: 48 vendors, 40 contracts, 30 applications,
32 FP&A cost lines and 42 audit-log entries. Changes are saved in the browser (`localStorage`);
**Dashboard → Reset sample data** restores the originals.

## Structure

```
src/
  components/
    layout/AppLayout.tsx      sidebar + top bar
    data/                     DataTable, EditDrawer, ImportDialog
    ui/                       Button, Badge, Overlay (dialog/drawer), StatCard, PageHeader
  config/modules.ts           columns, filters and KPIs per module
  context/                    DataContext (state, persistence, audit log), ToastContext
  data/mockData.ts            sample records
  pages/                      Home, Module (shared), Dashboard, AuditLogs
  utils/                      csv.ts, format.ts
```

## Authentication

Sign-in is handled by the Node API in `../backend` (see the root README). In development, Vite proxies
`/api` to `http://localhost:4310` — start the backend first. Override with `VITE_API_PROXY`.

- `src/pages/LoginPage.tsx` — sign-in screen
- `src/context/AuthContext.tsx` — session state, `useAuth()`, `useCurrentUser()`, `<RequireAuth>` route guard
- `src/services/authApi.ts` — `/api/auth/*` calls

## Connecting the data to the backend

Replace `updateRows`, `importRows` and the initial load in `src/context/DataContext.tsx` with API calls.
Server-side validation, permission checks and audit logging are still required — the browser copy is for demo purposes only.
