-- Migration 006: additive report details for local heuristic analysis.
-- Existing rows remain valid; all new columns are nullable.

ALTER TABLE url_scans
  ADD COLUMN scheme TEXT CHECK (scheme IN ('http', 'https')),
  ADD COLUMN hostname TEXT CHECK (hostname IS NULL OR length(hostname) BETWEEN 1 AND 253),
  ADD COLUMN url_length INTEGER CHECK (url_length IS NULL OR url_length >= 0),
  ADD COLUMN analysis_version TEXT;

ALTER TABLE scan_indicators
  ADD COLUMN title TEXT,
  ADD COLUMN evidence TEXT;

COMMENT ON COLUMN url_scans.submitted_url IS
  'Safely redacted URL string; query values and fragments are not retained.';
COMMENT ON COLUMN url_scans.risk_score IS
  'Local heuristic score, not a probability or guarantee of safety.';
