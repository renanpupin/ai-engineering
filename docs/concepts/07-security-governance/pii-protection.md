# PII Protection

> Detecting, minimizing and masking personal data wherever it flows.

## What it is

Personally identifiable information (names, IDs, addresses, account numbers, contact details) must be protected under privacy laws such as GDPR. In AI systems PII can leak through prompts to third-party providers, logs, traces, memory, embeddings and outputs.

## Why it matters

AI pipelines copy data into many places by default. Each copy is a liability. Protecting PII by design keeps the system compliant and limits damage from any single leak.

## How it works

- **Classify** fields in schemas (PII or not).
- **Minimize**: send only what a step needs.
- **Redact or pseudonymize** before external calls, logs, traces and long-term memory (reversible tokens where needed).
- **Scan outputs** for PII before returning them.
- **Retention** per data class.

## In Lumen

- Redaction before logs, traces, memory and provider calls (NFR-SEC02); zero PII leaks target (M-S02).
- All data in the project is synthetic; the controls are built as if it were real.

## Pitfalls and trade-offs

- Redacting logs but not trace content or embeddings.

## Related

**Specs:** NFR-SEC02, M-S02, GOV-05, security-governance.md §8

**See also:** [Context security](../02-prompt-and-context/context-security.md), [Memory](../04-agentic/memory.md)
