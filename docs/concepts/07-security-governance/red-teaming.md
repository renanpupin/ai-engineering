# Red Teaming

> Attacking your own system on purpose to find failures before others do.

## What it is

Red teaming is adversarial testing: humans and automated generators try to make the system misbehave — injections, jailbreaks, data exfiltration, harmful or biased outputs, excessive actions.

## Why it matters

Normal evals measure expected use. Attackers do unexpected things. Red teaming discovers new failure modes and turns them into regression tests.

## How it works

Loop: **threat model → attack cases → run → triage → fix → add to suite**. Automated attack variants (rephrasing, encoding, multi-turn, hidden text in documents) keep the suite growing.

## In Lumen

- Adversarial dataset DS-05 runs as EV-06 in CI; new findings are added as cases.

## Pitfalls and trade-offs

- A one-off exercise instead of a continuous suite.

## Related

**Specs:** EV-06, DS-05, M-S01

**See also:** [Prompt injection](prompt-injection.md), [Regression testing](../05-quality/regression-testing.md)
