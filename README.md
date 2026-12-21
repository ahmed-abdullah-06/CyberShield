# CyberShield

Cybersecurity Awareness & URL Threat Analysis Platform — university Web Technology project.

**Current status: Phase 8 (integration, QA, and documentation).** The application includes authentication, local URL analysis, optional Google Safe Browsing checks, learning and quiz workflows, database-backed dashboards, and backend-awarded achievements.

## Prerequisites

- Node.js **22.9 or newer** (the run scripts use Node's built-in `--env-file-if-exists` flag; Node 24 is verified).
- npm (bundled with Node).
- PostgreSQL 14+ if you want the database health check to pass. `psql` is not required to start the app.

## Setup

From the repository root:

```powershell
# 1. Install approved dependencies (express, pg, bcrypt, express-session, connect-pg-simple)
npm install

# 2. Create your local configuration
Copy-Item .env.example .env
# Edit .env and set a real DATABASE_URL for your local PostgreSQL database.
# Never commit .env — it is listed in .gitignore.

# 3. Create the schema and starter learning/quiz content
npm run db:migrate
npm run db:seed

# 4. Check the database connection
npm run db:check

# 5. Start the server
npm start
# For auto-restart during development: npm run dev
```

Then open:

- **App shell:** <http://localhost:5000/>
- **URL analyzer:** <http://localhost:5000/analyzer.html>
- **Scan history:** <http://localhost:5000/scans.html>
- **Learning center:** <http://localhost:5000/learning.html>
- **Quizzes:** <http://localhost:5000/quizzes.html>
- **User dashboard:** <http://localhost:5000/dashboard.html>
- **Admin dashboard:** <http://localhost:5000/admin/dashboard.html> (administrator role required)
- **Admin quiz manager:** <http://localhost:5000/admin/quizzes.html>
- **Style guide / component preview:** <http://localhost:5000/style-guide.html>
- **Health endpoint:** <http://localhost:5000/api/health>

Project documentation:

- [Software requirements specification](docs/SRS.md)
- [ER diagram](docs/ER_DIAGRAM.md)
- [Database guide](docs/DATABASE.md)
- [API guide](docs/API.md)
- [Security notes](docs/SECURITY.md)
- [Testing guide](docs/TESTING.md)
- [Runtime validation report](docs/runtime-validation-report.md)

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs approved dependencies and creates `package-lock.json`. |
| `npm start` | Starts the Express server using `.env` if present. |
| `npm run dev` | Same, with Node's built-in file watcher. |
| `npm test` | Runs the built-in `node:test` suite (no test framework installed). |
| `npm run test:e2e` | Runs live PostgreSQL-backed API journeys when `RUN_LIVE_E2E=true`; otherwise the three journey tests are skipped. |
| `npm run db:check` | Runs `SELECT 1` against `DATABASE_URL` and exits 0 on success. |
| `npm run db:migrate` | Applies versioned SQL migrations once each; safe to rerun. |
| `npm run db:seed` | Ensures roles, categories, and starter lessons; demo accounts only with explicit opt-in. |

## Repository structure

```text
backend/
  src/
    config/        env.js, database.js, session.js, analyzer-rules.js
    controllers/   health, auth, user, admin, scan, learning, quiz, dashboard
    routes/        health, auth, user, admin, scan, learning, quiz, dashboard
    middleware/    authenticate, authorize, csrf, ownership, validate,
                   error-handler, not-found
    repositories/  user.repository.js, scan.repository.js,
                   threat-check.repository.js, learning.repository.js,
                   quiz.repository.js, dashboard.repository.js,
                   achievement.repository.js
    services/      auth.service.js, url-parser.js, detection-engine.js,
                   risk-scoring.js, scan-service.js, threat-intel/,
                   learning.service.js, quiz.service.js, dashboard.service.js,
                   achievement.service.js
    validators/    auth, user, scan, learning, quiz
    utils/         api-response.js, app-error.js
    app.js         Express app factory (injectable fakes for tests)
    server.js      Entry point and graceful shutdown
  scripts/         check-database.js
  tests/           env, health, auth, url-parser, detection-engine,
                   scan.repository, scans, threat-intel, threat-check.repository,
                   scans-threat-intel, learning, learning.repository, learning-admin,
                   quiz, quiz.repository, quiz-admin, e2e-support and live journeys
frontend/
  index.html, login.html, register.html, profile.html, dashboard.html,
  analyzer.html, scans.html, scan-report.html, learning.html, lesson.html,
  quizzes.html, quiz.html, style-guide.html,
  admin/learning.html, admin/quizzes.html, admin/dashboard.html
  assets/css/      tokens.css, components.css, base.css, auth.css,
                   analyzer.css, learning.css, quiz.css, dashboard.css, style-guide.css
  assets/js/       nav.js, api.js, auth.js, profile.js,
                   analyzer.js, scans.js, scan-report.js, learning.js,
                   lesson.js, admin-learning.js, quizzes.js, quiz.js,
                   admin-quizzes.js, dashboard.js, admin-dashboard.js
database/
  migrations/      001–009 versioned SQL files
  migrate.js, seed.js
docs/               SRS, ER diagram, database, API, security, testing, runtime report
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
- Load order is **tokens → base → components → page-specific CSS**. Hex color values are defined only in `tokens.css`; the style guide references token names.
- The shell and style guide use semantic HTML, a skip link, visible `:focus-visible` rings, `aria-expanded` on the mobile nav toggle, keyboard-dismissable modal, and a `prefers-reduced-motion` block.
- **Contrast has been measured, not assumed, then fixed and re-measured.** The two Phase 1 failures were `--text-muted` (3.73:1 → now `#8492a8`, 5.62:1 on surface, 6.16:1 on canvas, 5.05:1 on elevated) and the primary gradient's lighter stop (3.91:1 → now `#0374b0`, 4.86:1 with `#f8fafc` button text). All previously passing pairs are unchanged. These specific combinations now meet the 4.5:1 AA threshold for normal text; the full interface still needs the Phase 8 accessibility pass before any overall AA claim.

## Phase 1 — foundation (completed)

- Shared design tokens, base layout, reusable components, and component style guide.
- Express app factory, health endpoint, same-origin static frontend, and central error responses.
- Git is initialized at the repository root. `.gitignore` excludes `.env`, all `.env.*` variants except `.env.example`, `node_modules/`, logs, coverage, build output, and key/certificate files. No secrets are stored in the repository.

## Phase 2 — database and authentication (completed)

Run after configuring `.env` with a reachable `DATABASE_URL`:

```powershell
npm install                 # first time only
npm run db:migrate          # creates/updates schema; safe to rerun
npm run db:seed             # roles, categories; demo accounts only when explicitly enabled
npm test                    # unit/integration tests with in-memory fakes
npm run db:check            # verifies the configured database connection
npm start                   # http://localhost:5000
```

Security notes:
- Passwords are hashed with bcrypt cost 12; hashes are never returned by an API.
- Sessions are server-side in PostgreSQL (`sessions` table); the browser receives only an HttpOnly cookie.
- Cookie is `SameSite=Lax` everywhere, `Secure` in production, and named `__Host-cybershield.sid` in production.
- Every state-changing `/api` call requires `X-CSRF-Token` read from the readable `XSRF-TOKEN` cookie. Nothing is stored in localStorage.
- Admin endpoints use backend role checks; ownership is checked server-side from `req.user.id`.
- Demo accounts require `SEED_DEMO_ACCOUNTS=true` and `DEMO_ACCOUNT_PASSWORD` in `.env`; they are disabled in production.

## Phase 3 — local URL analyzer (completed)

Migration `006_scan_analysis_details.sql` adds nullable report-detail columns to `url_scans` and `scan_indicators`. It is additive, so existing rows remain valid.

```powershell
npm run db:migrate          # applies migration 006 once
npm test                    # Runs the full unit/integration suite.
npm start                   # http://localhost:5000
```

Authenticated scan endpoints:

| Endpoint | Purpose |
|---|---|
| `POST /api/scans` | Analyze one URL string and save the report. |
| `GET /api/scans?limit=20&offset=0` | List the caller's scans, newest first. Limit is capped at 100. |
| `GET /api/scans/:scanId` | Open one saved report; returns 404 for another user's scan. |

How local analysis works:
- The parser accepts only trimmed HTTP/HTTPS strings up to 2048 characters and rejects malformed, unsupported, empty, overlong, and control-character input.
- Detection rules are deterministic and explainable: IP host, unencrypted HTTP, many subdomains, long URL, unusual percent encoding, suspicious term combinations in path/query names, known shortener, punycode host, and conservative deceptive-hostname structure.
- Keywords in a hostname are not counted again as path keywords, so one pattern is not double-counted.
- Points are summed and capped at 100. Bands are `low` (0–29), `medium` (30–59), and `high` (60–100).
- Every result states that the score is a local heuristic, not a probability or guarantee. HTTPS is not treated as proof of legitimacy.
- Credentials, query values, and fragments are redacted before storage and display. Full submitted URLs are never written to application logs.

Security notes:
- The analyzer only parses strings. It never fetches, resolves, redirects, visits, or contacts a submitted URL; no DNS lookups are performed.
- The frontend renders stored URLs and evidence with `textContent`, never `innerHTML`.
- External checks were not part of Phase 3 and are implemented below in Phase 4.
- Scan creation writes the scan and all indicators in one PostgreSQL transaction using parameterized SQL. Every history/report query includes `user_id`.

Manual verification:
1. Register or log in, then open <http://localhost:5000/analyzer.html>.
2. Submit `https://example.test/path` and confirm a low score with the heuristic notice.
3. Submit `http://a.b.c.d.example.test/login?verify=1%2e` and confirm several explained indicators.
4. Open History, then Open a saved report and verify the redacted URL, band, score, and indicators.
5. Try a `file://` URL, a malformed string, and a URL over 2048 characters; each should be rejected without a saved scan.
6. Sign in as a second user and try the first user's report URL; the server should return 404.

## Phase 4 — external threat intelligence (completed)

Migration `007_threat_check_details.sql` adds the summary, redacted lookup URL, and request duration to `threat_checks`.
External checks are optional. The local analyzer saves first, then performs a bounded provider check; saved reports read the stored result and never make a second provider request.

To enable Google Safe Browsing, set the following values in the local `.env` file:

```env
THREAT_INTEL_PROVIDER=google_safe_browsing
THREAT_INTEL_API_KEY=your-server-side-google-api-key
THREAT_INTEL_BASE_URL=https://safebrowsing.googleapis.com/v5
THREAT_INTEL_TIMEOUT_MS=5000
```

Keep the API key only in `.env` or the deployment secret store; never put it in frontend files or commit it. The base URL is restricted to Google's documented Safe Browsing v5 endpoint. A local base URL override is accepted only in the test environment. Google documents this endpoint and its `urls[]` parameter at <https://developers.google.com/safe-browsing/reference/rest/v5/urls/search>. Safe Browsing API usage is for non-commercial use; review Google's current terms and quotas before deployment.

When enabled, CyberShield sends only the submitted URL's origin and path to Google. Credentials, query parameters, and fragments are removed, but path segments may still contain private data; the analyzer presents this notice before submission. With `THREAT_INTEL_PROVIDER=none` or no API key, no third-party request is made. Provider errors, timeouts, quota responses, and unknown outcomes never become a clean/no-match result and do not discard local analysis.

Google-powered reports display the required attribution, **"Advisory provided by Google"**, and warn that a no-match is not a guarantee of safety. Google's advisory is not exhaustive and can be stale.

Run the Phase 4 migration and tests:

```powershell
npm run db:migrate
npm test
```

Manual verification:
1. With the default `THREAT_INTEL_PROVIDER=none`, analyze a URL and confirm local analysis works, the external card says not configured, and no third-party lookup occurs.
2. With a valid server-side Google API key, submit a non-sensitive test URL and verify the external result appears separately from the local score, the report includes Google attribution, and the query string/fragment/credentials are never sent.
3. Open the saved report and confirm it displays the persisted check without initiating another provider lookup.
4. Simulate an unavailable provider or timeout and confirm the local report still saves with an explicit external error.
5. Verify user A cannot access user B's scan or threat-check record.

Phase 4 was completed and verified before Phase 5.

## Phase 5 — learning center

The existing migration `003_learning.sql` already defines categories, published/draft lessons, difficulty, estimated reading time, and the unique `(user_id, lesson_id)` completion constraint. No additional database migration is needed. `npm run db:seed` ensures the six learning categories and inserts an original published starter lesson for each category, without duplicating matching category/title pairs.

Learning endpoints require an authenticated account:

| Endpoint | Purpose |
|---|---|
| `GET /api/categories` | Lists categories with published lessons. |
| `GET /api/lessons?categoryId=&limit=&offset=` | Lists published lessons and the caller's completion state. |
| `GET /api/lessons/:lessonId` | Returns a published lesson only; drafts return 404. |
| `POST /api/lessons/:lessonId/complete` | Saves completion once; repeat requests return the existing completion. |
| `GET /api/learning/progress` | Returns published lesson totals and progress by category. |

Administrator endpoints use the existing authentication and backend `admin` role middleware at `/api/admin/categories` and `/api/admin/lessons`. They support category and lesson list/detail/create/update/delete, lesson detail, and explicit lesson publish/unpublish actions. Category deletion returns a conflict while lessons reference it; deleting a lesson also removes its progress through the existing foreign-key cascade. New lessons start as drafts.

User pages: <http://localhost:5000/learning.html> and <http://localhost:5000/lesson.html?id=...>. Admin content tools: <http://localhost:5000/admin/learning.html>. The interface renders lesson text with `textContent` and uses shared design tokens; admin routes remain protected regardless of the visible static page.

Run the current schema/seed setup and full suite:

```powershell
npm run db:migrate
npm run db:seed
npm test
```

Manual verification:
1. Log in as a normal user, open the learning center, and confirm only published lessons appear.
2. Read a lesson and mark it complete; return to the lesson list and confirm the completion badge and progress totals update.
3. Submit completion again and confirm it remains a single completion with its original timestamp.
4. Open `/admin/learning.html` as an administrator. Create a draft lesson, edit it, publish/unpublish it, and delete it. Confirm the draft is hidden from normal users and published content appears.
5. Try the admin API as a normal user and confirm it returns 403. Try deleting a category that still has lessons and confirm the API explains the conflict.

Phase 5 is complete at the learning-center exit criteria.

## Phase 6 — quiz engine

Migration `008_quiz_attempt_snapshots.sql` adds the start timestamp and a server-only content snapshot to each attempt, allows an unfinished attempt to have no completion time, and stores the selected option text for historical results. Existing attempts are backfilled from their current quiz content. The snapshot means question, option, explanation, or quiz edits do not change submitted results; questions cannot be deleted after an attempt exists, and the database already prevents deleting a quiz with attempts.

Authenticated user endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /api/quizzes?limit=20&offset=0` | Lists published quizzes only. |
| `GET /api/quizzes/:quizId` | Returns quiz questions and options without correct-answer flags or explanations. |
| `POST /api/quizzes/:quizId/attempts` | Creates an attempt and captures an immutable content snapshot. |
| `POST /api/quiz-attempts/:attemptId/submit` | Submits one answer per question; the server validates, scores, and persists the whole submission in one transaction. |
| `GET /api/quiz-attempts?limit=20&offset=0` | Lists only the caller's submitted attempts. |
| `GET /api/quiz-attempts/:attemptId` | Returns the caller's submitted result and explanations; incomplete and foreign attempts return 404. |

Administrator endpoints are protected by the existing backend authentication and `admin` role middleware at `/api/admin/quizzes`, `/api/admin/questions`, and `/api/admin/options`. They provide quiz list/detail/create/update/delete and publish/unpublish, question create/update/delete, and option create/update/delete. New quizzes are drafts. Publishing requires 1–100 questions, each with 2–12 options and exactly one correct option. Admin content writes use parameterized SQL and transactions where related rows change together.

The attempt snapshot keeps question and option IDs, text, explanations, point values, passing threshold, and the correct answer on the server. Public quiz/detail and active-attempt responses explicitly project only safe fields. Submission validation rejects client-supplied scores, unknown fields, repeated questions, questions outside the attempt's quiz, options outside their question, incomplete answer sets, and repeat submissions. The score is a weighted percentage (`earned points / total points`), calculated by the repository while the attempt row is locked inside the same transaction that inserts answers and completes the attempt.

`npm run db:seed` adds two original published starter quizzes with questions and options. It does not overwrite existing quiz content or publication choices, and seeding remains disabled in production.

Run the migration, seed data, and full test suite:

```powershell
npm run db:migrate
npm run db:seed
npm test
```

Manual verification:
1. Sign in as a regular user and open <http://localhost:5000/quizzes.html>. Confirm only published quizzes appear.
2. Open a quiz, start an attempt, and inspect its network responses: `isCorrect`, `is_correct`, correct-option IDs, and explanations must be absent until submission.
3. Answer every question and submit. Confirm the result, correct/incorrect labels, explanations, score, and history entry appear; reload the result link and confirm it is unchanged.
4. Open <http://localhost:5000/admin/quizzes.html> as an administrator. Create a draft quiz, add questions/options, update them, publish/unpublish, and delete content without attempts. Confirm incomplete quizzes cannot be published.
5. As a normal user, call an admin quiz endpoint and confirm 403. Try another user's attempt ID and confirm 404. The automated tests also cover client-supplied scores, duplicate answers, invalid options, cross-question options, and transactional rollback.
6. Edit a quiz after a completed attempt and confirm its saved result still shows the original content and score.

Phase 6 is complete at the secure quiz-engine exit criteria.

## Phase 7 — dashboards and achievements

Migration `009_dashboard_achievements.sql` adds stable `criteria_key` values to achievement definitions and seeds six achievement types. It does not replace or rewrite scan, learning, or quiz records.

Authenticated user endpoints:

| Endpoint | Purpose |
|---|---|
| `GET /api/dashboard/summary` | User-scoped scan, learning, quiz, awareness-score, and achievement summary. The server evaluates eligible achievements idempotently before returning this summary. |
| `GET /api/dashboard/activity` | The caller's five latest saved scans and five latest submitted quiz attempts. |

Administrator endpoints require the existing `admin` role middleware:

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/dashboard` | Aggregate user/account counts, scan risk distribution, published content counts, and quiz participation. |
| `GET /api/admin/analytics` | Aggregate indicator frequencies and provider outcome counts. It does not select URL contents, hostnames, scan IDs, or user identifiers. |

The Cyber Awareness Score is `(0.70 × average submitted quiz percentage) + (0.30 × published lesson completion percentage)`. Each input is bounded to 0–100; with no submitted quiz attempts, the API returns a `null` score and `not_enough_activity` state, which the UI presents as **“Not enough activity yet.”** This is a learning activity measure, not a measure of a person's security or phishing risk.

Achievement rules are evaluated from PostgreSQL records and use the unique `(user_id, achievement_id)` constraint with `ON CONFLICT DO NOTHING`. The rules are first scan, first completed lesson, first submitted quiz, any completed lesson in the Phishing category, five distinct completed lessons, and any submitted quiz score above 80%. Repeated scans do not create repeat awards or points.

Metric sources:
- User scan totals and high-risk scans: `url_scans`, scoped by the authenticated `user_id`; high risk means `classification = 'high'`.
- Lesson totals and completion percentage: published rows in `lessons` and the caller's completed `lesson_progress` rows.
- Average quiz percentage and participation: submitted `quiz_attempts` rows (`score IS NOT NULL`).
- Recent activity: the caller's own `url_scans` and submitted `quiz_attempts`.
- Achievements: `user_achievements` joined with `achievements`; eligibility derives from scans, lesson progress/category, and submitted quiz scores.
- Admin aggregates: `users`, `url_scans`, `scan_indicators`, published `lessons`/`quizzes`, submitted `quiz_attempts`, and grouped `threat_checks` outcomes.

Apply the migration and run the complete test suite:

```powershell
npm run db:migrate
npm test
```

Manual verification:
1. Sign in as a regular user and open <http://localhost:5000/dashboard.html>. Confirm counts match that account's own saved scans, completed lessons, and submitted quiz history.
2. With no submitted quiz, confirm the awareness score says “Not enough activity yet.” After completing a quiz, check that the displayed score uses the documented weighted formula.
3. Complete one scan, a lesson, and a quiz; reload the dashboard and verify each relevant achievement is awarded once. Repeat a scan and confirm it does not add another award.
4. Open <http://localhost:5000/admin/dashboard.html> as an administrator. Verify aggregate counts and risk/provider statuses; confirm neither dashboard API response contains URL, hostname, scan ID, or user ID fields.
5. Open the admin dashboard as a normal user and verify the API returns 403. Open the user dashboard while signed out and verify it redirects to login.

Phase 7 is complete at the dashboard data and privacy exit criteria. No leaderboard is included.

## Phase 8 — integration, QA, and documentation

The final pass adds explicit loading feedback to data-driven pages, preserves the existing empty and error states, and keeps submitted content rendered as text. No schema migration was needed: the configured development database has migrations `001`–`009` recorded. The three live end-to-end API journeys create uniquely named test accounts/content and remove those records after each run; they use a no-op threat-intelligence adapter, so tests never call Google or a submitted URL.

Run the live journeys from PowerShell after configuring `.env` and applying migrations:

```powershell
$env:RUN_LIVE_E2E = 'true'
npm run test:e2e
Remove-Item Env:\RUN_LIVE_E2E
```

The normal `npm test` command includes these test files but skips the live database journeys unless that environment variable is set. The test guide and runtime report document exact results and limits. Responsive, semantic, keyboard-focus, reduced-motion, and contrast checks are summarized in [docs/TESTING.md](docs/TESTING.md).

Phase 8 deliverables: [requirements](docs/SRS.md), [ER model](docs/ER_DIAGRAM.md), [database](docs/DATABASE.md), [API](docs/API.md), [security](docs/SECURITY.md), [testing](docs/TESTING.md), and [runtime validation](docs/runtime-validation-report.md).

### Viva demonstration and request flow

**Suggested demo sequence**
1. Register and sign in as a prepared learner account; point out that sessions are server-side and state-changing requests require CSRF protection.
2. Submit a synthetic URL such as `https://example.test/login?token=demo-only#fragment`. Show the local heuristic report, redaction, and separate external-check status. Explain that the analyzer never visits the submitted destination.
3. Open history and the saved report to show ownership-scoped persistence and that provider results are read from PostgreSQL rather than queried again.
4. Complete a published lesson, then take a published quiz. Show learning progress and dashboard updates; confirm answer explanations appear only after submission.
5. Show the user dashboard's real activity totals and awareness-score state. Use an account with no quiz attempts to demonstrate “Not enough activity yet.”
6. Sign in with a prepared administrator account and show aggregate analytics/content management; emphasize that analytics do not return private URLs or hostnames.

**Architecture/request flow**

The browser sends same-origin REST requests to Express. Middleware loads the PostgreSQL-backed session, applies CSRF/authentication/role/ownership checks, and validates inputs before a thin controller calls a service. Services implement business rules and call repositories, which use parameterized PostgreSQL queries; the shared error handler returns consistent API responses. On a scan, CyberShield parses and analyzes the URL string locally, saves that result first, and optionally sends only its origin and path to the configured threat-intelligence provider. The provider result is stored separately, so a provider error cannot discard the local report. Quiz attempts use server-held snapshots; the repository validates and scores submissions transactionally, while public responses omit answer keys until submission. Dashboards aggregate the authenticated user's own records or privacy-safe admin totals.
