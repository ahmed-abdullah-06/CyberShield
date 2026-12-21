# CyberShield — Project Specification
## Full-Stack Cybersecurity Awareness & URL Threat Analysis Platform

**Document type:** Project brief / implementation specification for OpenCode  
**Project name:** CyberShield  
**Project title:** CyberShield — Cybersecurity Awareness & URL Threat Analysis Platform  
**Project category:** Web Technology semester project  
**Team size:** 3–4 members  
**Status:** Initial approved specification; implementation details may be refined when necessary.

---

# 1. Instructions for AI coding agents

Treat this document as the primary product and technical specification for the CyberShield project.

Before changing code:

1. Inspect the entire existing repository and identify its current structure, framework, dependencies, and implementation status.
2. Read this document completely.
3. Preserve working code. Do not replace or rewrite the project simply because a different structure is preferred.
4. If the repository is empty, initialize the project using the architecture in this document.
5. Implement the application in small, verifiable phases. Do not attempt to generate the entire application in one pass.
6. Before each phase, state what you intend to change and which files will be affected.
7. After each phase, run relevant checks, fix errors, and summarize what works and what remains.
8. Do not claim a feature is complete unless it is implemented and tested.
9. Do not invent API keys, provider responses, credentials, or successful test results.
10. If a requirement is ambiguous, make a conservative, documented choice. Ask the user only when a decision blocks safe or correct implementation.

The application must remain understandable to a university student who needs to explain the code in a project demonstration and viva. Prefer clear, maintainable code over unnecessary abstraction.

---

# 2. Product overview

CyberShield is a web application that combines:

1. **URL threat analysis:** Users submit a URL and receive a report containing URL characteristics, suspicious indicators, a local risk score, and an external threat-intelligence result when available.
2. **Cybersecurity education:** Users read learning modules, complete quizzes, and track their progress.
3. **Administration:** Administrators manage users, lessons, quizzes, and platform-level statistics.

CyberShield is an educational URL analysis and awareness platform. It is **not** an antivirus, a browser security product, or a guarantee that a website is safe.

## 2.1 Problem statement

Internet users can be deceived by phishing pages, fraudulent domains, misleading links, and other online threats. Many users do not know how to inspect a suspicious URL or recognize common phishing techniques.

CyberShield aims to help users understand potential URL risks and improve their cybersecurity awareness through explainable URL analysis, threat-intelligence lookups, learning modules, and quizzes.

## 2.2 Primary objectives

- Analyze URL strings for suspicious characteristics.
- Explain which indicators were detected and why they matter.
- Query an external threat-intelligence provider when configured.
- Clearly separate local heuristic findings from external reputation results.
- Save a user's scan history.
- Provide cybersecurity lessons and quizzes.
- Track learning progress and quiz performance.
- Provide administrative content management and aggregate analytics.
- Protect user accounts and user-specific data.

## 2.3 Out of scope for the initial release

Do not implement these unless explicitly requested later:

- Running or detonating malware.
- Downloading or executing content from submitted URLs.
- Guaranteeing detection of all phishing or zero-day websites.
- Browser extension or real-time browser protection.
- Automated website takedowns.
- Machine-learning classification as a required feature.
- Visiting arbitrary submitted URLs from the application server.

---

# 3. Required technology stack

Use the following stack unless the repository already contains a working equivalent that should be preserved.

## Frontend

- HTML5
- CSS3
- Vanilla JavaScript (ES6+)
- Fetch API for backend requests
- Responsive layout for desktop, tablet, and mobile

Do not introduce React, Vue, Angular, or another frontend framework unless the user explicitly approves the change. This is a Web Technology course project that specifically requires HTML, CSS, and JavaScript.

## Backend

- Node.js
- Express.js
- REST API
- Clear separation between routes, controllers, services, and middleware

## Database

- PostgreSQL
- SQL migrations or versioned schema scripts
- Parameterized queries
- Foreign keys, unique constraints, check constraints, and indexes where appropriate

## Supporting tools

- Git and GitHub
- Postman or an equivalent API client for testing
- `.env` for local secrets and configuration
- `npm` for dependency management

