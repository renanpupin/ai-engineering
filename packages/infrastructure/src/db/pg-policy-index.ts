import type {
  EmbeddedChunk,
  PolicyChunk,
  PolicyIndex,
  PolicyVersionInfo,
  ScoredChunk,
} from "@lumen/application";
import { type SqlClient, toVectorLiteral } from "./sql-client";

interface ChunkRow {
  chunk_id: string;
  policy_version: string;
  section_id: string;
  section_title: string;
  content: string;
  token_count: number;
  score: number;
}

const COLUMNS = "chunk_id, policy_version, section_id, section_title, content, token_count";

/**
 * PolicyIndex on PostgreSQL + pgvector (ADR-0007): cosine search over an HNSW index and
 * full-text search over a generated tsvector, both filtered by policy version.
 */
export class PgPolicyIndex implements PolicyIndex {
  constructor(private readonly db: SqlClient) {}

  async replaceVersion(
    info: PolicyVersionInfo,
    chunks: readonly EmbeddedChunk[],
    embeddingModel: string,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.query("DELETE FROM policy_chunks WHERE policy_version = $1", [info.version]);
      await tx.query(
        `INSERT INTO policy_versions (policy_version, title, effective_date, content_sha256)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (policy_version) DO UPDATE
         SET title = EXCLUDED.title, effective_date = EXCLUDED.effective_date,
             content_sha256 = EXCLUDED.content_sha256, ingested_at = now()`,
        [info.version, info.title, info.effectiveDate, info.contentSha256],
      );
      for (const c of chunks) {
        await tx.query(
          `INSERT INTO policy_chunks (${COLUMNS}, embedding, embedding_model)
           VALUES ($1, $2, $3, $4, $5, $6, $7::vector, $8)`,
          [
            c.chunkId,
            c.policyVersion,
            c.sectionId,
            c.sectionTitle,
            c.content,
            c.tokenCount,
            toVectorLiteral(c.embedding),
            embeddingModel,
          ],
        );
      }
    });
  }

  async latestVersion(): Promise<string | null> {
    const { rows } = await this.db.query<{ policy_version: string }>(
      "SELECT policy_version FROM policy_versions ORDER BY effective_date DESC, ingested_at DESC LIMIT 1",
    );
    return rows[0]?.policy_version ?? null;
  }

  async searchByVector(
    embedding: readonly number[],
    version: string,
    limit: number,
  ): Promise<ScoredChunk[]> {
    const { rows } = await this.db.query<ChunkRow>(
      `SELECT ${COLUMNS}, 1 - (embedding <=> $1::vector) AS score
       FROM policy_chunks
       WHERE policy_version = $2
       ORDER BY embedding <=> $1::vector
       LIMIT $3`,
      [toVectorLiteral(embedding), version, limit],
    );
    return rows.map(toScored);
  }

  async searchByText(query: string, version: string, limit: number): Promise<ScoredChunk[]> {
    // OR the query terms: questions are long, and AND semantics would rarely match.
    const { rows } = await this.db.query<ChunkRow>(
      `SELECT ${COLUMNS}, ts_rank_cd(search_text, q) AS score
       FROM policy_chunks,
            to_tsquery('english', replace(plainto_tsquery('english', $1)::text, '&', '|')) AS q
       WHERE policy_version = $2 AND search_text @@ q
       ORDER BY score DESC
       LIMIT $3`,
      [query, version, limit],
    );
    return rows.map(toScored);
  }
}

function toScored(row: ChunkRow): ScoredChunk {
  const chunk: PolicyChunk = {
    chunkId: row.chunk_id,
    policyVersion: row.policy_version,
    sectionId: row.section_id,
    sectionTitle: row.section_title,
    content: row.content,
    tokenCount: Number(row.token_count),
  };
  return { chunk, score: Number(row.score) };
}
