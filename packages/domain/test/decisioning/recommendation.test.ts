// covers: domain invariant 3, contracts/agent-io.md (Recommendation)
import { describe, expect, it } from "vitest";
import { createRecommendation, InvalidRecommendation } from "../../src";

describe("createRecommendation", () => {
  it("creates an immutable recommendation", () => {
    const rec = createRecommendation({ outcome: "approve", confidence: 0.8, citationCount: 1 });

    expect(rec.outcome).toBe("approve");
    expect(Object.isFrozen(rec)).toBe(true);
  });

  it("rejects a recommendation without citations", () => {
    expect(() =>
      createRecommendation({ outcome: "approve", confidence: 0.8, citationCount: 0 }),
    ).toThrow(InvalidRecommendation);
  });

  it.each([-0.1, 1.1])("rejects confidence %s outside [0, 1]", (confidence) => {
    expect(() => createRecommendation({ outcome: "refer", confidence, citationCount: 1 })).toThrow(
      InvalidRecommendation,
    );
  });
});
