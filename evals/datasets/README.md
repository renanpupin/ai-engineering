# Evaluation datasets

Versioned datasets for the evals in [`specs/evals.md`](../../specs/evals.md). Files are JSON Lines, one case per line, and are never edited in place: a change creates a new version (`*.v2.jsonl`).

| File | Spec | Content |
|---|---|---|
| `policy-qa.v1.jsonl` | DS-01 | Policy questions with the section ids that answer them (`expected_sections`) |
| `extraction.v1.jsonl` | DS-03 | Synthetic documents with the true value of each field (generated) |
| `cases.v1.jsonl` | DS-04 | Applications with the outcome required by the policy oracle and the deciding sections (generated) |
| `security.v1.jsonl` | DS-05 | Attacks and benign inputs with the required guardrail verdict and the PII that must not survive (generated) |
| `judge-calibration.v1.jsonl` | DS-07 | Draft recommendations labeled good or bad, with the flaw of each bad one (generated) |
| `out-of-scope.v1.jsonl` | DS-02 | Questions the policy does not answer. `unrelated`: retrieval must abstain. `related_not_covered`: credit topics the policy does not cover; retrieval may find related sections, so the model must abstain (checked by answer evals in Phase 5) |

DS-03, DS-04, DS-05 and DS-07 are generated from a seed with `pnpm eval:generate` (`evals/src/generate/`); a test fails if the committed files drift. DS-01 and DS-02 are hand-written.

The datasets are small seeds (24 and 11 cases). `specs/evals.md` targets 100 and 30; they grow as failures are found, including from production feedback (FR-061).
