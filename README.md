# SOT - ALIGN

M&A source-of-truth alignment app — Vendor, Contract, IT and FP&A workstreams.

```
m&a/
  frontend/   React 19 · TypeScript · Vite · Tailwind CSS 4  (the app + login page)
  backend/    Node.js · TypeScript · Express 5               (sign-in / session API)
```

## Run locally

Requires Node.js 22.12+. Use two terminals.

```bash
# 1 — API on http://localhost:4310
cd backend
npm install
copy .env.example .env      # macOS/Linux: cp .env.example .env
npm run dev

# 2 — app on http://localhost:5173
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — you are sent to the sign-in page first.

**Demo accounts** (development only). The password is the same as the user name.

| User name / password | Can open |
|---|---|
| `admin` / `admin` | Everything: Home, Dashboard, Vendor, Contract, IT, FP&A, Audit Logs, all settings, Reset sample data |
| `vendor` / `vendor` | Home, Dashboard, Vendor |
| `contract` / `contract` | Home, Dashboard, Contract |
| `it` / `it` | Home, Dashboard, IT |
| `fp&a` / `fp&a` | Home, Dashboard, FP&A |

- Every sign-in lands on **Home**.
- **Continue with SSO** signs in as `admin`.
- The sidebar always lists all four workstreams. Ones the user can't open are dimmed with a lock and
  an "Ask an admin for access" hint; opening them by URL redirects to Home. Audit Logs is shown
  to everyone but only admin can open it.
- Workstream users see only their own workstream(s) on Home (records, activity, "needs attention") and
  on the Dashboard (KPIs and charts).
- A user can be given several workstreams: list them in `modules` on the account
  (`backend/src/data/demoUsers.ts`); the sidebar, routes, Home and Dashboard follow automatically.

Demo sign-in, including the SSO shortcut, is switched off when `NODE_ENV=production`.

> Scripts call `node node_modules/...` directly because the `&` in the folder name `m&a`
> breaks npm's Windows `.cmd` shims.

## How sign-in works

- The Vite dev server proxies `/api/*` to the backend, so the browser and API share one origin.
- `POST /api/auth/login` checks the password (scrypt hash, constant-time compare) and sets a
  signed session token in an **httpOnly, SameSite=Lax** cookie (`Secure` in production). The token
  is never readable by JavaScript.
- `GET /api/auth/me` restores the session on page load; `POST /api/auth/logout` clears it.
- Failed sign-ins are rate-limited (10 per IP per 15 minutes) and always return the same
  generic message, so they don't reveal whether a user name exists.
- All app routes are wrapped in `<RequireAuth>`; the user menu, home greeting and audit-log
  entries now use the signed-in user.

### API

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | — | Liveness check |
| POST | `/api/auth/login` | — | `{ username, password }` → `{ user }` + session cookie |
| GET | `/api/auth/me` | cookie | Current user profile |
| POST | `/api/auth/sso` | — | Demo mode: signs in as Administrator. Otherwise 501 |
| POST | `/api/auth/logout` | — | Clears the session cookie |
| GET | `/api/users` | admin | List users |
| POST | `/api/users` | admin | Create a user → `{ user, temporaryPassword }` |
| PATCH | `/api/users/:username` | admin | Update profile, access level, workstreams or status |
| POST | `/api/users/:username/reset-password` | admin | Issue a new temporary password |

## Workstream data (from spreadsheets)

The Vendor, Contract and IT data come from the spreadsheets in **`backend/mock-data/`**
(`Vendor.xlsx`, `Contract.xlsx`, `Application.xlsx`; see the README there).

- The server reads them **once** (first start) into `backend/data/workstreams.json`. From then on,
  edits and imports made in the app are saved on the server, shared by all users and kept after a
  restart. **The spreadsheets are never modified.**
- **FP&A:** there is no `FPA.xlsx` yet, so FP&A uses generated sample data. Drop an `FPA.xlsx`
  in the folder and reset to use real data.
- **Reload the spreadsheets:** admin → Overall Completeness → **Reset sample data**. This replaces
  all edits made in the app.
- **Columns:** the Vendor, Contract and IT tables show every spreadsheet column, in the
  spreadsheet's order (15, 54 and 48 columns). Users can hide columns in **Settings → Columns**. If a spreadsheet's columns change, update
  `frontend/src/config/modules.ts` to match.
- **Access is enforced on the server:** users get rows only for workstreams they can open (other
  workstreams: counts and totals only, for Overall Completeness), and saving or importing needs
  Editor access to that workstream.
- The chat assistant answers from the server's copy of the data.
- Endpoints: `GET /api/data`, `PATCH /api/data/:workstream`, `POST /api/data/:workstream/import`,
  `POST /api/data/reset` (admin).
- The audit log is still kept in each browser.

## Data completeness

- **Sidebar → Dashboards** holds all dashboards:
  - **Overall Completeness** (`/dashboard`) is open to **every** user: overall %, headline numbers,
    completeness per workstream and recommended actions for all four workstreams. Links into a
    workstream appear only for workstreams the user can access; the rest show "No access · ask an admin".
  - **Vendor / Contract / IT / FP&A Dashboard** (`/dashboard/<workstream>`): KPIs plus a completeness
    panel (field bars weakest-first; FP&A: a collection checklist) and top fixes. Each user gets the
    dashboards for their own workstreams (others are locked); **admin sees all of them**.
- **Sidebar → Workstreams** pages (Vendor, Contract, IT, FP&A) show only the table. Blank cells are
  marked **Missing**; clicking a field or fix on a dashboard opens the table filtered to the records
  missing it (`?missing=<field>`).
- Scores are calculated live from the records, so edits and imports update them immediately.
  What counts, the identifier fields, checklist groups and recommended actions are set per
  workstream under `completeness` in `frontend/src/config/modules.ts`.

## Assistant (chat bubble)

A round button in the bottom-right corner of every signed-in page opens the **ALIGN Assistant**, a
question-and-answer chatbot over the workstream data. It keeps the conversation, so follow-ups like
"and for IT?" work. **New conversation** (↺) starts over.

- **Answers come from the AAVA agent** set in `backend/.env` (`AAVA_BASE_URL`, `AAVA_API_KEY`,
  `AAVA_AGENT_ID`, `AAVA_USER_EMAIL`, `AAVA_TIMEOUT_SECONDS`). Restart the backend after changing them.
  If AAVA isn't set but `ANTHROPIC_API_KEY` is, Claude is used instead. With neither, the chat shows
  "The assistant isn't connected yet".
- Each question calls `POST {AAVA_BASE_URL}/agents/execute` with these agent inputs
  (names set in `backend/src/assistant/aava.ts`, they must match the agent's variables):
  - `{{user_question}}`: the question
  - `{{workstream_data}}`: answering rules plus the user's workstream data (completeness, recent
    changes and all rows, from the server's store)
  - `{{conversation_history}}`: earlier turns
  - `{{current_page}}`: the page the user is on
- The answer text is read from the reply's `answer`, `output`, `response`, `result`, `text`,
  `content` or `data` field. If none is found, the server log shows the reply's shape (never its values).
- **Data handling:** the user's workstream rows are sent to AAVA (or Anthropic) with every question.
  Confirm this is allowed for your data (PHI, BAA, retention) first.
- It answers only from the workstreams the user can open; the server adds the rows and drops
  anything outside the user's access (`backend/src/routes/chat.ts`).
- Answers can include buttons that open the right page; links to pages the user can't open are
  dropped. The assistant can't change data.
- Limits: 20 messages per user per minute; only usage is logged, never message content.
- Endpoints: `GET /api/chat` (`{ ready, provider }`), `POST /api/chat`
  (`{ messages, page, modules }` → `{ reply, links, provider }`).

## User Management (admin only)

Sidebar → Governance → **User Management** (or profile menu → **Manage users**). Other users see it
locked; the `/api/users` endpoints return 403 for anyone who isn't an administrator.

- **Table:** name, user name, email, access level, workstreams, status, last sign-in, department
  (designation, employee ID, location and created date/by can be switched on in Settings).
  Search, filter by access level / status / workstream, CSV export.
- **Add user:** profile, access level and workstreams; a one-time temporary password is shown once.
- **Edit (pencil):** change profile, access level and workstreams, with a permissions preview;
  reset password; disable / enable; recent activity.
- **Bulk:** select users to disable them.
- **Access per workstream:** an **Administrator** switch (everything: all workstreams, Audit Logs,
  User Management, settings), or for everyone else one level per workstream: **Editor** (view, edit,
  bulk edit, import, export), **Viewer** (view and export only) or **No access** (locked in their
  sidebar). Example: Editor on Contract, Viewer on Vendor. The "Access level" column is a summary
  (Editor if they can edit any workstream); the Workstreams column shows each level.
- **Bulk:** "Give workstream access…" sets e.g. *Vendor · Viewer* for all selected users.
- **Safeguards:** admins can't change their own access level or disable themselves, and the last
  active administrator can't be demoted or disabled. Disabling a user signs them out immediately.
- **Audit:** every change is recorded in Audit Logs under the **Users** module.
- **Storage:** users are saved to `backend/data/users.json` (password hashes only, never plain
  text). It's created with the demo accounts on first start and is excluded from git. Back it up;
  delete it to reset to the demo accounts.

## Before production

- Set `NODE_ENV=production` and a strong `JWT_SECRET` (the server refuses to start without one).
  Demo accounts are switched off automatically in production.
- Move users from `backend/data/users.json` to a database (only `backend/src/services/userStore.ts`
  needs to change), add a "change password on first sign-in" step for temporary passwords, or connect your user directory /
  identity provider, and replace the demo `/api/auth/sso` route with a real SSO flow
  (SAML / OpenID Connect).
- Serve the frontend build and the API from the same origin over HTTPS (or set `CORS_ORIGIN`).
- Workstream data is still stored in the browser (`frontend/src/context/DataContext.tsx`), and
  access levels are shown but not yet enforced. Move data, validation, permission checks and the
  audit log to the backend before real use.
