# CyberShield Entity-Relationship Diagram

The diagram reflects the implemented PostgreSQL schema after migrations `001`–`009`. Quiz snapshots are stored as JSONB on attempts rather than in a separate version table. `sessions` contains a JSON session payload and intentionally has no relational user foreign key.

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    USERS ||--o{ URL_SCANS : submits
    URL_SCANS ||--o{ SCAN_INDICATORS : records
    URL_SCANS ||--o{ THREAT_CHECKS : checks

    CATEGORIES ||--o{ LESSONS : groups
    USERS ||--o{ LESSON_PROGRESS : completes
    LESSONS ||--o{ LESSON_PROGRESS : tracks

    QUIZZES ||--o{ QUESTIONS : contains
    QUESTIONS ||--|{ OPTIONS : offers
    USERS ||--o{ QUIZ_ATTEMPTS : starts
    QUIZZES ||--o{ QUIZ_ATTEMPTS : attempted
    QUIZ_ATTEMPTS ||--o{ QUIZ_ANSWERS : stores
    QUESTIONS ||--o{ QUIZ_ANSWERS : answered
    OPTIONS o|--o{ QUIZ_ANSWERS : selected

    USERS ||--o{ USER_ACHIEVEMENTS : earns
    ACHIEVEMENTS ||--o{ USER_ACHIEVEMENTS : awarded

    ROLES {
        int role_id PK
        text role_name UK
    }
    USERS {
        uuid user_id PK
        int role_id FK
        text email UK
        text password_hash
        boolean is_active
        timestamptz created_at
    }
    URL_SCANS {
        uuid scan_id PK
        uuid user_id FK
        text submitted_url
        int risk_score
        text classification
        timestamptz created_at
    }
    SCAN_INDICATORS {
        uuid indicator_id PK
        uuid scan_id FK
        text indicator_type
        int points
        text severity
    }
    THREAT_CHECKS {
        uuid check_id PK
        uuid scan_id FK
        text provider
        text result
        text lookup_url_redacted
        int duration_ms
    }
    CATEGORIES {
        int category_id PK
        text category_name UK
    }
    LESSONS {
        uuid lesson_id PK
        int category_id FK
        text title
        boolean is_published
    }
    LESSON_PROGRESS {
        uuid progress_id PK
        uuid user_id FK
        uuid lesson_id FK
        boolean completed
        timestamptz completed_at
    }
    QUIZZES {
        uuid quiz_id PK
        text title
        boolean is_published
    }
    QUESTIONS {
        uuid question_id PK
        uuid quiz_id FK
        text question_text
        int points
    }
    OPTIONS {
        uuid option_id PK
        uuid question_id FK
        text option_text
        boolean is_correct
    }
    QUIZ_ATTEMPTS {
        uuid attempt_id PK
        uuid user_id FK
        uuid quiz_id FK
        numeric score
        jsonb quiz_snapshot
        timestamptz started_at
        timestamptz completed_at
    }
    QUIZ_ANSWERS {
        uuid answer_id PK
        uuid attempt_id FK
        uuid question_id FK
        uuid selected_option_id FK
        jsonb selected_option_snapshot
    }
    ACHIEVEMENTS {
        uuid achievement_id PK
        text title UK
        text criteria_key UK
    }
    USER_ACHIEVEMENTS {
        uuid user_achievement_id PK
        uuid user_id FK
        uuid achievement_id FK
        timestamptz earned_at
    }
```

`schema_migrations` records applied SQL filenames. `sessions` is the PostgreSQL-backed Express session store. `quiz_snapshot` contains an attempt-time content copy, including the correct answer, and is server-only until submission.

See [DATABASE.md](DATABASE.md) for columns, constraints, deletion behavior, indexes, and transaction boundaries.
