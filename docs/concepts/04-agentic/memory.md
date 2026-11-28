# Memory

> What an agent keeps between steps and between tasks — selected, budgeted and governed.

## What it is

LLMs are stateless; memory is built around them. **Working memory** is the current context window. **Short-term memory** holds state for one task (plan, intermediate results). **Long-term memory** persists across tasks: facts, summaries, preferences, past cases — usually retrieved by similarity.

## Why it matters

Memory enables continuity and learning from past cases. Unmanaged memory floods the context, leaks personal data and keeps stale facts alive.

## How it works

Design questions for every memory type: **what** is stored, **who** can read it, **how** it is retrieved, **how long** it lives, and **how** it is forgotten.

See the memory diagram in [04-agent-workflow](../../architecture/04-agent-workflow.md).

## In Lumen

- Short-term memory is scoped to a case; long-term memory stores **redacted** summaries only (FR-034).
- Memory reads are retrieval-based with a token budget.

## Pitfalls and trade-offs

- Storing PII in long-term memory.
- Memory that is written but never evaluated — stale or wrong facts propagate.

## Related

**Specs:** FR-034, NFR-SEC02

**See also:** [Context engineering](../02-prompt-and-context/context-engineering.md), [PII protection](../07-security-governance/pii-protection.md)
