import { createRecommendation, type Outcome, type Recommendation } from "../../src";

export function aRecommendation(overrides: Partial<Recommendation> = {}): Recommendation {
  return createRecommendation({
    outcome: "approve" satisfies Outcome,
    confidence: 0.9,
    citationCount: 2,
    ...overrides,
  });
}
