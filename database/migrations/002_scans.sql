-- Migration 002: URL scan records, indicators, and provider checks.
-- Later phases own the logic; the schema is created now per spec section 7.

CREATE TABLE url_scans (
  scan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  submitted_url TEXT NOT NULL CHECK (length(submitted_url) BETWEEN 1 AND 2048),
  normalized_url TEXT,
  risk_score INTEGER CHECK (risk_score BETWEEN 0 AND 100),
  classification TEXT CHECK (classification IN ('low', 'medium', 'high')),
  analysis_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (analysis_status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_url_scans_user_created ON url_scans (user_id, created_at DESC);
CREATE INDEX idx_url_scans_classification ON url_scans (classification);

CREATE TABLE scan_indicators (
  indicator_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id UUID NOT NULL REFERENCES url_scans(scan_id) ON DELETE CASCADE,
  indicator_type TEXT NOT NULL CHECK (length(indicator_type) BETWEEN 1 AND 80),
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high')),
  points INTEGER NOT NULL CHECK (points BETWEEN 0 AND 100),
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_scan_indicators_scan_id ON scan_indicators (scan_id);
CREATE INDEX idx_scan_indicators_type ON scan_indicators (indicator_type);

CREATE TABLE threat_checks (
  check_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scan_id UUID NOT NULL REFERENCES url_scans(scan_id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (length(provider) BETWEEN 1 AND 80),
  result TEXT NOT NULL CHECK (result IN ('malicious', 'no_match', 'unknown', 'error')),
  source_reference TEXT,
  error_message TEXT,
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_threat_checks_scan_id ON threat_checks (scan_id);
CREATE INDEX idx_threat_checks_result ON threat_checks (result, checked_at DESC);
