# @lumen/contracts

## 2.1.0 — 2026-12-22

- Added `CaseSubmission` (loan application with text documents, FR-030).
- Added model drafts for the agents: `PlanDraft`, `ExtractionDraft`, `PolicyFindingsDraft`, `RecommendationDraft`.
- `ExtractedField` names for the risk model: `annual_revenue`, `ebitda`, `total_debt`, `cash`, `monthly_operating_expenses`, `monthly_debt_service`, `years_in_business`, `top_customer_share`.

## 2.0.0 — 2026-12-15

- **Breaking:** `PolicyAnswer` is now grounded in the credit policy: `answer`, `covered`, `policy_version`, `citations` (replaces `in_scope`). A covered answer must have at least one citation.
- Added `PolicyAnswerDraft` (model output: `answer`, `covered`, `cited_sections`).
- Added `RerankResult` (LLM reranker output).

## 1.0.0 — 2026-11-30

- First version: `ExtractionResult`, `PolicyFindings`, `RiskAssessment`, `Recommendation`, `ReviewResult`; `PolicyAnswer` added in Phase 1.
