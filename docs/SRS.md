# CyberShield Software Requirements Specification

## 1. Purpose and scope

CyberShield is a same-origin web application for cybersecurity awareness, text-only URL analysis, and personal learning progress. It serves static HTML/CSS/vanilla JavaScript from an Express application, stores application data in PostgreSQL, and optionally consults Google Safe Browsing through a server-side adapter.

The analyzer does not visit or resolve a submitted destination. Local risk indicators are explainable heuristics, not probabilities or guarantees. Optional third-party reputation is shown separately from the local score.

## 2. Users and operating environment

| Actor | Capabilities |
|---|---|
| Visitor | Register and log in. |
| Authenticated user | Manage their profile; analyze URLs; read their scan history/reports; browse published learning content; complete lessons; take published quizzes; see personal progress, attempts, and achievements. |
| Administrator | All authenticated functions plus account status, category/lesson/quiz/question/option management, publication controls, and aggregate analytics. |

The application requires Node.js 22.9+ and PostgreSQL for persistent operation. Express serves both `/api` and the frontend on the same origin. External threat intelligence is optional.

## 3. Functional requirements

### Accounts and authorization

- **FR-01:** Register with a name, unique email, and password; normalize email and hash passwords with bcrypt.
- **FR-02:** Log in, log out, and retrieve the authenticated user through a server-side PostgreSQL session.
- **FR-03:** View/update only the caller's profile; administrators may activate or suspend other accounts.
- **FR-04:** Enforce authentication, administrator role checks, record ownership, and CSRF validation on state-changing API requests.

### URL analysis and reports

- **FR-05:** Accept only supported HTTP/HTTPS URL strings within the configured maximum length; reject malformed and unsupported input.
- **FR-06:** Parse the submitted string without HTTP requests, DNS resolution, redirect following, or navigation to the destination.
- **FR-07:** Emit structured local indicators, sum their configured points, cap the score at 100, and classify the score as low, medium, or high.
- **FR-08:** Store a redacted URL representation, scan result, and indicators; list and retrieve only scans owned by the authenticated user.
- **FR-09:** When configured, send only origin and pathname to Google Safe Browsing, retain a separate normalized outcome, and keep local analysis available on provider failure.
- **FR-10:** Persist provider outcomes and hydrate report views from stored records; do not make a new provider request when opening a saved report.
- **FR-11:** Show provider states `malicious`, `no_match`, `unknown`, or `error`; `unknown` and `error` are never interpreted as a clean result.

### Learning

- **FR-12:** List categories and published lessons only to learners; show content, difficulty, reading estimate, and completion state.
- **FR-13:** Persist each user's lesson completion once per lesson and calculate progress from published lesson records.
- **FR-14:** Allow administrators to create, read, update, publish, unpublish, and delete categories and lessons.

### Quizzes

- **FR-15:** List published quizzes and present single-answer multiple-choice questions.
- **FR-16:** Create an immutable quiz-content snapshot when an attempt starts.
- **FR-17:** Validate ownership, question membership, option membership, uniqueness, and completeness on submission.
- **FR-18:** Calculate and persist score and answers on the backend in one transaction. Do not send answer keys or explanations until the attempt is submitted.
- **FR-19:** Show submitted result, explanations, and history only to the attempt owner.
- **FR-20:** Allow administrators to manage and publish quizzes, questions, and options.

### Dashboards and achievements

- **FR-21:** Derive personal totals, progress, quiz performance, recent activity, and achievements from PostgreSQL records scoped to the current user.
- **FR-22:** Calculate Cyber Awareness Score as `(0.70 × average submitted quiz percentage) + (0.30 × published lesson completion percentage)`. With no submitted quiz attempts, show “Not enough activity yet.”
- **FR-23:** Award milestone achievements on the backend and prevent duplicate awards.
- **FR-24:** Provide aggregate administrator counts for users, scans, risk bands, indicators, published content, quiz participation, and provider outcomes without exposing private URLs, hostnames, scan IDs, or user IDs in analytics.

### User experience

- **FR-25:** Use responsive, semantic pages with labeled controls, visible keyboard focus, loading/empty/error feedback, and reduced-motion support.
- **FR-26:** Render user- and provider-supplied values as text rather than executable markup.
- **FR-27:** Explain local-score limitations and third-party data sharing before a configured external lookup.

## 4. Data and quality requirements

- PostgreSQL migrations are versioned and applied transactionally.
- SQL values are parameterized; foreign keys, checks, and uniqueness constraints protect integrity.
- Scans plus local indicators and quiz submissions use transactions.
- API responses use a consistent JSON success/error envelope and do not expose credentials, hashes, or stack traces.
- Page styles consume design tokens; token color values are centralized in `frontend/assets/css/tokens.css`.

## 5. Exclusions and limitations

- No leaderboard, password-reset email workflow, URL fetching/crawling, or multi-answer quizzes.
- Local detection is not independently validated as a security classifier.
- Google Safe Browsing is an optional advisory; a no-match does not guarantee safety, and path segments may themselves contain private data.
- The application has no independent rate-limiting layer or audit-log table in this implementation.

## 6. Traceability

This SRS consolidates the implemented requirements in `CYBERSHIELD_PROJECT_SPEC.md` sections 5–7, 10, 12–16, 18–21. Detailed endpoint contracts, schema, privacy controls, and test evidence are in [API.md](API.md), [DATABASE.md](DATABASE.md), [SECURITY.md](SECURITY.md), and [TESTING.md](TESTING.md).
