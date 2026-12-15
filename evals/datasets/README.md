# Evaluation datasets

Versioned datasets for the evals in [`specs/evals.md`](../../specs/evals.md). Files are JSON Lines, one case per line, and are never edited in place: a change creates a new version (`*.v2.jsonl`).

| File | Spec | Content |
|---|---|---|
| `policy-qa.v1.jsonl` | DS-01 | Policy questions with the section ids that answer them (`expected_sections`) |
| `out-of-scope.v1.jsonl` | DS-02 | Questions the policy does not answer. `unrelated`: retrieval must abstain. `related_not_covered`: credit topics the policy does not cover; retrieval may find related sections, so the model must abstain (checked by answer evals in Phase 5) |

The datasets are small seeds (24 and 11 cases). `specs/evals.md` targets 100 and 30; they grow as failures are found, including from production feedback (FR-061).
