# MCP Tool Contracts — v1

Lumen exposes domain capabilities as **Model Context Protocol (MCP)** servers. Agents consume them as tools. Each tool declares an input schema, an output schema, required permission and side effects.

Servers are written in **TypeScript** (MCP TypeScript SDK), except `lumen-risk`, which is written in **Python** (MCP Python SDK) next to the model it serves (ADR-0012). Types below use JSON Schema / TypeScript notation; the wire format is JSON with `snake_case` fields.

| Server | Tool | Input | Output | Side effects | Permission |
|---|---|---|---|---|---|
| `lumen-risk` | `score_application` | `features: Record<string, number>` (raw financials, see below) | `RiskAssessment` with top 5 factors and a factual summary; the Risk agent writes the prose explanation | None | `risk:score` |
| `lumen-risk` | `explain_score` | `features`, `model_version` | `FeatureAttribution[]` | None | `risk:score` |
| `lumen-policy` | `search_policy` | `query: string`, `top_k: integer ≤ 10`, `policy_version?: string` | `Array<{section_id, text, score}>` | None | `policy:read` |
| `lumen-docs` | `parse_pdf` | `document_id` | `pages: Array<{page, text, tables}>` | None | `documents:read` |
| `lumen-docs` | `ocr_image` | `document_id` | `blocks: Array<{text, bbox}>` | None | `documents:read` |
| `lumen-cases` | `escalate` | `case_id`, `reasons: string[]` | `{status}` | Changes case status | `cases:escalate` |

## `lumen-risk` features

Implemented in Phase 3 (`ml/lumen_ml/serving/mcp_risk.py`). Inputs are raw financials; ratios are derived by the server:

`annual_revenue`, `ebitda`, `total_debt`, `cash`, `monthly_operating_expenses`, `monthly_debt_service`, `years_in_business`, `top_customer_share` (0–1).

Errors are raised as tool errors whose message starts with `validation_error:` or `not_found:`.

## Rules

- Tools are **read-only by default**. Tools with side effects are explicitly marked and audited.
- Every tool validates its input and returns typed errors: `validation_error`, `not_found`, `forbidden`, `unavailable`.
- Every tool call carries the caller's identity and trace context.
- Tool descriptions are part of the contract and versioned, because the model reads them.
