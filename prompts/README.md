# Prompts

Versioned prompts (FR-002, [prompt management](../docs/concepts/06-operations/prompt-management.md)).

```
prompts/<name>/<version>.yaml   # one file per version, never edited after release
prompts/<name>/CHANGELOG.md     # why each version changed
```

Code references prompts as `name@version` (e.g. `policy.answer@1.0.0`). Versions follow semantic versioning: **major** = output contract change, **minor** = behavior change, **patch** = wording fix. Every change runs the evals that cover the prompt (Phase 5).

File format:

```yaml
name: policy.answer
version: 1.0.0
tier: small            # logical model tier, resolved by config/models.yaml
parameters:
  temperature: 0
  max_tokens: 400
system: |              # role, behavior, rules
  ...
user: |                # template; {{variables}} are wrapped as untrusted data
  ...
```
