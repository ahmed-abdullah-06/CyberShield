# PLAN.md — CyberShield Implementation Roadmap

## Project outcome
Build CyberShield, a secure and explainable cybersecurity awareness and URL threat analysis web application for a 3–4 person university team.

## Approved stack
- HTML5, CSS3, vanilla JavaScript ES6+
- Node.js, Express.js, REST API
- PostgreSQL with parameterized SQL (`pg`)
- Git, npm, Postman or equivalent

## Required source documents
- `CYBERSHIELD_PROJECT_SPEC.md`
- `DESIGN_SYSTEM.md`
- `AGENTS.md`
- `SKILLS.md`
- `OPENCODE_MASTER_PROMPT.md`
- `PHASE_PROMPTS.docx` (human copy/paste guide)

## Phase sequence

### Phase 0 — Repository reconnaissance
Tasks:
- Read all source documents.
- Inspect repository and existing files.
- Identify existing stack, missing pieces, conflicts, risks, and dependencies.
- Propose a file-level implementation plan.
Constraints: no file changes, installs, or destructive commands.
Exit criteria: user understands repository state and approves Phase 1.

### Phase 1 — Foundation and design system
Tasks:
- Establish frontend/backend structure without unnecessary complexity.
- Configure Express, environment validation, PostgreSQL connection, centralized errors, and health endpoint.
- Create frontend shell and shared navigation.
- Implement `frontend/assets/css/tokens.css` from the design system.
- Implement `frontend/assets/css/components.css`.
- Create a style-guide/component-preview page.
- Establish responsive and accessible baseline.
- Add `.gitignore`, `.env.example`, and setup documentation.
Exit criteria:
- Server starts.
- Database connection can be verified.
- Health endpoint works.
- Frontend can reach backend.
- Shared CSS loads on a style-guide page.
- Core components render consistently and are keyboard usable.
- No secrets are committed.

### Phase 2 — Database and authentication
Tasks:
- Design and implement migrations for required entities.
- Add seed data for roles/categories and safe demo content.
- Implement registration, login, logout, current-user endpoint, profile.
- Hash passwords and implement secure cookie-based authentication.
- Add authentication, authorization, validation, and ownership middleware.
- Build login/register/profile screens using shared components.
Exit criteria:
- Registration/login/logout work.
- Protected endpoints reject unauthenticated users.
- Normal users cannot access admin routes.
- Ownership checks work.
- Tests pass.

### Phase 3 — Local URL analyzer
Tasks:
- Validate and parse URL strings only.
- Implement deterministic indicators and conservative scoring.
- Persist scan, indicators, and report data transactionally.
- Add scan submission, history, and report APIs.
- Build analyzer, scan history, and report UI using design-system layouts.
- Add tests for valid, malformed, unsupported, IP-host, long, encoded, and suspicious-pattern URLs.
Exit criteria:
- Local analysis works without external API keys.
- Reports are saved and retrieved only by their owner.
- No user URL is fetched/resolved/visited.
- Results explain heuristic limitations.

### Phase 4 — External threat intelligence
Tasks:
- Evaluate current provider documentation, terms, quotas, and privacy implications.
- Ask user to approve provider choice if not already decided.
- Implement provider adapter, backend-only secret handling, timeouts, and normalized statuses.
- Add privacy notice and clear unconfigured/error states.
- Test with mocked provider responses.
Exit criteria:
- Local analyzer works independently.
- Provider outcomes distinguish malicious, no_match, unknown, and error.
- Provider failures do not break local analysis.
- No fabricated results or exposed API keys.

### Phase 5 — Learning center
Tasks:
- Categories and published/draft lessons.
- Lesson detail and completion tracking.
- Progress APIs and frontend.
- Admin category/lesson management.
Exit criteria:
- Users see published content only.
- Completion persists once per user/lesson.
- Admin CRUD is authorized and tested.

### Phase 6 — Quiz engine
Tasks:
- Published quiz browsing and quiz details.
- Questions/options management.
- Quiz attempt and submission workflow.
- Backend scoring and answer validation.
- Attempt history and explanations.
- Admin quiz management.
Exit criteria:
- Correct answers are not leaked before submission.
- Score is calculated server-side.
- Invalid/cross-question options are rejected.
- Attempts and answers persist transactionally.

### Phase 7 — Dashboards and achievements
Tasks:
- User dashboard backed by actual database records.
- Cyber Awareness Score with transparent formula and no misleading empty-state score.
- Admin aggregate analytics.
- Backend-awarded achievements.
Exit criteria:
- Dashboard figures are real and correctly scoped.
- No private URL contents are exposed in aggregate analytics.
- Empty states are handled.

### Phase 8 — Integration, QA, responsive polish, documentation
Tasks:
- Test all primary end-to-end workflows.
- Check responsive layouts, keyboard navigation, focus states, and contrast.
- Fix integration defects.
- Complete README, SRS, ER diagram, database/API/security/testing docs.
- Prepare demo data and viva explanation.
Exit criteria:
- Fresh setup works from documentation.
- Main workflows work end-to-end.
- Tests and manual checks are reported honestly.
- Team can explain architecture and key code paths.

## Cross-phase rules
- One phase at a time; user approval required before the next major phase.
- Every phase starts with a plan and affected-file list.
- Every phase ends with changed files, commands run, observed test results, limitations, and manual verification steps.
- Preserve existing working code.
- No fake production metrics.
- No submitted-URL fetching in the initial analyzer.
- Do not call a UI-only feature complete.
