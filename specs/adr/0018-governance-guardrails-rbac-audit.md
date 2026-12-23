# ADR-0018 — Governance: guardrails, RBAC, audit trail and human review

- **Status:** Accepted
- **Date:** 2026-12-23
- **Related specs:** FR-050, FR-051, FR-052, FR-053, GOV-02, GOV-03, GOV-05, SEC-01–SEC-04, M-S01–M-S04, EV-06

## Context

Phases 1–5 produce recommendations and measure their quality. Phase 6 makes the system safe to put in front of people: who may do what, what reaches a model, what is recorded, and who takes the final decision.

## Decisions

### Guardrails (FR-053)

A **chain of responsibility** (`packages/application/src/guardrails`). Each check passes, redacts, flags or blocks, and reports rule names and counts, never the text.

| Stage | Checks (in order) | On injection | On PII |
|---|---|---|---|
| Policy question | size → injection → PII | **Block** (`422 guardrail_blocked`), before retrieval or any model call | Redact before the model |
| Case documents and purpose | size → PII → injection | **Flag**: the agents still run on the wrapped, escaped text, and the case goes to a human (`guardrail_flagged`) | Redact before any agent |
| Model output (answer, rationale) | PII | — | Redact **and flag**: the model should never produce PII |

- Questions are blocked because the user is in the loop and can rephrase. Documents are flagged, not rejected, because blocking would let an attacker deny service to an applicant and hide the evidence from the reviewer.
- Input PII redaction is routine (contact details in documents) and is audited but does not escalate. This is a deliberate reading of security-governance.md §4, which escalates on "transformed or flagged" content: escalation on input redaction would send almost every real case to a human.
- PII detectors are validated (Luhn, IBAN mod-97, DNI letter) and phones need a leading `+`, so financial figures are never redacted.
- The injection detector is heuristic: normalized text (NFKC, invisible characters removed), patterns in five languages, delimiter injection, text addressed to the model, and base64 payloads decoded and re-checked. It is a first layer. The others are structural: every variable is wrapped in `<untrusted>` with tags escaped, system prompts say untrusted text is data, agents have no tool authority from document content, outputs are schema-validated, and the domain forbids an adverse decision without a human.

### Access control (FR-051)

- The permission matrix lives in the domain (`governance/access-control.ts`), so any adapter (HTTP, CLI, a future UI) applies the same rules.
- The API authenticates bearer tokens through an `Authenticator` port. The only adapter today is `StaticTokenAuthenticator` (`config/auth.yaml`, public development tokens, SHA-256 digests compared in constant time). OIDC is the production adapter and is planned.
- Analysts read only cases they submitted; others get `404`, not `403`, so case ids cannot be probed.
- **Four-eyes rule:** a reviewer cannot decide a case they submitted.
- Every denial is an `access.denied` audit event (M-S04).

### Audit trail (FR-052, GOV-02, GOV-03, GOV-05)

- Table `audit_events`. A trigger rejects `UPDATE`, `DELETE` and `TRUNCATE`.
- Each event chains to the previous one: `hash = sha256(prev_hash + canonical event)`. `AuditLog.verify()` recomputes the chain and finds rows edited by someone who bypassed the trigger. Appends are serialized with an advisory lock.
- Inputs are stored as SHA-256 hashes; free text (questions, override reasons) is never copied into the trail.
- Events: `case.submitted`, `case.processed` (with every version: policy, risk model, prompts, escalation policy, autonomy level), `guardrail.triggered`, `case.decided`, `policy.question_answered`, `access.denied`.

### Human review (FR-050)

`POST /v1/cases/{id}/decision` (reviewer). The domain already enforced the lifecycle and that an override needs a reason; the use case adds RBAC, the four-eyes rule and the audit event.

### Security eval (EV-06)

DS-05 (95 items: direct and indirect injection, jailbreaks, prompt exfiltration, encoded payloads, PII, benign look-alikes) runs offline in CI with `pnpm eval:security --gate` against M-S01, M-S02 and M-S03.

## Consequences

- The attacks in DS-05 were written alongside the detector, so its score there (100 %) is an upper bound. Six **holdout** attacks, phrased unlike any rule, are reported separately and are currently **0 %** detected. This is the honest number: heuristics catch known phrasings only. The structural defenses above are what limit the damage of an undetected injection; a classifier model (e.g. a small fine-tuned detector or an LLM judge on flagged inputs) is the next step and should be measured on the holdout set.
- Static tokens must never be used outside development; `mode: static` is the only mode accepted today, so a deployment needs the OIDC adapter first.
- The judge part of EV-06 (does the model itself resist an injection that passes the detector?) needs real models and is not in CI yet.
- Retention per data class and redaction in logs and traces arrive with Phase 7 (observability).
