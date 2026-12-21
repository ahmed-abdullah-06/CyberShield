# CyberShield — Phase Prompts

Copy and paste one complete phase prompt at a time. Do not paste all phases at once.


## PHASE 0 — Repository reconnaissance (no changes)

```text

Read `CYBERSHIELD_PROJECT_SPEC.md`, `DESIGN_SYSTEM.md`, `AGENTS.md`, `SKILLS.md`, `PLAN.md`, and `OPENCODE_MASTER_PROMPT.md` completely.

Perform Phase 0 only. I have not started implementation yet.

Inspect the repository read-only. List the files and folders, inspect existing configuration/source/SQL/documentation, identify the current stack and what is or is not implemented, and compare the repository against the project specification and design system.

Return:
1. Repository state and current stack.
2. Existing functionality, supported by inspected evidence.
3. Missing requirements and prerequisites.
4. Security, database, design, accessibility, and architecture risks.
5. Recommended implementation sequence with expected files for Phase 1.
6. Any decisions that genuinely require my input.

Do not create, modify, rename, delete, or install anything. Do not run commands that modify the repository. Wait for my approval before Phase 1.

```


## PHASE 1 — Foundation and design-system foundation

```text

The Phase 0 report has been reviewed and I approve Phase 1.

Read `PLAN.md`, `AGENTS.md`, `SKILLS.md`, `CYBERSHIELD_PROJECT_SPEC.md`, and `DESIGN_SYSTEM.md` again where relevant. Implement Phase 1 only: project foundation AND shared design-system foundation.

Before editing, list the exact files you intend to create or modify and explain their purpose. Then:
- Establish a clear frontend/backend structure appropriate to the inspected repository.
- Configure the Express application, environment validation, PostgreSQL connection, centralized error handling, and a health-check endpoint.
- Establish the frontend shell and shared navigation.
- Create `frontend/assets/css/tokens.css` using the exact supplied design tokens as the starting point.
- Create `frontend/assets/css/components.css` with reusable bento cards, buttons, form controls, badges, navigation, tables, alerts, modal, and status styles.
- Ensure page styles load tokens and components first; do not hardcode page-specific hex colors.
- Create a small style-guide/component-preview page demonstrating tokens, cards, buttons, inputs, badges, focus states, and status states.
- Add responsive baseline, semantic HTML, keyboard focus, and reduced-motion support.
- Add `.gitignore`, `.env.example`, and setup instructions as required.
- Check text/control contrast. Report any token combinations that fail; do not falsely claim WCAG AA.

Do not implement authentication, URL scanning, lessons, quizzes, or complete dashboards in this phase. Do not add unapproved frameworks or dependencies.

Run relevant checks and report exact commands/results. Explain the important files and how to start the server and view the style guide. Stop after Phase 1 and wait for approval.

```


## PHASE 2 — Database and authentication

```text

Phase 1 is complete and I approve Phase 2. Read the project documents and inspect the current code before changing it.

Implement database and authentication only:
- Design migrations for the entities and constraints in `CYBERSHIELD_PROJECT_SPEC.md`.
- Use PostgreSQL, UUIDs for major entities where appropriate, TIMESTAMPTZ, foreign keys, unique/check constraints, and indexes.
- Add safe seed data for roles/categories and clearly identified demo content only.
- Implement registration, login, logout, current-user endpoint, and profile functionality as scoped in the specification.
- Use Argon2id or bcrypt for password hashing.
- Prefer secure server-managed sessions with HttpOnly cookies and an appropriate PostgreSQL session store, or propose another secure cookie-based approach before implementation.
- Do not store auth tokens in localStorage. Implement CSRF protection where required.
- Add backend authentication, role authorization, request validation, and ownership middleware.
- Build login/register/profile screens using existing shared design-system components.
- Add tests for duplicate email, invalid login, protected endpoints, admin authorization, suspended users, and session behavior.

Before editing, list affected files. Do not implement URL analyzer, learning center, or quizzes yet. Run migrations and tests only when configured safely; never overwrite real user data. Report commands, observed results, limitations, and manual verification. Stop for approval.

```


## PHASE 3 — Local URL analyzer

```text

Phase 2 is complete and I approve Phase 3. Inspect existing code and follow the project specification and security rules.

Implement the local URL analyzer only:
- Validate URL input length and syntax.
- Accept only supported HTTP/HTTPS schemes; reject malformed and unsupported schemes.
- Parse URL strings only. Do not fetch, visit, crawl, resolve, redirect-follow, or otherwise contact submitted destinations.
- Keep URL parsing, detection rules, risk scoring, scan orchestration, and persistence in separate testable modules/services.
- Implement explainable indicators based on the specified rules and weights, using conservative thresholds and avoiding double-counting.
- Cap the local heuristic score at 100 and use the defined low/medium/high bands.
- Make clear that the score is a heuristic, not a probability or guarantee.
- Persist scan, indicators, and relevant analysis data transactionally.
- Implement `POST /api/scans`, paginated `GET /api/scans`, and ownership-protected scan report retrieval.
- Build analyzer, scan history, and scan report UI using the supplied page layouts and shared components.
- Render submitted URLs only as text with `textContent` or safe text nodes, never `innerHTML`.
- Add unit/integration tests using fabricated safe URLs.

Do not integrate an external threat-intelligence provider in this phase. Test malformed URLs, unsupported schemes, IP hosts, long URLs, many subdomains, encoding, suspicious terms, and user ownership. Report limitations and exact test results. Stop for approval.

```


