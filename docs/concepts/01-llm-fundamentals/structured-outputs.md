# Structured Outputs

> Making model output conform to a schema so software can rely on it.

## What it is

Structured output means the model returns data matching a schema (JSON Schema, defined in code with Zod) instead of free text. Providers support it via JSON mode, schema-constrained decoding or tool-call arguments.

## Why it matters

Agents are components in a software system. Free text cannot be validated, routed or tested reliably; typed objects can. Structured outputs turn "parse whatever the model said" into a contract.

## How it works

```ts
export const PolicyFinding = z.object({
  ruleSummary: z.string(),
  applies: z.boolean(),
  satisfied: z.boolean().nullable(),
  citations: z.array(Citation).min(1),
});
export type PolicyFinding = z.infer<typeof PolicyFinding>;
```

One definition gives three things: the TypeScript type, runtime validation, and the JSON Schema sent to the provider.

Flow: schema sent with the request → model output → Zod validation (`safeParse`) → on failure, one retry with the validation error → on second failure, the step fails visibly.

## In Lumen

- Every agent returns an object validated by a Zod schema from `packages/contracts` (see `contracts/agent-io.md`).
- Schema validity on first attempt is a tracked metric (M-Q08).
- Contract tests ensure schemas and their consumers stay compatible.

## Pitfalls and trade-offs

- A valid schema is not a correct answer: validation checks shape, evals check content.
- Over-complex schemas reduce quality; keep fields few and well described.
- Forcing a value for every field invites invention — allow `null` / `missing`.

## Related

**Specs:** contracts/agent-io.md, M-Q08, FR-031

**See also:** [Contract tests](../05-quality/contract-tests.md), [Tool calling](../04-agentic/tool-calling.md)
