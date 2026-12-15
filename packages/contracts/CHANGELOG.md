# @lumen/contracts

## 2.0.0 — 2026-12-15

- **Breaking:** `PolicyAnswer` is now grounded in the credit policy: `answer`, `covered`, `policy_version`, `citations` (replaces `in_scope`). A covered answer must have at least one citation.
- Added `PolicyAnswerDraft` (model output: `answer`, `covered`, `cited_sections`).
- Added `RerankResult` (LLM reranker output).

## 1.0.0 — 2026-11-30

- First version: `ExtractionResult`, `PolicyFindings`, `RiskAssessment`, `Recommendation`, `ReviewResult`; `PolicyAnswer` added in Phase 1.
