# Autonomy Levels

> Explicit, configurable limits on what the system may do without a human.

## What it is

Autonomy levels classify how much an AI system can act on its own, from only assisting to acting independently. They make the risk appetite an explicit, versioned configuration instead of an emergent property of prompts.

## Why it matters

Different actions carry different risk. Answering a policy question is harmless; rejecting a loan is not. Levels let you grant autonomy gradually, backed by evidence.

## How it works

| Level | Name | System may |
|---|---|---|
| L0 | Assist | Answer, never act |
| L1 | Recommend | Propose; human decides |
| L2 | Act with approval | Prepare; human confirms in one step |
| L3 | Act | Decide within strict limits, audited |

## In Lumen

- Default L1 for all cases; L3 is documented but disabled (security-governance §3).
- Every decision records the autonomy rule version that applied.

## Pitfalls and trade-offs

- Raising autonomy without production data on override and error rates.

## Related

**Specs:** security-governance.md §3, ADR-0011, NFR-G03

**See also:** [Human-in-the-loop](human-in-the-loop.md)
