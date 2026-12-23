# Agent I/O Contracts — v1

All agent outputs are structured and validated. Schemas are defined with **Zod** in [`packages/contracts`](../../packages/contracts/src) (ADR-0012), and the code is the normative version of this page. Field names below are normative. TypeScript types are inferred from the schemas (`z.infer<typeof Schema>`), and JSON Schema is generated from them for providers' structured-output APIs and for the Python side.

## Shared

```ts
export const Citation = z.object({
  type: z.enum(["policy", "document"]),
  policy_version: z.string().nullable(),
  section_id: z.string().nullable(),
  document_id: z.string().nullable(),
  page: z.number().int().nullable(),
});
```

## ExtractionResult (AG-02)

```ts
export const ExtractedField = z.object({
  name: z.string(),                          // e.g. "annual_revenue"
  value: z.union([z.number(), z.string()]).nullable(),
  unit: z.string().nullable(),               // e.g. "EUR"
  period: z.string().nullable(),             // e.g. "FY2025"
  confidence: z.number().min(0).max(1),
  status: z.enum(["ok", "missing", "low_confidence"]),
  source: Citation,                          // document + page (+ bounding box)
});

export const ExtractionResult = z.object({
  fields: z.array(ExtractedField),
  document_types: z.array(z.string()),
});
```

Required fields (the risk model's raw features): `annual_revenue`, `ebitda`, `total_debt`, `cash`, `monthly_operating_expenses`, `monthly_debt_service`, `years_in_business`, `top_customer_share`.

The model returns an `ExtractionDraft` with a verbatim `source_quote` per value; values that cannot be found in their quote become `low_confidence` (ADR-0016).

## PolicyFindings (AG-03)

```ts
export const PolicyFinding = z.object({
  rule_summary: z.string(),
  applies: z.boolean(),
  satisfied: z.boolean().nullable(),
  citations: z.array(Citation).min(1),
});

export const PolicyFindings = z.object({
  findings: z.array(PolicyFinding),
  covered: z.boolean(),                      // false → abstain
});
```

## RiskAssessment (AG-04)

Produced by the Python `lumen-risk` server. The Zod schema is the source of truth; the Pydantic model on the Python side is generated from its JSON Schema.

```ts
export const FeatureAttribution = z.object({
  feature: z.string(),
  contribution: z.number(),                  // signed
});

export const RiskAssessment = z.object({
  probability_of_default: z.number().min(0).max(1),
  risk_band: z.enum(["A", "B", "C", "D", "E"]),
  model_version: z.string(),
  top_factors: z.array(FeatureAttribution),
  explanation: z.string(),
});
```

## Recommendation (AG-01)

```ts
export const Recommendation = z.object({
  outcome: z.enum(["approve", "reject", "refer"]),
  confidence: z.number().min(0).max(1),
  risk: RiskAssessment,
  findings: PolicyFindings,
  rationale: z.string(),
  citations: z.array(Citation).min(1),
  escalation_reasons: z.array(z.string()),
});
```

## ReviewResult (AG-05)

```ts
export const CriterionScore = z.object({
  criterion: z.enum([
    "groundedness", "citation_validity", "policy_compliance",
    "completeness", "risk_consistency",
  ]),
  score: z.number().min(0).max(1),
  issues: z.array(z.string()),
});

export const ReviewResult = z.object({
  scores: z.array(CriterionScore),
  passed: z.boolean(),
  action: z.enum(["accept", "revise", "escalate"]),
});
```

## Naming across languages

Contracts describe the **wire format**, so field names are `snake_case` in Zod, JSON Schema and Python alike. Domain entities are free to use idiomatic `camelCase`; adapters map between contracts and the domain. This keeps one spelling per field across languages, with no hidden renaming layer.

## Model drafts

Agents' models return drafts, defined in `packages/contracts/src/drafts.ts` and `plan.ts`: `PlanDraft`, `ExtractionDraft`, `PolicyFindingsDraft`, `RecommendationDraft`. Drafts carry section ids and quotes; the application turns them into the contracts above after checking them against the evidence.

## Generated artifacts

- `packages/contracts/schemas/*.json`: JSON Schema generated with `pnpm contracts:generate` and committed. A test fails if they are out of date.
- `packages/contracts/fixtures/*.json`: shared valid and invalid examples. Both the TypeScript and the Python test suites validate them.
