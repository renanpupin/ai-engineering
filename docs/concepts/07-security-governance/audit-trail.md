# Audit Trail

> An immutable record of who — person or agent — did what, when, with which inputs and versions.

## What it is

An audit trail is an append-only log of significant events: submissions, agent steps, tool calls, guardrail actions, recommendations, approvals and overrides. Each event identifies the actor, the action, the context and the versions involved.

## Why it matters

Accountability and compliance require being able to reconstruct and justify any decision. For AI systems this means recording not just the outcome but the prompt, model, policy and autonomy versions that produced it.

## How it works

Event fields: `event_id`, `timestamp`, `actor` (user or agent + version), `action`, `case_id`, `trace_id`, input/output references (hashes), versions used. Stored append-only; PII by reference. Any decision can be **replayed** with the same versions (GOV-04).

## In Lumen

- Every decision and side-effecting action creates an audit event (FR-052, GOV-02–GOV-05).

## Pitfalls and trade-offs

- Audit logs that can be edited through the application.
- Logging outcomes without versions — the decision cannot be reproduced.

## Related

**Specs:** FR-052, GOV-02–GOV-05, NFR-G01

**See also:** [RBAC](rbac.md), [Model registry](../06-operations/model-registry.md)
