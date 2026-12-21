# CyberShield API

All routes are same-origin under `/api`. Express serves the browser client and API together. Authenticated endpoints use the server-side session cookie; all state-changing methods (`POST`, `PATCH`, `PUT`, `DELETE`) require the `X-CSRF-Token` header matching the `XSRF-TOKEN` cookie.

## Response envelope

Success:

```json
{
  "success": true,
  "message": "Scan history retrieved",
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Authentication required",
  "code": "UNAUTHENTICATED"
}
```

No response contains a password hash, API key, or production stack trace.

## Health and authentication

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/health` | Public | Database health; 200 when connected, 503 otherwise. |
| `GET /api/auth/csrf` | Public | Creates/returns the CSRF token for the current session. |
| `POST /api/auth/register` | Public + CSRF | `{ "name": "...", "email": "...", "password": "..." }`; 201. Name 2–120 chars, password 10–128 chars. |
| `POST /api/auth/login` | Public + CSRF | `{ "email": "...", "password": "..." }`; rotates session ID after success. |
| `POST /api/auth/logout` | Session + CSRF | Destroys the session and clears cookies. |
| `GET /api/auth/me` | User | Current user profile. |

## Profile and account administration

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/users/me/profile` | User | Current profile. |
| `PATCH /api/users/me/profile` | User + CSRF | Optional `name` and/or `email`; at least one valid field required. |
| `GET /api/users/:userId` | Owner or admin | Profile; normal users may address only their own ID. |
| `GET /api/admin/users?limit=20&offset=0` | Admin | Paged user list; no password hashes. |
| `PATCH /api/admin/users/:userId/status` | Admin + CSRF | `{ "is_active": true }`; admins cannot change their own status. |

## Scans

| Method and path | Access | Contract |
|---|---|---|
| `POST /api/scans` | User + CSRF | `{ "url": "https://example.test/path?token=redacted" }`; parses, scores, saves and returns report. URL max 2048 characters. |
| `GET /api/scans?limit=20&offset=0` | User | Paged scan history, newest first, current user only. Limit is clamped to 1–100. |
| `GET /api/scans/:scanId` | Owner | Saved report and stored threat check; another user's scan returns 404. |

The report includes a local score, classification, summary, indicator list, privacy/heuristic notice, and separate `externalIntel` status. Opening a report does not call the external provider.

## Learning

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/categories` | User | Categories with published lessons. |
| `GET /api/lessons?categoryId=&limit=20&offset=0` | User | Published lessons and caller's completion state. Limit 1–100, offset non-negative. |
| `GET /api/lessons/:lessonId` | User | Published lesson detail; drafts return 404. |
| `POST /api/lessons/:lessonId/complete` | User + CSRF | Idempotently marks published lesson complete; first completion is 201, repeat is 200. |
| `GET /api/learning/progress` | User | Published lesson totals and per-category progress. |

## Quizzes

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/quizzes?limit=20&offset=0` | User | Published quizzes only. |
| `GET /api/quizzes/:quizId` | User | Questions/options without answer flags or explanations. |
| `POST /api/quizzes/:quizId/attempts` | User + CSRF | Starts an attempt and captures a server-side immutable snapshot; response is answer-key-free. |
| `POST /api/quiz-attempts/:attemptId/submit` | Owner + CSRF | `{ "answers": [{ "questionId": "...", "selectedOptionId": "..." }] }`; all questions exactly once, no client score accepted. |
| `GET /api/quiz-attempts?limit=20&offset=0` | User | Current user's submitted attempts only. |
| `GET /api/quiz-attempts/:attemptId` | Owner | Submitted result, selected/correct answers, and explanations; unfinished/foreign attempt returns 404. |

Quiz list/history pagination requires integer `limit` 1–100 and non-negative integer `offset`.

## Dashboard

| Method and path | Access | Contract |
|---|---|---|
| `GET /api/dashboard/summary` | User | User-scoped metrics, learning progress, weighted awareness score state, and earned achievements. |
| `GET /api/dashboard/activity` | User | Up to five owned recent scans and five submitted quiz attempts. |
| `GET /api/admin/dashboard` | Admin | Aggregate users, scans/classifications, published content, and quiz participation. |
| `GET /api/admin/analytics` | Admin | Top indicator aggregates and provider outcome counts. No private URLs, hostnames, scan IDs, or user IDs. |

No quiz attempts yields `awarenessScore: null` and `awarenessState: "not_enough_activity"`.

## Administrator content management

All routes below require an authenticated admin. Mutations also require CSRF.

| Method and path | Purpose |
|---|---|
| `GET /api/admin/categories` | List categories. |
| `POST /api/admin/categories` | Create `{ categoryName, description }`. |
| `GET /api/admin/categories/:categoryId` | Category detail. |
| `PATCH /api/admin/categories/:categoryId` | Update supplied category fields. |
| `DELETE /api/admin/categories/:categoryId` | Delete only if no lessons reference it. |
| `GET /api/admin/lessons?categoryId=&limit=20&offset=0` | List drafts and published lessons. |
| `POST /api/admin/lessons` | Create a draft lesson. |
| `GET /api/admin/lessons/:lessonId` | Lesson detail including draft content. |
| `PATCH /api/admin/lessons/:lessonId` | Update lesson fields without changing publication state. |
| `PATCH /api/admin/lessons/:lessonId/publish` | Publish lesson. |
| `PATCH /api/admin/lessons/:lessonId/unpublish` | Unpublish lesson. |
| `DELETE /api/admin/lessons/:lessonId` | Delete lesson and cascaded progress. |
| `GET /api/admin/quizzes?limit=20&offset=0` | List all quizzes. |
| `POST /api/admin/quizzes` | Create a draft quiz. |
| `GET /api/admin/quizzes/:quizId` | Quiz detail with answer keys for admin. |
| `PATCH /api/admin/quizzes/:quizId` | Update quiz fields. |
| `PATCH /api/admin/quizzes/:quizId/publish` | Publish a complete quiz. |
| `PATCH /api/admin/quizzes/:quizId/unpublish` | Unpublish quiz. |
| `DELETE /api/admin/quizzes/:quizId` | Delete only when no attempts exist. |
| `POST /api/admin/quizzes/:quizId/questions` | Add question and 2–12 options; exactly one correct option. |
| `PATCH /api/admin/questions/:questionId` | Update question fields. |
| `DELETE /api/admin/questions/:questionId` | Delete question when database references allow. |
| `POST /api/admin/questions/:questionId/options` | Add an option. |
| `PATCH /api/admin/options/:optionId` | Update option text/correctness. |
| `DELETE /api/admin/options/:optionId` | Delete option when quiz integrity permits. |

The API implementation is authoritative for validation limits and conflict behavior. See [TESTING.md](TESTING.md) for runnable checks.
