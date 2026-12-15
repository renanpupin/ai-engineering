# Synthetic credit policy

`credit-policy-2026.1.md` is a **fictional** SMB credit policy written for Lumen. It is not the policy of any real lender and must not be used for real credit decisions.

It is designed for retrieval:

- Every rule lives in a numbered section (`## 4 …`, `### 4.2 …`). The number is the `section_id` that answers must cite.
- Rules contain explicit thresholds, so retrieval and grounding can be checked precisely.
- The frontmatter carries the `version`. Ingesting a new version keeps older versions queryable for audits (FR-010).

Ingest it with `pnpm ingest:policy data/policy/credit-policy-2026.1.md` (see `docs/development.md`).
