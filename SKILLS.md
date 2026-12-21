# SKILLS.md — CyberShield Engineering Skills and Standards

This file describes the technical practices the agent should apply. It is a project reference, not a request to install additional tools.

## 1. Frontend engineering
Expected skills:
- Semantic HTML5 structure and accessible forms.
- CSS custom properties, responsive layouts, grid/flexbox, component styling.
- Vanilla JavaScript ES6+, modules, DOM events, Fetch API, async/await.
- Form validation and useful loading/error/empty states.
- Safe DOM rendering; use `textContent` for untrusted content.
- Keyboard accessibility, visible focus states, reduced motion, contrast checks.

Rules:
- Follow `DESIGN_SYSTEM.md`.
- Keep global tokens in `tokens.css` and reusable styles in `components.css`.
- Keep page-specific CSS limited to page layout.
- Avoid duplicating components and styles.
- Never use user-submitted URL strings as HTML.

## 2. Backend engineering
Expected skills:
- Node.js and Express application structure.
- REST endpoint design and HTTP status codes.
- Middleware for authentication, authorization, validation, and error handling.
- Thin controllers and testable service-layer business logic.
- Safe environment configuration.
- Rate limiting where justified.
- Consistent JSON response shapes.

## 3. PostgreSQL and SQL
Expected skills:
- Relational modeling, primary/foreign keys, constraints, indexes.
- UUIDs for major entities where specified.
- TIMESTAMPTZ for timestamps.
- Parameterized SQL through `pg`.
- Migrations/versioned SQL scripts.
- Transactions for scan persistence and quiz submissions.
- Query pagination and ownership-scoped access.

Do not use string concatenation to construct SQL with user input. Do not add an ORM without approval.

## 4. Authentication and authorization
Expected skills:
- Argon2id or bcrypt password hashing.
- Secure server-managed sessions with HttpOnly/Secure/SameSite cookies, or another explicitly approved secure cookie-based design.
- Do not store authentication tokens in localStorage.
- CSRF protections where required by the chosen cookie strategy.
- Backend role checks and record ownership checks.
- Safe logout, session invalidation, and suspended-account handling.

## 5. URL parsing and heuristic analysis
Expected skills:
- Strict URL parsing and validation.
- HTTP/HTTPS scheme allowlisting.
- Hostname/IP checks, subdomain analysis, length and encoding indicators.
- Conservative detection rules and explainable indicator objects.
- Deterministic scoring with a 0–100 cap and configurable weights.
- Avoid overlapping/double-counted signals.
- Explain that heuristic scores are not probabilities or guarantees.

Do not fetch, resolve, crawl, or follow submitted URLs in the initial implementation.

## 6. External threat intelligence
Expected skills:
- Provider adapter design.
- Provider documentation review before implementation.
- API key management on backend only.
- Timeouts, quotas, errors, unknown/no-match/malicious normalization.
- User privacy notice before sharing submitted URLs.
- Mocked provider responses in tests.
- Graceful degradation when provider is unconfigured or unavailable.

Do not fabricate provider results or treat provider errors as clean.

## 7. Testing and quality assurance
Expected skills:
- Unit tests for URL parsing, detection rules, scoring, and quiz scoring.
- Integration tests for APIs, authentication, ownership, and database transactions.
- Validation/error-path testing.
- Responsive and keyboard checks.
- Manual end-to-end test scripts.
- Accurate test reporting.

Never test with live malicious websites. Use safe fabricated strings and mocked provider responses.

## 8. Security mindset
Consider:
- XSS through untrusted URL display.
- SQL injection.
- Broken access control / IDOR.
- Credential/session leakage.
- CSRF where applicable.
- Secret leakage.
- Privacy leakage through third-party URL checks.
- SSRF if any future feature fetches user-provided destinations.

If an implementation would introduce an unaddressed security risk, stop and explain it before coding.
