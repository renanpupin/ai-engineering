# Public API Contract — v1

Base path: `/v1`. JSON over HTTPS. Authentication: bearer token (OIDC). Every response includes `X-Trace-Id`.

| Method | Path | Role | Description | Spec |
|---|---|---|---|---|
| `POST` | `/cases` | Analyst | Submit a `CaseSubmission`. Header `Idempotency-Key` required. `202` with `case_id` and `Location`; `200` for a repeated key and payload; `409` for a repeated key with a different payload | FR-030 |
| `GET` | `/cases/{case_id}` | Analyst, Reviewer, Auditor | Status, recommendation, review, extraction, plan, steps (tokens, cost, errors), usage and versions | FR-033 |
| `POST` | `/cases/{case_id}/decision` | Reviewer | Approve, reject or override with reason | FR-050 |
| `POST` | `/cases/{case_id}/feedback` | Analyst | Rate a recommendation | FR-061 |
| `POST` | `/policy/questions` | Analyst | Ask a policy question (implemented in Phase 1 without retrieval; streaming later) | FR-011 |
| `GET` | `/audit/cases/{case_id}` | Auditor, Admin | Audit trail of a case | FR-052 |
| `GET` | `/health`, `/ready` | — | Liveness; readiness checks the database and that a policy is ingested (`503` if not) | NFR-R01 |

## Example — `GET /cases/{case_id}`

```json
{
  "case_id": "case_01J...",
  "status": "awaiting_review",
  "recommendation": {
    "outcome": "refer",
    "confidence": 0.62,
    "risk": { "probability_of_default": 0.18, "risk_band": "C", "model_version": "risk-model@3" },
    "rationale": "Debt service coverage is below the minimum required ...",
    "citations": [{ "type": "policy", "policy_version": "2026.1", "section_id": "4.2" }],
    "escalation_reasons": ["confidence_below_threshold"]
  },
  "versions": { "policy": "2026.1", "prompts": { "orchestrator": "1.3.0" }, "llm": { "mid": "provider/model-x" } }
}
```

## Example — `POST /policy/questions`

Request (`policy_version` is optional; default is the latest ingested version):

```json
{ "question": "What is the minimum debt service coverage ratio?" }
```

Response:

```json
{
  "answer": "The minimum DSCR is 1.25. Between 1.10 and 1.25 the application must be referred to a credit reviewer; below 1.10 it must be rejected.",
  "covered": true,
  "policy_version": "2026.1",
  "citations": [
    { "type": "policy", "policy_version": "2026.1", "section_id": "4.2", "document_id": null, "page": null }
  ],
  "sources": [
    { "section_id": "4.2", "section_title": "Debt service coverage ratio", "score": 0.0328 },
    { "section_id": "4.3", "section_title": "Leverage", "score": 0.0315 }
  ],
  "meta": {
    "retrieval": { "best_similarity": 0.7412, "chunks_used": 5 },
    "llm": {
      "prompt": "policy.answer@2.0.0",
      "provider": "ollama",
      "model": "llama3.2:3b",
      "input_tokens": 1204,
      "output_tokens": 61,
      "cost_usd": 0,
      "latency_ms": 2310,
      "attempts": 1
    }
  }
}
```

When the policy does not cover the question, `covered` is `false`, `citations` is empty and the answer says so. If retrieval found nothing relevant, `meta.llm` is `null`: no model was called (FR-012).

Unknown fields in the request body are rejected (`400`), not ignored.

## Errors

Errors follow RFC 9457 (`application/problem+json`) with `type`, `title`, `status`, `detail` and `trace_id`.

| Status | When |
|---|---|
| `400` | Schema validation failed |
| `401` / `403` | Not authenticated / not authorized (RBAC) |
| `409` | Idempotency key reused with a different payload |
| `422` | Input rejected by guardrails |
| `429` | Rate limit or token budget exceeded |
| `502` | The model returned output that does not match the contract, even after repair |
| `503` | Dependency unavailable after retries and fallbacks, or no policy ingested yet (`policy_not_indexed`) |
