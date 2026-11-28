# Guardrails

> Checks around model inputs and outputs that pass, transform or block content.

## What it is

Guardrails are programmatic controls applied before content reaches a model (input guardrails) and before model output reaches users or systems (output guardrails). They can be deterministic (schemas, regexes, allowlists), model-based (classifiers) or LLM-based (judges).

## Why it matters

Prompts ask; guardrails enforce. They make safety properties independent of whether the model followed its instructions on a given call.

## How it works

Implemented as a **chain of responsibility** — each guardrail returns `pass`, `transform` (e.g. redact) or `block` — see [08-security](../../architecture/08-security.md).

| Input | Output |
|---|---|
| Schema, size | Schema |
| PII redaction | Citation existence |
| Injection detection | PII scan |
| Permission checks | Policy rules (no adverse auto-decision), toxicity |

## In Lumen

- Input and output chains around every agent run (FR-053).
- Every block or transform emits an audit event with the rule that fired.

## Pitfalls and trade-offs

- Too strict: false positives frustrate users (track M-S03).
- Too slow: model-based guardrails add latency; run cheap checks first.

## Related

**Specs:** FR-053, security-governance.md §2, M-S01, M-S03

**See also:** [Prompt injection](prompt-injection.md), [PII protection](pii-protection.md), [Design patterns](../09-software-engineering/design-patterns.md)
