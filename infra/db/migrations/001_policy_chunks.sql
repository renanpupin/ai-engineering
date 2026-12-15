-- Policy chunks for retrieval (FR-010, ADR-0007, ADR-0014).
-- The embedding dimension must match config/retrieval.yaml (embedding.dimensions).
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS policy_chunks (
  chunk_id        TEXT PRIMARY KEY,
  policy_version  TEXT NOT NULL,
  section_id      TEXT NOT NULL,
  section_title   TEXT NOT NULL,
  content         TEXT NOT NULL,
  token_count     INTEGER NOT NULL,
  embedding       vector(768) NOT NULL,
  embedding_model TEXT NOT NULL,
  search_text     tsvector GENERATED ALWAYS AS (
                    to_tsvector('english', section_id || ' ' || section_title || ' ' || content)
                  ) STORED,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS policy_chunks_version_idx ON policy_chunks (policy_version);
CREATE INDEX IF NOT EXISTS policy_chunks_embedding_idx ON policy_chunks USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS policy_chunks_search_idx ON policy_chunks USING gin (search_text);

CREATE TABLE IF NOT EXISTS policy_versions (
  policy_version  TEXT PRIMARY KEY,
  title           TEXT NOT NULL,
  effective_date  DATE NOT NULL,
  content_sha256  TEXT NOT NULL,
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