## PHASE 4 — External threat intelligence

```text

Phases 1–3 are complete and I approve Phase 4. Read the provider requirements and inspect current implementation.

First evaluate candidate provider documentation and current terms, rate limits, API requirements, and URL privacy implications. Candidates listed in the specification include Google Safe Browsing, VirusTotal, and URLhaus. Do not assume their current API behavior. Present a concise comparison and recommend one provider. If I have not approved a provider, stop after the comparison and ask me to choose.

After provider approval:
- Implement a provider adapter isolated from local URL analysis.
- Keep API keys server-side in environment variables only.
- Never expose keys in frontend bundles or commit secrets.
- Normalize outcomes to `malicious`, `no_match`, `unknown`, or `error`.
- Handle timeouts, quota/rate limits, unavailable configuration, and provider failures.
- Ensure local analysis remains available even when the provider is down.
- Add a clear notice that submitted URLs may be shared with the selected third party; consider query-string privacy.
- Build the separate external status area in the analyzer/report UI.
- Add tests with mocked provider responses, not real malicious websites.

Do not label unknown/error as safe. Do not invent results. Report the provider limitations and stop for approval.

```


## PHASE 5 — Learning center

```text

Phases 1–4 are complete and I approve Phase 5. Inspect existing database/API/UI code and follow the specification.

Implement the learning center:
- Category listing and lesson listing/detail.
- Published/draft visibility; normal users must see published lessons only.
- Lesson content, difficulty, estimated reading time, and completion state.
- Persist lesson completion with uniqueness for each user/lesson.
- Add learning progress endpoints and user-facing progress UI.
- Implement admin category and lesson create/read/update/publish/unpublish/delete workflows.
- Enforce admin authorization on the backend.
- Use shared design-system cards, typography, status styles, and responsive layouts.
- Add tests for published/draft visibility, completion persistence, duplicate completion, and admin permissions.

Do not implement quizzes in this phase. Before editing, list files and migration changes. Run tests and report results. Stop for approval.

```


## PHASE 6 — Quiz engine

```text

Phases 1–5 are complete and I approve Phase 6. Inspect current quiz schema and API before changes.

Implement the quiz system:
- Published quiz listing and quiz detail.
- Single-answer multiple-choice questions initially.
- Admin management of quizzes, questions, and options.
- Quiz attempt creation and submission workflow.
- Validate that submitted questions belong to the selected quiz and each selected option belongs to its question.
- Prevent duplicate answers per question/attempt.
- Calculate score exclusively on the backend.
- Never send `is_correct` flags or answer keys to the browser before submission.
- Persist attempts and answers transactionally.
- Show explanations, results, and attempt history only after submission.
- Consider quiz versioning/snapshots so edits do not invalidate historical attempts.
- Build accessible tactile quiz options with clear selected/correct/incorrect states using shared components.
- Add tests for scoring, invalid options, cross-question options, duplicate answers, unauthorized access, and answer-key leakage.

Do not implement dashboards yet. Report affected files, migrations, tests, and manual verification. Stop for approval.

```


## PHASE 7 — Dashboards and achievements

```text

Phases 1–6 are complete and I approve Phase 7. Inspect the existing database and API contracts first.

Implement user and admin dashboards using real database-backed data:
- User totals for scans and high-risk classifications.
- Lessons completed and published lessons available.
- Average quiz score and recent attempts.
- Recent scans and learning progress.
- Cyber Awareness Score using the formula in the specification; if there are no quiz attempts, show “Not enough activity yet” rather than inventing a score.
- Achievements awarded by backend logic, not client-side manipulation.
- Admin aggregate analytics for users, scans, risk distribution, indicators, lessons, quizzes, participation, and provider operational status.
- Do not expose private URL contents in aggregate analytics.
- Build the four-column KPI bento layout and remaining dashboard cards using the design system.
- Ensure empty/loading/error states and responsive behavior.
- Add tests for calculations, ownership, aggregate privacy, and achievement awarding.

Do not add an optional leaderboard unless time and requirements justify it; ask before adding scope. Report exact data sources for every dashboard metric. Stop for approval.

```


## PHASE 8 — Integration, quality assurance, documentation and demo

```text

Phases 1–7 are complete and I approve Phase 8. Do not add major new features. Focus on integration, reliability, accessibility, and release readiness.

Perform:
- End-to-end testing of registration/login, URL scan/report/history, learning progress, quiz attempts/results, user dashboard, and admin workflows.
- API integration and error-path testing.
- Responsive checks at desktop, tablet, and mobile widths.
- Keyboard navigation and visible focus checks.
- WCAG contrast checks for key text, controls, badges, and states; document any remaining failures.
- Reduced-motion and semantic HTML checks.
- Verify all displayed statistics come from real data, not placeholders.
- Verify secrets are absent from source control and `.env` is ignored.
- Verify URL inputs are never fetched and output is safely rendered.
- Check database migrations, constraints, transactions, and ownership protections.
- Fix defects found and rerun affected tests.
- Complete README setup instructions, SRS, ER diagram, database documentation, API documentation, security notes, and testing guide.
- Prepare a concise demonstration sequence and explain the main architecture/request flows for the viva.

Do not claim completion where tests were not run. Provide a final checklist with passed/failed/not-tested status, exact commands, known limitations, and recommended demonstration steps. Stop and ask before making any optional scope additions.

```
