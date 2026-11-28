# Agent I/O Contracts — v1

All agent outputs are structured and validated. Schemas are defined with **Zod** in `packages/contracts` (ADR-0012). Field names below are normative. TypeScript types are inferred from the schemas (`z.infer<typeof Schema>`), and JSON Schema is generated from them for providers' structured-output APIs and for the Python side.

## Shared

```ts
export const Citation = z.object({
  type: z.enum(["policy", "document"]),
  policyVersion: z.string().nullable(),
  sectionId: z.string().nullable(),
  documentId: z.string().nullable(),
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
  documentTypes: z.array(z.string()),
});
```

Required fields: `annual_revenue`, `ebitda`, `total_debt`, `cash`, `years_in_business`, `monthly_debt_service`.

## PolicyFindings (AG-03)

```ts
export const PolicyFinding = z.object({
  ruleSummary: z.string(),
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
  probabilityOfDefault: z.number().min(0).max(1),
  riskBand: z.enum(["A", "B", "C", "D", "E"]),
  modelVersion: z.string(),
  topFactors: z.array(FeatureAttribution),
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
  escalationReasons: z.array(z.string()),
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

TypeScript uses `camelCase`; JSON on the wire and Python use `snake_case`. The serialization layer maps between them, and contract tests verify the mapping.
