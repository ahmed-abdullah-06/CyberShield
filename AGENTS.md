# AGENTS.md — CyberShield Project Rules

This file contains persistent instructions for coding agents working in this repository. Read it before making changes.

## Source-of-truth documents
Read these documents before implementation:
- `CYBERSHIELD_PROJECT_SPEC.md` — product, architecture, database, API, security, requirements.
- `DESIGN_SYSTEM.md` — visual identity, tokens, reusable component recipes, page layouts.
- `PLAN.md` — phase sequence, dependencies, exit criteria.
- `SKILLS.md` — engineering practices and expected technical standards.
- `OPENCODE_MASTER_PROMPT.md` — workflow and user approval rules.

If any document is missing, report it. Do not guess its contents.

## Precedence
1. Security and privacy requirements.
2. `CYBERSHIELD_PROJECT_SPEC.md` for product behavior and technical architecture.
3. `DESIGN_SYSTEM.md` for appearance and visual implementation.
4. `PLAN.md` for sequence and exit criteria.
5. `SKILLS.md` for implementation practices.
6. This file and the master prompt for agent workflow.

When requirements conflict, stop, explain the conflict, and ask for a decision if it affects security, data, architecture, or user-visible behavior. Do not silently discard requirements.

## Required stack
- Frontend: HTML5, CSS3, vanilla JavaScript ES6+.
- Backend: Node.js, Express.js, REST API.
- Database: PostgreSQL using parameterized SQL, preferably `pg`.
- Version control: Git.
Do not add React, Vue, Angular, Next.js, MongoDB, an ORM, Tailwind, Bootstrap, or unrelated infrastructure without explaining why and obtaining approval.

## Workflow and approvals
- Work on one phase at a time.
- Before editing, state the goal, approach, and files expected to change.
- Do not begin the next major phase until the user explicitly approves it.
- Make small, reviewable changes; preserve working code.
- Do not overwrite or delete user work without explicit approval.
- Do not install dependencies or run destructive commands without explaining them first.
- Do not claim a test passed unless it was actually run and its result observed.
- End each phase with changed files, implemented behavior, commands run, test results, limitations, and manual verification steps.

## Design system rules
- Implement `DESIGN_SYSTEM.md`; do not replace it with a new visual style.
- Create `frontend/assets/css/tokens.css` for design tokens.
- Create `frontend/assets/css/components.css` for shared components.
- Load shared styles before page-specific CSS.
- Avoid hardcoded hex colors in page-specific styles.
- Use the supplied dark bento surfaces, tactile controls, and selective glass only for floating navigation/overlays.
- No neumorphism, claymorphism, heavy neon, Matrix rain, or generic hacker clichés.
- Check contrast; do not claim WCAG AA without verifying it.
- Use semantic HTML, labels, keyboard navigation, visible focus, responsive layouts, and reduced-motion support.
- Do not communicate risk by color alone.

## Security rules
- Treat every submitted URL as hostile input.
- Initial URL analysis parses strings only. Never fetch, crawl, resolve, visit, or follow user-submitted URLs.
- Accept only supported HTTP/HTTPS schemes and reject malformed/unsupported/overlong input.
- Never render submitted URLs through `innerHTML`; use `textContent` or text nodes.
- Keep API keys and secrets on the server; never commit `.env`.
- Hash passwords securely.
- Use parameterized SQL and server-side validation.
- Enforce authentication, role authorization, and record ownership on the backend.
- Do not disclose correct quiz answers before submission; calculate scores server-side.
- Provider `unknown` and `error` states are not safe/clean results.
- Never log passwords, API keys, tokens, or sensitive full URLs.
- If a feature requires contacting a submitted destination, stop and design robust SSRF protections before implementation.

## Code quality
- Keep routes, controllers, services, repositories, validators, and middleware separated where useful.
- Keep controllers thin and business logic testable.
- Centralize error handling and response conventions.
- Use database migrations/versioned SQL and transactions for multi-table operations.
- Add indexes based on actual query patterns.
- Do not add abstractions without a concrete benefit.
- Do not leave core controls as fake/nonfunctional placeholders.
- A page is not complete merely because it looks finished; connect it to real behavior.

## Teaching requirement
Explain important files and decisions in student-understandable language. The user must be able to explain the project in a university demonstration and viva. Provide exact run/test/migration commands and manual checks.
