# CyberShield

Cybersecurity Awareness & URL Threat Analysis Platform — university Web Technology project.

**Current status: Phase 1 only (foundation + shared design system).** Authentication, URL scanning, lessons, quizzes, dashboards, and threat-intelligence integration are **not implemented yet**.

## Prerequisites

- Node.js **22.9 or newer** (the run scripts use Node's built-in `--env-file-if-exists` flag; Node 24 is verified).
- npm (bundled with Node).
- PostgreSQL 14+ if you want the database health check to pass. `psql` is not required to start the app.

## Setup

From the repository root:

```powershell
# 1. Install the two approved dependencies (express, pg)
npm install

# 2. Create your local configuration
Copy-Item .env.example .env
# Edit .env and set a real DATABASE_URL for your local PostgreSQL database.
# Never commit .env — it is listed in .gitignore.

# 3. Check the database connection (optional until PostgreSQL is configured)
npm run db:check

# 4. Start the server
npm start
# For auto-restart during development: npm run dev
```

Then open:

- **App shell:** <http://localhost:5000/>
- **Style guide / component preview:** <http://localhost:5000/style-guide.html>
- **Health endpoint:** <http://localhost:5000/api/health>

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs `express` and `pg`, creates `package-lock.json`. |
| `npm start` | Starts the Express server using `.env` if present. |
| `npm run dev` | Same, with Node's built-in file watcher. |
| `npm test` | Runs the built-in `node:test` suite (no test framework installed). |
| `npm run db:check` | Runs `SELECT 1` against `DATABASE_URL` and exits 0 on success. |

## Repository structure (Phase 1)

```text
backend/
  src/
    config/       env.js, database.js
    controllers/  health.controller.js
    routes/       health.routes.js
    middleware/   error-handler.js, not-found.js
    utils/        api-response.js, app-error.js
    app.js        Express app factory (injectable DB check for tests)
    server.js     Entry point and graceful shutdown
  scripts/        check-database.js
  tests/          env.test.js, health.test.js
frontend/
  index.html           Public shell (glass nav + bento hero)
  style-guide.html     Component preview
  assets/css/          tokens.css, components.css, base.css, style-guide.css
  assets/js/           nav.js
database/               Reserved for Phase 2 migrations and seeds
docs/                   Reserved for Phase 8 documentation
```

## API response convention

Success:

```json
{ "success": true, "message": "Service healthy", "data": { "status": "ok", "database": "connected" } }
```

Error:

```json
{ "success": false, "message": "Database connection unavailable", "code": "DATABASE_UNAVAILABLE" }
```

`GET /api/health` returns **200** when the database is reachable and **503** when it is not. No stack traces, credentials, or secrets are returned.

## Design system and accessibility

- `frontend/assets/css/tokens.css` contains the exact tokens from `DESIGN_SYSTEM.md`, plus a small, clearly marked set of implementation helper tokens for values used in the supplied component recipes.
- Load order is **tokens → base → components → page-specific CSS**. Page CSS uses `var(--token)` only; no hardcoded hex colors.
- The shell and style guide use semantic HTML, a skip link, visible `:focus-visible` rings, `aria-expanded` on the mobile nav toggle, keyboard-dismissable modal, and a `prefers-reduced-motion` block.
- **Contrast has been measured, not assumed.** `--text-muted (#64748b)` on `--bg-surface (#111827)` is 3.73:1 — below 4.5:1, so it must not be used for normal-size body text. The primary button's lighter gradient stop (`--btn-primary-from: #0284c7`) gives 3.91:1 with button text, also below AA for normal text. All other measured text/control pairs pass. WCAG AA is **not** claimed for these two combinations; a design-token decision is needed.

## Phase 1 limits

- No authentication, protected routes, sessions, or user records.
- No URL parser, scanner, or scan storage.
- No learning, quizzes, dashboards, or admin features.
- No external provider calls — `THREAT_INTEL_*` variables are only validated and reserved.
- The frontend is served from the same Express origin, so no CORS or CSRF layer is needed yet. Revisit when authentication is introduced in Phase 2.

Run `npm test` and `npm run db:check` and record the actual output before starting Phase 2.
