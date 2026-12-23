# ADR-0016 — Agent workflow design

- **Status:** Accepted
- **Date:** 2026-12-22
- **Related specs:** FR-030–FR-034, FR-040, FR-050, AG-01–AG-05, SEC-04, NFR-R04, NFR-R05, ADR-0006, ADR-0008

## Context

Phase 4 turns the components of Phases 1–3 into an end-to-end case workflow: an analyst submits an application, agents prepare a recommendation, and escalation rules decide whether a human must review it.

## Decisions

| Concern | Decision | Why |
|---|---|---|
| Orchestration | **Custom orchestrator** (ADR-0006, first option): plan-and-execute; steps grouped into dependency levels; steps in a level run **in parallel** (policy ∥ risk) | The mechanics stay visible and testable; LangGraph comparison remains open |
| Planning | The model proposes a plan (`agents.plan`), **code validates it** (known agents, unique ids, dependencies, no cycles, required order); an invalid plan falls back to `DEFAULT_PLAN`, recorded as `source: fallback` | Planning without letting a bad plan break the workflow |
| Agent outputs | Every model output is a typed **draft** (`ExtractionDraft`, `PolicyFindingsDraft`, `RecommendationDraft`, `ReviewResult`), validated and repaired once; the application adds citations, versions and ids | Models return only what they can know |
| Document agent | Few-shot extraction with a **verbatim `source_quote`**. A value whose quote is not in the documents, or whose digits are not in the quote, becomes `low_confidence` | Hallucinated figures are caught deterministically (M-Q06) |
| Documents | **Text** in Phase 4 (already OCR'd or exported); PDF/image parsing comes with the `lumen-docs` MCP server | Keeps the workflow testable now |
| Policy agent | Six focused retrieval queries (eligibility, DSCR, leverage/liquidity, bands, terms, approvals), merged; findings may only cite retrieved sections | Context engineering: several narrow queries beat one long one |
| Risk agent | **No LLM**: calls `lumen-risk/score_application` over MCP and validates the result against the shared contract. The explanation is written in the synthesis step | Numbers come from the model, prose from the LLM |
| Tool access | Each agent gets a `scopedTools` gateway with an allowlist; anything else fails as `forbidden` without being sent | Least privilege (SEC-04) |
| MCP client | TypeScript MCP SDK client; `lumen-risk` runs over **stdio** (`uv run … mcp_risk`) or streamable HTTP (`config/tools.yaml`) | Same tools reusable by other MCP clients; verified across TS SDK 1.x and Python SDK 2.x |
| Reviewer | Deterministic checks first (citations within findings, band E/D consistency with policy 5.2); only then the rubric judge. `passed` and `action` are **derived from the scores in code**. One revision; persistent issues escalate | The judge cannot contradict itself or approve what rules forbid |
| Escalation | Domain rules (`evaluateEscalation`) with `config/agents.yaml`: adverse outcome, confidence < 0.75, amount > EUR 150,000 (policy 2.2), missing fields, reviewer not accepting | Escalation is policy-as-code, versioned |
| Budgets | Per case: max 12 steps, max 60,000 tokens; exceeding either fails the run, and the case is escalated | Bounded autonomy and cost (AG-01, NFR-C01, SEC-07) |
| Failure | Any failed step stops the run; the case moves to `awaiting_review` with `processing_failed`, and the failed step's error is stored | Never a silent failure (NFR-R05) |
| Queue | **PostgreSQL as the queue** (`FOR UPDATE SKIP LOCKED` with a lease) instead of Redis Streams | One less service; transactional with the case record. Revisit if throughput requires it |
| Short-term memory | Plan, artifacts and step records (tokens, cost, duration, errors) stored with the case | Auditable runs before tracing exists (Phase 7) |
| Long-term memory | **Deferred** (FR-034 is `Should`) | Needs redaction (Phase 6) before storing case summaries |

## Consequences

- A full case costs about 6 model calls (plan, extraction, findings, synthesis, review, plus repairs); local models make it free, slower and less accurate than hosted ones.
- Quality of the workflow is not yet measured end to end: DS-04 and EV-05 (Phase 5) will grade recommendations.
- The worker runs from the API package (same composition root) as a separate process: `pnpm dev:worker`.
