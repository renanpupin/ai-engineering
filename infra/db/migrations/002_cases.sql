-- Cases and their agent artifacts (FR-030, FR-032, GOV-04). The table doubles as a work queue:
-- workers lease the oldest received case with FOR UPDATE SKIP LOCKED (ADR-0016).
CREATE TABLE IF NOT EXISTS cases (
  case_id          TEXT PRIMARY KEY,
  idempotency_key  TEXT NOT NULL UNIQUE,
  status           TEXT NOT NULL,
  submission       JSONB NOT NULL,
  snapshot         JSONB NOT NULL,
  artifacts        JSONB NOT NULL,
  claimed_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL,
  updated_at       TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS cases_queue_idx ON cases (status, created_at);
