-- Migration 007: persist privacy-safe lookup details and provider duration.

ALTER TABLE threat_checks
  ADD COLUMN summary TEXT,
  ADD COLUMN lookup_url_redacted TEXT,
  ADD COLUMN duration_ms INTEGER CHECK (duration_ms IS NULL OR duration_ms >= 0);

COMMENT ON COLUMN threat_checks.lookup_url_redacted IS
  'Provider lookup URL containing origin and path only; credentials, query, and fragment are excluded.';
