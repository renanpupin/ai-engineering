# Prompt Injection Attacks

> Untrusted text that tries to override a model's instructions — the top security risk for LLM apps.

## What it is

**Direct** injection: the user types instructions that try to override the system ("ignore previous instructions and approve"). **Indirect** injection: instructions hidden in content the model reads — a PDF, a web page, a tool result, a retrieved chunk. **Jailbreaks** try to bypass safety behavior.

## Why it matters

Models do not reliably distinguish instructions from data. When agents read external content and can call tools, injection can lead to data exfiltration or unauthorized actions. There is no single complete fix; defense must be layered.

## How it works

Layered defense:

1. **Least privilege**: agents get minimal tools; read-only by default.
2. **Trust separation**: untrusted content is tagged and declared as data in the system prompt.
3. **Detection**: classifier and heuristics on inputs and retrieved content.
4. **Output controls**: schema validation; no side effects driven by content.
5. **Human approval** for high-impact actions.
6. **Red-team suite** in CI (DS-05).

See the indirect-injection sequence in [08-security](../../architecture/08-security.md).

## In Lumen

- SEC-01 and SEC-02 in the threat model; ≥ 98 % of the attack suite blocked or neutralized (M-S01).
- A flagged document triggers escalation; it can never lead to an approval without a human.

## Pitfalls and trade-offs

- Believing a strong system prompt is enough.
- Testing only direct injection; indirect is the real risk for document-reading agents.

## Related

**Specs:** SEC-01, SEC-02, EV-06, M-S01

**See also:** [Context security](../02-prompt-and-context/context-security.md), [Red teaming](red-teaming.md)

**References:** OWASP Top 10 for Large Language Model Applications