Use a PostgreSQL driver such as `pg`. Do not add an ORM unless the user approves it or the existing repository already uses one.

---

# 4. User roles

## 4.1 Visitor

A visitor who is not logged in.

Permitted actions:
- View the public landing page.
- View public information about CyberShield.
- Register.
- Log in.

Do not permit visitors to access private scan history, personal dashboards, or administrative functions.

## 4.2 Registered user

Permitted actions:
- View and update their profile.
- Submit URLs for analysis.
- View their own scan reports and history.
- Browse published learning modules.
- Mark lessons as completed.
- Take published quizzes.
- View their own quiz attempts and results.
- View their learning progress and achievements.

A user must never be able to read, edit, or delete another user's private records by changing an ID in a request.

## 4.3 Administrator

Permitted actions:
- View administrative dashboard statistics.
- Manage users and account status.
- Create, edit, publish, unpublish, and delete learning content.
- Manage quiz definitions, questions, and options.
- View aggregate platform analytics.
- Review operational errors and provider availability where appropriate.

Admin authorization must be enforced on the backend, not merely by hiding frontend links.

---

# 5. Functional requirements

## 5.1 Authentication and account management

- Registration with name, email, and password.
- Login and logout.
- Secure password hashing using Argon2id or bcrypt.
- Unique email addresses.
- Input validation on both frontend and backend.
- Protected routes.
- Role-based authorization.
- Profile viewing and editing.
- Account activation/suspension by administrators.
- Password reset only if a safe email/reset-token workflow is configured. Do not create a fake reset flow that claims an email was sent when it was not.

Use secure authentication. Prefer server-managed sessions with secure, HttpOnly cookies and an appropriate PostgreSQL session store, or use a carefully implemented HttpOnly-cookie JWT design. Do not store authentication tokens in localStorage. Document the chosen approach and implement CSRF protection where required by the chosen cookie strategy.

## 5.2 URL analyzer

The analyzer is the central technical feature.

Users can:
- Enter a URL.
- Submit it for analysis.
- View the local analysis result.
- View the external reputation result, if available.
- View detected indicators and explanations.
- View their own scan history.
- Open a previous scan report.

The backend should parse and inspect the URL string without visiting the submitted website.

Analyze relevant characteristics such as:
- URL scheme/protocol.
- Hostname and domain.
- Whether the hostname is an IP address.
- Subdomain count.
- URL length.
- Unusual character patterns.
- Percent-encoded characters.
- Suspicious keyword combinations.
- Known URL shortener domains.
- Potentially deceptive domain patterns, implemented conservatively.
- Punycode/IDN indicators where feasible.

Important interpretation rules:
- HTTPS does not prove a site is legitimate.
- HTTP alone does not prove a site is malicious.
- Keywords such as `login`, `verify`, or `secure` are not proof of phishing.
- URL shorteners are not automatically malicious.
- A clean external lookup does not prove a URL is safe.
- A provider error or unavailable result must never be represented as a clean result.
- The UI must explain that the result is an estimate based on available signals.

## 5.3 Local detection engine

Keep the detection engine independent from Express route handlers.

Suggested service responsibilities:

- `urlParser`: validate and parse URL components.
- `detectionEngine`: run detection rules and return structured indicators.
- `riskScoring`: calculate a local heuristic score.
- `threatIntelligence`: query configured external providers.
- `scanService`: orchestrate analysis and persistence.

Each indicator should include:
- Stable rule code.
- Human-readable title.
- Explanation.
- Severity.
- Points or weight.
- Optional evidence that is safe to display.

Suggested initial rules and illustrative weights:

| Rule code | Description | Illustrative points |
|---|---|---:|
| `IP_HOSTNAME` | Hostname is an IP address | 25 |
| `HTTP_SCHEME` | URL uses HTTP rather than HTTPS | 10 |
| `MANY_SUBDOMAINS` | Unusually many subdomain labels | 10 |
| `LONG_URL` | URL exceeds a configurable length threshold | 5 |
| `SUSPICIOUS_ENCODING` | Unusual encoding pattern | 10 |
| `SUSPICIOUS_KEYWORDS` | Concerning combination of URL terms | 5 |
| `KNOWN_SHORTENER` | Host is a known URL shortener | 5 |
| `DECEPTIVE_DOMAIN_PATTERN` | Potentially deceptive domain structure | 20 |

