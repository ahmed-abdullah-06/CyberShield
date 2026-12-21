# Testing and Manual Verification

## Automated commands

```powershell
npm test
npm run db:check
```

`npm test` runs the built-in `node:test` unit and API route suites. The live PostgreSQL tests are included in that command but are skipped unless `RUN_LIVE_E2E=true`.

Run the live journeys against a non-production PostgreSQL database:

```powershell
$env:RUN_LIVE_E2E = 'true'
npm run test:e2e
Remove-Item Env:\RUN_LIVE_E2E
```

The tests start an Express app on a random local port, use the configured PostgreSQL database, and create unique test-only users/content. `finally` cleanup removes only records created for that run. They inject an explicit no-op threat-intelligence adapter; no Google request or submitted-URL request is made. Do not point `.env` at production for these tests.

## Coverage

| Test group | Validated behavior |
|---|---|
| Unit/service and repository suites | URL parsing/detection/scoring; provider outcome normalization; ownership SQL; learning completion; quiz transaction/scoring/key secrecy; dashboard formula/privacy; achievement idempotency. |
| Route suites | Auth, CSRF, suspended accounts, access roles, published/draft visibility, validation and owner-scoped reports/attempts. |
| `e2e-auth-scan.test.js` | Registration, logout/login, unauthenticated denial, redacted scan save, owner history/report read-back, user dashboard source. |
| `e2e-learning.test.js` | Admin denial, admin category/lesson creation and publication, learner draft invisibility, completion idempotency, progress persistence, unpublish visibility. |
| `e2e-quiz.test.js` | Admin denial, quiz/question creation and publication, answer-key-free public/active attempt payload, server score, post-submit explanations and history. |

The test fixtures use safe `.test` names and no live malicious URLs. Database-backed browser journeys are API-level E2E; browser layout and keyboard checks are separately performed with Chromium as recorded in [runtime-validation-report.md](runtime-validation-report.md).

## Manual demo and accessibility checks

1. Apply migrations and seed starter content. Start with `npm start`; check `http://localhost:5000/api/health`.
2. Register a user, log in, analyze `https://example.test/path?token=private-value#fragment`; confirm only redacted URL values are shown and local analysis succeeds with the default provider state.
3. Open history and a saved report. Confirm the provider card is separate, and no new provider call is needed when opening the saved report.
4. Open Learning, read a published lesson, mark it complete, then verify progress and dashboard update.
5. Open Quizzes, start a published quiz, inspect the network response before submission for absence of `isCorrect`, `is_correct`, correct option IDs, and explanations. Submit and verify score/explanations/history.
6. As admin, create and publish a temporary lesson/quiz, verify user visibility, then unpublish/delete test content. As a normal user, verify admin endpoints return 403.
7. Check user and admin dashboard values against API/PostgreSQL-derived results; confirm no-quiz score is “Not enough activity yet” and admin analytics contain no private URL/hostname fields.
8. Use Tab from page load and confirm the skip link and subsequent controls have a visible focus ring. Test mobile navigation toggle with Enter/Space and Escape.
9. Inspect desktop, tablet, and mobile layouts; verify no horizontal overflow. Emulate reduced motion and confirm smooth scrolling/animation is suppressed.
10. Review text, button, input, and risk-badge contrast against the token backgrounds. Color is always accompanied by text labels.

## Contrast evidence

WCAG relative-luminance calculations on the implemented sRGB tokens gave:

| Foreground/background pair | Ratio | AA normal-text threshold |
|---|---:|---|
| Primary text / canvas | 18.57:1 | Pass |
| Primary text / card surface | 16.96:1 | Pass |
| Primary text / input surface | 17.74:1 | Pass |
| Secondary text / canvas | 7.58:1 | Pass |
| Secondary text / card surface | 6.92:1 | Pass |
| Muted text / canvas, surface, elevated | 6.16:1, 5.62:1, 5.05:1 | Pass |
| Primary button text / gradient start and end tokens | 4.86:1, 5.67:1 | Pass |
| Low, medium, high badge text / composited badge backgrounds | 7.72:1, 8.76:1, 5.77:1 | Pass |

These are measured token pairs, not a blanket WCAG conformance claim. Focus indicators, disabled controls, dynamic overlays, and every possible rendered state should still be checked in the target browser and deployment theme.

## Environment notes

The validation environment had Node.js available and PostgreSQL reachable from the configured development environment. The Docker CLI was installed, but `docker info` failed because the Docker Desktop Linux engine pipe was unavailable. The project tests use the configured PostgreSQL instance and do not require Docker. Temporary Playwright/Chromium tooling was used for browser inspection; no browser-test package was added to project dependencies.
