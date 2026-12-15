# policy.answer

## 1.0.0 — 2026-12-09

- First version (Phase 1). Answers from general credit knowledge, no retrieval yet.
- Output contract: `PolicyAnswer` (`answer`, `in_scope`).

## 2.0.0 — 2026-12-15

- **Breaking (output contract):** answers are grounded in retrieved policy sections (Phase 2, RAG).
- Output contract `PolicyAnswerDraft`: `answer`, `covered`, `cited_sections` (replaces `in_scope`).
- New variables: `policy_version`, `policy_context`.