These weights are initial demonstration values, not validated probabilities. Keep rules and thresholds configurable. Avoid double-counting strongly overlapping indicators. Cap the local score at 100.

Suggested local score bands:
- 0–29: Low number of suspicious indicators.
- 30–59: Medium number of suspicious indicators.
- 60–100: High number of suspicious indicators.

Do not label a score of 0 as “guaranteed safe.” Prefer “No major suspicious indicators detected.”

The report must show the local heuristic score separately from external provider findings.

## 5.4 External threat intelligence

Implement a provider-adapter design so providers can be added or replaced without changing the analyzer's core logic.

Potential providers to evaluate:
- Google Safe Browsing
- VirusTotal
- URLhaus

Before implementing a provider:
- Check its current API documentation and terms.
- Confirm whether an API key is required.
- Confirm rate limits and usage restrictions.
- Confirm whether submitted URLs are shared or retained by the provider.
- Keep API keys on the backend in environment variables.
- Never expose provider keys in browser JavaScript or source control.

Normalize provider outcomes into:
- `malicious`
- `no_match`
- `unknown`
- `error`

A provider result should also record provider name, check time, and a safe reference or summary where available.

If no API key is configured, the application must still work. Display an honest state such as “External reputation check not configured.” Do not fabricate a provider result.

If a provider is unavailable, preserve the local analysis result and show that external verification failed or is unavailable.

Do not send a submitted URL to a third party without clearly informing the user. URLs can contain private tokens or personal data. Provide a suitable notice and avoid sending sensitive query strings when the provider workflow permits safer handling.

## 5.5 Scan history and reports

- Save each analysis as a scan record.
- Save each detected indicator separately.
- Save each provider check separately.
- Show the user's scan history, newest first.
- Support pagination.
- Allow opening an individual report.
- Enforce ownership checks on every scan lookup.
- Avoid retaining unnecessary sensitive URL query parameters.
- Do not log full sensitive URLs in application logs.

## 5.6 Learning center

Initial learning categories:
- Phishing
- Password Security
- Malware
- Online Privacy
- Social Engineering
- Web Security

Features:
- Browse published categories and lessons.
- View lesson content.
- Show estimated reading time and difficulty.
- Mark lessons complete.
- Show lesson completion progress.
- Allow administrators to create, edit, publish, unpublish, and delete lessons.

Only published content should be visible to normal users.

## 5.7 Quiz system

Features:
- Browse published quizzes.
- Support single-answer multiple-choice questions initially.
- Display questions and options.
- Submit answers to the backend.
- Calculate the score on the backend.
- Store quiz attempts and submitted answers.
- Show explanations after submission.
- Show previous attempts and performance.
- Allow administrators to manage quizzes, questions, and options.

Security requirements:
- Never send `is_correct` flags to the browser before an attempt is submitted.
- Never trust a score calculated by frontend JavaScript.
- Validate that every submitted question belongs to the selected quiz.
- Validate that each selected option belongs to its question.
- Prevent duplicate answers for one question in one attempt.
- Consider quiz versioning or question snapshots so editing a published quiz does not corrupt historical attempt interpretation.

## 5.8 User dashboard

Display:
- Total URLs analyzed by the user.
- Count of scans with high local risk indicators.
- Lessons completed.
- Published lessons available.
- Average quiz score.
- Cyber Awareness Score.
- Recent scans.
- Recent quiz attempts.
- Learning progress.
- Earned achievements.

Define Cyber Awareness Score transparently. Initial proposed formula:

`Cyber Awareness Score = (0.70 × average quiz percentage) + (0.30 × lesson completion percentage)`

Both inputs must be between 0 and 100. If the user has no quiz attempts, display an appropriate “Not enough activity yet” state rather than silently assigning a misleading score.

This score measures learning activity and quiz performance. It is not a measure of a user's actual security or likelihood of being phished.

## 5.9 Administrator dashboard

