# Structured Outputs

> Making model output conform to a schema so software can rely on it.

## What it is

Structured output means the model returns data matching a schema (JSON Schema / Pydantic) instead of free text. Providers support it via JSON mode, schema-constrained decoding or tool-call arguments.

## Why it matters

Agents are components in a software system. Free text cannot be validated, routed or tested reliably; typed objects can. Structured outputs turn "parse whatever the model said" into a contract.

## How it works

```python
class PolicyFinding(BaseModel):
    rule_summary: str
    applies: bool
    satisfied: bool | None
    citations: list[Citation] = Field(min_length=1)
```

Flow: schema sent with the request → model output → Pydantic validation → on failure, one retry with the validation error → on second failure, the step fails visibly.

## In Lumen

- Every agent returns a Pydantic model defined in `contracts/agent-io.md`.
- Schema validity on first attempt is a tracked metric (M-Q08).
- Contract tests ensure schemas and their consumers stay compatible.

## Pitfalls and trade-offs

- A valid schema is not a correct answer: validation checks shape, evals check content.
- Over-complex schemas reduce quality; keep fields few and well described.
- Forcing a value for every field invites invention — allow `null` / `missing`.

## Related

**Specs:** contracts/agent-io.md, M-Q08, FR-031

**See also:** [Contract tests](../05-quality/contract-tests.md), [Tool calling](../04-agentic/tool-calling.md)
