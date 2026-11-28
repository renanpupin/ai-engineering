# Prompt / Version Management

> Treating prompts as versioned, reviewed, tested and deployable artifacts.

## What it is

Prompt management stores prompts outside application code, with versions, changelogs, owners, parameters and links to eval results. Production references a specific version; rollbacks are instant.

## Why it matters

Prompts are the most frequently changed part of an LLM system and among the most impactful. Without versioning you cannot reproduce an output, compare versions or roll back.

## How it works

```yaml
# prompts/policy/findings.yaml
name: policy.findings
version: 1.3.0
model_tier: mid
parameters: { temperature: 0.1, max_tokens: 800 }
changelog:
  - 1.3.0: require section_id per claim (fixes EV-02 failures)
template: |
  ...
```

Semantic versioning: **major** = output contract change, **minor** = behavior change, **patch** = wording fix.

## In Lumen

- Prompts live in `prompts/`, loaded by `name@version` (FR-002).
- Every case records the prompt versions used.

## Pitfalls and trade-offs

- Editing prompts directly in a UI without review or evals.

## Related

**Specs:** FR-002, GOV-04

**See also:** [Prompt engineering](../02-prompt-and-context/prompt-engineering.md), [Regression testing](../05-quality/regression-testing.md)