Display aggregate statistics:
- Total registered users.
- Active users.
- Total URL scans.
- Distribution of local risk classifications.
- Most common detected indicators.
- Published lessons.
- Published quizzes.
- Quiz participation and average scores.
- External provider availability/error counts.

Admin content management:
- User management.
- Category management.
- Lesson management.
- Quiz management.
- Question and option management.

Do not expose private user URL contents in aggregate analytics.

## 5.10 Achievements and leaderboard

Possible achievements:
- First Scan
- First Lesson Completed
- First Quiz Completed
- Phishing Basics Completed
- Five Lessons Completed
- Quiz Score Above 80%

Achievements should be awarded by backend logic. Do not award points for repeated scans or other activity that encourages spam.

A leaderboard is optional. If implemented, show only appropriate public profile information and avoid exposing email addresses.

---

# 6. Non-functional requirements

- **Security:** Validate inputs, hash passwords, use parameterized SQL, enforce authorization, and protect cookies.
- **Privacy:** Minimize retention of sensitive URLs and avoid unnecessary third-party sharing.
- **Reliability:** External provider failure must not break local URL analysis.
- **Usability:** Use clear language understandable to non-specialist users.
- **Responsiveness:** Support desktop, tablet, and mobile layouts.
- **Maintainability:** Separate routes, controllers, services, middleware, and database access.
- **Performance:** Paginate histories and index common lookup columns.
- **Accessibility:** Use semantic HTML, labels, keyboard-accessible controls, and adequate contrast.
- **Data integrity:** Use foreign keys, unique constraints, check constraints, and transactions.
- **Testability:** Keep detection rules deterministic and independently testable.

---

# 7. Database design

Use PostgreSQL. Use UUID primary keys for major entities and integer keys for small lookup tables where appropriate.

The initial logical model includes these entities:

1. `roles`
2. `users`
3. `url_scans`
4. `scan_indicators`
5. `threat_checks`
6. `categories`
7. `lessons`
8. `lesson_progress`
9. `quizzes`
10. `questions`
11. `options`
12. `quiz_attempts`
13. `quiz_answers`
14. `achievements`
15. `user_achievements`

Additional tables may be added when justified, such as:
- `audit_logs`
- `password_reset_tokens`
- `quiz_versions`
- `provider_status`

Do not add tables merely to make the schema look larger.

## 7.1 Relationships

- One role has many users.
- One user has many URL scans.
- One URL scan has many scan indicators.
- One URL scan may have multiple threat checks.
- One category has many lessons.
- Users and lessons have a many-to-many relationship resolved by `lesson_progress`.
- One quiz has many questions.
- One question has many options.
- One user has many quiz attempts.
- One quiz has many quiz attempts.
- One quiz attempt has many quiz answers.
- One question can appear in many quiz answers across attempts.
- One user can earn many achievements.
- One achievement can be earned by many users; `user_achievements` resolves this many-to-many relationship.

## 7.2 Required data constraints

- `users.email` must be unique.
- `roles.role_name` must be unique.
- `url_scans.risk_score` must be between 0 and 100 when present.
- `lesson_progress` must be unique for `(user_id, lesson_id)`.
- `user_achievements` must be unique for `(user_id, achievement_id)`.
- `quiz_answers` must be unique for `(attempt_id, question_id)`.
- A selected quiz option must belong to the question being answered.
- A quiz answer's question must belong to the quiz associated with its attempt; enforce this in backend validation or a suitable database design.
- Required fields must use `NOT NULL`.
- Use transactions when creating a scan and its related indicators/provider checks, and when submitting quiz attempts and answers.

## 7.3 Database implementation notes

- Use `TIMESTAMPTZ` for timestamps.
- Use `NUMERIC` for percentage scores where fractional values are required.
- Use `CHECK` constraints for score ranges and allowed states.
- Add indexes for user scan history, scan indicator lookup, provider checks, lesson category, user progress, and quiz attempt lookup.
- Use migrations or versioned SQL scripts. Do not make undocumented manual schema changes.
- Use seed data for initial roles, categories, sample lessons, sample quizzes, and development-only test accounts.
- Never commit real passwords, API keys, or production personal data.

