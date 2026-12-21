# CyberShield Security Notes

## Trust boundaries and sensitive data

- Browser input, URL strings, profile/content fields, and API parameters are untrusted.
- PostgreSQL is the source of truth for users, ownership, learning, attempts, awards, and analytics.
- The optional Google Safe Browsing service is a separate third party and receives only a privacy-reduced lookup URL.
- Session and provider credentials remain server-side.

## URL analysis and privacy

The parser uses the platform URL parser only. It never fetches a submitted destination, follows redirects, performs DNS resolution, or renders it as HTML. Only HTTP and HTTPS are accepted, with a 2048-character cap and input validation.

The stored/display URL removes fragments, replaces query values with redaction markers while retaining parameter names, and replaces embedded credentials. For an enabled Google Safe Browsing lookup, only `origin + pathname` is sent. Path components can still contain private information; the UI presents the sharing notice before analysis. The external result is advisory, separate from the local score, and a no-match is not a safety guarantee.

## Identity, authorization, and browser protections

- Passwords use bcrypt with cost 12. Password hashes are excluded from user API projections.
- Authentication uses server-managed PostgreSQL sessions; the browser receives an HttpOnly, SameSite=Lax cookie, Secure in production.
- Session IDs are regenerated on login/registration. Suspended accounts are rechecked against PostgreSQL on authenticated requests.
- State-changing `/api` routes require a per-session CSRF token in `X-CSRF-Token`, checked with a constant-time comparison.
- Administrator routes use backend role middleware. User profile, scans, attempts, and progress are scoped by the session user ID; unauthorized scan/attempt lookups are concealed as 404.
- Browser UI text is created through text nodes/`textContent`; no HTML-string sink is used for data.
- The application is same-origin and does not enable cross-origin API access.

## Data access and integrity

Repositories use parameterized SQL. Scan and indicator persistence is transactional. Quiz scoring, answer inserts, and attempt completion happen under an attempt row lock in one transaction. Published content is filtered in repository queries. Admin aggregate analytics omit URLs, hostnames, scan identifiers, and user identifiers.

PostgreSQL constraints protect roles, statuses, score ranges, and per-user completion/achievement uniqueness. See [DATABASE.md](DATABASE.md) for migration and cascade details.

## Secrets and configuration

Copy `.env.example` to `.env`; `.env` and other `.env.*` files are ignored, except the checked-in template. Do not print or commit local `.env` contents. Production requires `DATABASE_URL` and a `SESSION_SECRET` of at least 32 characters. Google API keys belong only in `THREAT_INTEL_API_KEY` on the backend. `THREAT_INTEL_BASE_URL` is restricted to the documented Google Safe Browsing v5 host, with localhost override only in test mode.

Threat-intelligence provider defaults to `none`. Provider timeouts and API errors do not discard saved local results. No real provider requests are made in automated tests.

## Known limitations and operational controls

- No rate limiter, audit-log facility, password reset/email workflow, or production deployment configuration is implemented.
- `lookup_url_redacted` still contains the URL path sent to the provider; path segments may carry tokens or identifiers.
- The local heuristic score is not a probability or validated detection guarantee.
- Production deployment must use HTTPS, protect PostgreSQL and secrets, apply migrations intentionally, review Google's terms/quotas, and configure backups/monitoring. Do not enable a custom URL fetch feature without a separate SSRF design and review.

## Security verification checklist

- `.env` is ignored and not tracked; verify locally with `git check-ignore -v .env` and `git ls-files --error-unmatch .env` (the latter should report no tracked file).
- Scan URLs are not fetched/resolved; tests use fabricated strings only.
- XSS-sensitive dynamic values use text rendering.
- API tests cover CSRF, authentication, role checks, record ownership, quiz answer-key leakage, and aggregate privacy.
