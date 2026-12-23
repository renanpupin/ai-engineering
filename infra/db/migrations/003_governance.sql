-- Phase 6 governance (FR-051, FR-052, GOV-02, GOV-03, GOV-05).

-- Who submitted each case: analysts may read only their own cases; reviewers may not decide them.
ALTER TABLE cases ADD COLUMN IF NOT EXISTS submitted_by TEXT;

-- Append-only audit trail. Inputs are stored as hashes; each row chains to the previous one.
CREATE TABLE IF NOT EXISTS audit_events (
  seq           BIGSERIAL PRIMARY KEY,
  event_id      TEXT NOT NULL UNIQUE,
  occurred_at   TIMESTAMPTZ NOT NULL,
  actor         JSONB NOT NULL,
  action        TEXT NOT NULL,
  case_id       TEXT,
  trace_id      TEXT,
  input_sha256  TEXT,
  output_ref    TEXT,
  versions      JSONB NOT NULL,
  details       JSONB NOT NULL,
  prev_hash     TEXT NOT NULL,
  hash          TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS audit_events_case_idx ON audit_events (case_id, seq);

CREATE OR REPLACE FUNCTION audit_events_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only (GOV-02)';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_events_no_update ON audit_events;
CREATE TRIGGER audit_events_no_update BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();

DROP TRIGGER IF EXISTS audit_events_no_truncate ON audit_events;
CREATE TRIGGER audit_events_no_truncate BEFORE TRUNCATE ON audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION audit_events_append_only();