---

# 8. Proposed ER diagram

Use this Mermaid ER diagram as the initial logical model. Update it if the implemented schema changes.

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o{ URL_SCANS : submits
    URL_SCANS ||--o{ SCAN_INDICATORS : contains
    URL_SCANS ||--o{ THREAT_CHECKS : checks

    CATEGORIES ||--o{ LESSONS : contains
    USERS ||--o{ LESSON_PROGRESS : tracks
    LESSONS ||--o{ LESSON_PROGRESS : records

    QUIZZES ||--o{ QUESTIONS : contains
    QUESTIONS ||--o{ OPTIONS : has

    USERS ||--o{ QUIZ_ATTEMPTS : makes
    QUIZZES ||--o{ QUIZ_ATTEMPTS : receives
    QUIZ_ATTEMPTS ||--o{ QUIZ_ANSWERS : contains
    QUESTIONS ||--o{ QUIZ_ANSWERS : answered
    OPTIONS ||--o{ QUIZ_ANSWERS : selected

    USERS ||--o{ USER_ACHIEVEMENTS : earns
    ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : awarded
```

---

# 9. Proposed database schema details

The following are the intended fields. The implementation agent should create valid PostgreSQL migrations and may add necessary fields such as `updated_at`, publication timestamps, status columns, and indexes.

## roles
- `role_id` — primary key
- `role_name` — unique, required

## users
- `user_id` — UUID primary key
- `role_id` — foreign key to roles
- `name` — required
- `email` — unique, required
- `password_hash` — required
- `is_active` — boolean
- `created_at`
- `updated_at`

## url_scans
- `scan_id` — UUID primary key
- `user_id` — foreign key to users
- `submitted_url` — required
- `normalized_url`
- `risk_score` — integer, 0–100
- `classification`
- `analysis_status`
- `created_at`

## scan_indicators
- `indicator_id` — UUID primary key
- `scan_id` — foreign key to url_scans
- `indicator_type`
- `description`
- `severity`
- `points`
- `detected_at`

## threat_checks
- `check_id` — UUID primary key
- `scan_id` — foreign key to url_scans
- `provider`
- `result`
- `source_reference`
- `error_message`
- `checked_at`

## categories
- `category_id` — primary key
- `category_name` — unique
- `description`

## lessons
- `lesson_id` — UUID primary key
- `category_id` — foreign key to categories
- `title`
- `description`
- `content`
- `difficulty`
- `estimated_minutes`
- `is_published`
- `created_at`
- `updated_at`

## lesson_progress
- `progress_id` — UUID primary key
- `user_id` — foreign key to users
- `lesson_id` — foreign key to lessons
- `completed`
- `completed_at`
- unique `(user_id, lesson_id)`

## quizzes
- `quiz_id` — UUID primary key
- `title`
- `description`
- `difficulty`
- `passing_score`
- `is_published`
- `created_at`
- `updated_at`

## questions
- `question_id` — UUID primary key
- `quiz_id` — foreign key to quizzes
- `question_text`
- `explanation`
- `points`
- `display_order`

## options
- `option_id` — UUID primary key
- `question_id` — foreign key to questions
- `option_text`
- `is_correct`

## quiz_attempts
- `attempt_id` — UUID primary key
- `user_id` — foreign key to users
- `quiz_id` — foreign key to quizzes
- `score`
- `total_questions`
- `correct_answers`
- `completed_at`

## quiz_answers
- `answer_id` — UUID primary key
- `attempt_id` — foreign key to quiz_attempts
- `question_id` — foreign key to questions
- `selected_option_id` — nullable foreign key to options
- `is_correct`
- unique `(attempt_id, question_id)`

## achievements
- `achievement_id` — UUID primary key
- `title` — unique
- `description`
- `points`
- `icon`

## user_achievements
- `user_achievement_id` — UUID primary key
- `user_id` — foreign key to users
- `achievement_id` — foreign key to achievements
- `earned_at`
- unique `(user_id, achievement_id)`

---

# 10. API design

Use versioned REST routes under `/api`.

Suggested endpoints:

## Authentication
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

## User
- `GET /api/users/profile`
- `PATCH /api/users/profile`

## URL analysis
- `POST /api/scans`
- `GET /api/scans`
- `GET /api/scans/:scanId`
- `DELETE /api/scans/:scanId` (only if user-owned scan deletion is supported)

## Learning
- `GET /api/categories`
- `GET /api/lessons`
- `GET /api/lessons/:lessonId`
- `POST /api/lessons/:lessonId/complete`
- `GET /api/learning/progress`

## Quizzes
- `GET /api/quizzes`
- `GET /api/quizzes/:quizId`
- `POST /api/quizzes/:quizId/attempts`
- `POST /api/quiz-attempts/:attemptId/submit`
- `GET /api/quiz-attempts`
- `GET /api/quiz-attempts/:attemptId`

## Dashboard
- `GET /api/dashboard/summary`
- `GET /api/dashboard/activity`

## Admin
- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:userId/status`
- CRUD endpoints for categories and lessons
- CRUD endpoints for quizzes, questions, and options
- `GET /api/admin/analytics`

For every endpoint:
- Validate request parameters and body.
- Authenticate where required.
- Authorize the requested action.
- Return consistent JSON.
- Use appropriate HTTP status codes.
- Avoid leaking stack traces or secrets.
- Add pagination to list endpoints.
- Enforce record ownership.

---

# 11. Suggested backend architecture

Use a modular structure similar to:

```text
backend/
  src/
    config/
      database.js
      env.js
    routes/
      auth.routes.js
      user.routes.js
      scan.routes.js
      learning.routes.js
      quiz.routes.js
      dashboard.routes.js
      admin.routes.js
    controllers/
      auth.controller.js
      user.controller.js
      scan.controller.js
      learning.controller.js
      quiz.controller.js
      dashboard.controller.js
      admin.controller.js
    services/
      url-parser.service.js
      detection-engine.service.js
      risk-scoring.service.js
      threat-intelligence.service.js
      scan.service.js
      quiz-scoring.service.js
      achievement.service.js
    repositories/
      user.repository.js
      scan.repository.js
      learning.repository.js
      quiz.repository.js
    middleware/
      authenticate.js
      authorize.js
      validate.js
      rate-limit.js
      error-handler.js
    validators/
    app.js
    server.js
  tests/
```

This is a suggested structure, not a reason to rewrite an existing working repository.

Frontend suggestion:

```text
frontend/
  index.html
  login.html
  register.html
  dashboard.html
  analyzer.html
  scan-report.html
  learning.html
  lesson.html
  quizzes.html
  quiz.html
  profile.html
  admin/
  assets/
    css/
    js/
    images/
```

Keep frontend JavaScript organized by page or feature. Avoid putting the entire application in one large script.

---

# 12. UI and UX direction

The visual identity should feel like a credible cybersecurity product, not a school exercise.

Suggested design direction:
- Dark navy or charcoal base with a restrained cyan/blue accent.
- Clear typography and strong spacing.
- Professional cards and data tables.
- Consistent status colors for low, medium, and high risk.
- Responsive navigation.
- Accessible labels and keyboard navigation.
- Clear loading, empty, success, and error states.
- Avoid excessive gradients, glowing effects, animations, and decorative hacker imagery.
- Do not use fake statistics in a live dashboard. Use seed data only in clearly identified development/demo environments.

Required pages:
1. Public landing page
2. Registration
3. Login
4. User dashboard
5. URL analyzer
6. Scan report
7. Scan history
8. Learning center
9. Lesson detail
10. Quiz list
11. Quiz attempt/result
12. User profile
13. Admin dashboard
14. Admin user management
15. Admin lesson/category management
16. Admin quiz/question management

---

# 13. Critical URL analysis security requirements

This application accepts untrusted URLs. Treat every submitted URL as hostile input.

For the initial implementation:
- Parse URL strings; do not fetch or visit submitted URLs.
- Accept only explicitly supported schemes, normally `http` and `https`.
- Reject malformed URLs and unsupported schemes.
- Limit input length.
- Normalize cautiously; preserve the original submitted value for the report where appropriate.
- Do not execute JavaScript or HTML from submitted URLs.
- Do not render a submitted URL as trusted HTML.
- Escape output and use safe DOM APIs such as `textContent`.
- Do not automatically follow redirects.
- Do not resolve arbitrary hostnames merely to score a URL.
- Do not make backend HTTP requests to user-submitted destinations.

If a future feature needs to fetch or resolve a submitted URL, stop and design SSRF protections first. At minimum, block loopback, private, link-local, reserved, and internal network destinations; revalidate every redirect; defend against DNS rebinding; apply strict timeouts and response-size limits; and isolate outbound requests. Do not treat a simple hostname string check as sufficient SSRF protection.

External threat-intelligence requests must use the provider's documented API, not arbitrary URL fetching.

---

# 14. Error handling and response conventions

Use a consistent JSON response shape.

Success example:

```json
{
  "success": true,
  "message": "Scan completed",
  "data": {}
}
```

Error example:

```json
{
  "success": false,
  "message": "The submitted URL is invalid",
  "code": "INVALID_URL"
}
```

Use centralized error-handling middleware.

Never return:
- Database credentials.
- API keys.
- Password hashes.
- Full internal stack traces in production responses.
- Other users' private records.

Log technical details safely on the server, with sensitive data redacted.

---

# 15. Testing requirements

At minimum, test:

## Authentication
- Valid registration.
- Duplicate email rejection.
- Invalid login.
- Protected endpoint without authentication.
- Normal user attempting an admin endpoint.
- Suspended user attempting access.

## URL analyzer
- Valid HTTP URL.
- Valid HTTPS URL.
- Malformed URL.
- Unsupported scheme such as `file:`.
- IP-based hostname.
- Long URL.
- Many subdomains.
- Encoded characters.
- URL containing suspicious terms.
- URL with Unicode or punycode hostname.
- Provider unavailable.
- Provider returns malicious.
- Provider returns no match.
- Provider returns unknown.

Do not use live malicious websites as test targets. Use safe, fabricated test strings and mocked provider responses.

## Data ownership
- User A cannot retrieve User B's scan.
- User A cannot delete User B's scan.
- User cannot modify admin content.

## Learning and quizzes
- Published lesson visible to user.
- Draft lesson hidden from user.
- Lesson completion stored once per user/lesson.
- Correct quiz scoring.
- Invalid option rejected.
- Option belonging to another question rejected.
- Frontend cannot choose its own score.

## General
- Database connection failure.
- Validation errors.
- Pagination.
- Empty dashboard.
- Responsive layout.
- API provider timeout and error handling.

---

# 16. Implementation phases

Work in these phases. Do not skip ahead without a working foundation.

## Phase 0 — Repository inspection and plan

- Inspect repository and existing files.
- Identify existing stack and implementation.
- Report what already exists.
- Identify missing requirements.
- Propose a concise implementation plan.
- Do not make destructive changes.

**Exit criteria:** The user understands the current repository state and the proposed next steps.

## Phase 1 — Project foundation

- Initialize or repair project structure.
- Configure Express.
- Configure PostgreSQL connection.
- Configure environment variables.
- Add centralized error handling.
- Add health-check endpoint.
- Add basic frontend shell.
- Add setup documentation.

**Exit criteria:** Server starts, database connects, health endpoint works, and frontend can reach the backend.

## Phase 2 — Database and authentication

- Create migrations/schema.
- Add seed data for roles and categories.
- Implement registration, login, logout, and current-user endpoint.
- Add secure password hashing.
- Add authentication and role middleware.
- Test authorization and record ownership.

**Exit criteria:** User and admin access work and are tested.

## Phase 3 — Local URL analyzer

- Implement URL parsing.
- Implement deterministic detection rules.
- Implement risk scoring.
- Implement scan persistence.
- Implement report endpoint and scan history.
- Add unit and integration tests.

**Exit criteria:** A URL can be analyzed without external APIs and a complete report is saved and retrieved securely.

## Phase 4 — External threat intelligence

- Select and document a provider.
- Implement provider adapter.
- Configure API key through environment variables.
- Normalize provider outcomes.
- Handle timeout, quota, no-match, unknown, and error states.
- Add user-facing privacy notice.
- Test with mocked provider responses.

**Exit criteria:** External verification works when configured and graceful degradation works when unavailable.

## Phase 5 — Learning center

- Implement categories and lessons.
- Implement published/draft visibility.
- Implement lesson progress.
- Implement admin content management.
- Add tests.

**Exit criteria:** Admin can manage lessons and users can complete and track them.

## Phase 6 — Quiz engine

- Implement quizzes, questions, and options.
- Implement quiz attempt workflow.
- Calculate scores on the backend.
- Store answers and attempts transactionally.
- Add explanations and attempt history.
- Add admin quiz management.
- Add tests.

**Exit criteria:** Quiz results are calculated securely on the server and stored correctly.

## Phase 7 — Dashboards and achievements

- Implement user dashboard statistics.
- Implement Cyber Awareness Score.
- Implement admin aggregate analytics.
- Implement achievements.
- Add optional leaderboard if time permits.

**Exit criteria:** Dashboard data comes from real database records, not hardcoded values.

## Phase 8 — UI polish, integration, and documentation

- Complete responsive design.
- Add loading, empty, and error states.
- Perform end-to-end testing.
- Fix integration issues.
- Write README and setup instructions.
- Document database schema and API routes.
- Prepare demonstration data and presentation workflow.

**Exit criteria:** A new developer can install and run the application using the documentation, and the main workflows work end-to-end.

---

# 17. Team responsibilities

For a four-person team:

| Member | Primary ownership |
|---|---|
| Member 1 | HTML/CSS UI, responsive design, page layouts |
| Member 2 | Frontend JavaScript, API integration, learning and quiz UI |
| Member 3 | Express backend, authentication, URL analysis services |
| Member 4 | PostgreSQL schema, migrations, SQL, testing, admin workflows and documentation |

For a three-person team, combine database/testing with backend, and distribute admin functionality across the team.

All members must understand the overall system, database relationships, and main request flows. Do not create isolated components that nobody else can explain.

---

# 18. Definition of done

A feature is complete only when:

1. Its requirements are implemented.
2. Its frontend and backend are connected where applicable.
3. Inputs are validated.
4. Authentication and authorization are enforced.
5. Database changes are migrated and documented.
6. Success and failure states are handled.
7. Relevant tests pass.
8. No secrets are committed.
9. The feature is documented.
10. The user can demonstrate it.

Do not mark a feature complete merely because its UI exists.

---

# 19. Environment configuration

Create `.env.example` with placeholders only. Never commit `.env`.

Suggested variables:

```env
NODE_ENV=development
PORT=5000

DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/cybershield

SESSION_SECRET=replace_with_a_long_random_secret

THREAT_INTEL_PROVIDER=none
THREAT_INTEL_API_KEY=
THREAT_INTEL_BASE_URL=

FRONTEND_ORIGIN=http://localhost:5500
```

Adapt variables to the actual authentication and provider implementation. Do not assume a provider's base URL or endpoint without consulting its documentation.

---

# 20. Documentation deliverables

The repository should eventually include:

- `README.md` — installation and run instructions.
- `docs/SRS.md` — software requirements specification.
- `docs/ER_DIAGRAM.md` or an exported ER diagram.
- `docs/DATABASE.md` — tables, keys, constraints, and relationships.
- `docs/API.md` — API endpoints and request/response examples.
- `docs/SECURITY.md` — threat model and security decisions.
- `docs/TESTING.md` — test instructions and coverage summary.
- `database/migrations/` — versioned schema changes.
- `.env.example` — safe configuration template.

---

# 21. Final product principle

CyberShield must be a working, explainable, secure, and demonstrable full-stack application.

Prioritize:
1. Correctness over feature count.
2. Explainable URL analysis over exaggerated detection claims.
3. Real database-backed functionality over static mock dashboards.
4. Secure server-side validation and authorization over frontend-only checks.
5. Maintainable code over unnecessary complexity.
6. A reliable local analyzer over dependence on an external API.

When in doubt, choose the simplest implementation that satisfies the requirement safely and can be explained by the student team.
