import { DomainError } from "../shared/domain-error";
import type { Outcome } from "./outcome";

export interface Recommendation {
  readonly outcome: Outcome;
  readonly confidence: number;
  readonly citationCount: number;
}

export class InvalidRecommendation extends DomainError {
  readonly code = "invalid_recommendation";
}

/** Creates a recommendation, enforcing invariant 3: it must cite its evidence. */
export function createRecommendation(input: Recommendation): Recommendation {
  if (input.confidence < 0 || input.confidence > 1) {
    throw new InvalidRecommendation("Confidence must be between 0 and 1.");
  }
  if (input.citationCount < 1) {
    throw new InvalidRecommendation("A recommendation must cite at least one source.");
  }
  return Object.freeze({ ...input });
}
