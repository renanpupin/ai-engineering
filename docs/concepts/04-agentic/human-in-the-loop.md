# Human-in-the-Loop (HITL)

> A human reviews or approves before high-impact actions become final.

## What it is

HITL inserts human judgment at defined points: approving actions, correcting outputs, or labeling data. It can be **blocking** (nothing happens until a human decides) or **asynchronous** (humans review samples after the fact).

## Why it matters

It provides accountability, catches errors that automated checks miss, and creates labeled data to improve the system. In regulated domains it is often mandatory for adverse decisions.

## How it works

Design elements: clear **escalation rules**, a review UI that shows evidence and citations, required **reasons for overrides**, and **metrics** (escalation rate, override rate) to tune the rules.

## In Lumen

- Escalation rules in security-governance §4; no adverse decision without a human (FR-050).
- Overrides require a reason and feed the eval datasets.
- M-H01 (escalation rate) and M-H02 (override rate) drive tuning.

## Pitfalls and trade-offs

- Escalating everything (no efficiency) or nothing (no safety).
- Rubber-stamping: humans approving without real review because the UI hides evidence.

## Related

**Specs:** FR-050, ADR-0011, M-H01–M-H04

**See also:** [Autonomy levels](autonomy-levels.md), [Audit trail](../07-security-governance/audit-trail.md)
