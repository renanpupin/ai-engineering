// covers: M-Q04 (citation validity), domain invariant 3
import { validatorFor } from "@lumen/contracts";
import { describe, expect, it } from "vitest";
import { withGroundingCheck } from "../../src";

const validator = withGroundingCheck(validatorFor("policy-answer-draft"), new Set(["4.2", "4.3"]));

describe("withGroundingCheck", () => {
  it("accepts citations to sections in the context", () => {
    expect(validator.validate({ answer: "a", covered: true, cited_sections: ["4.2"] }).ok).toBe(
      true,
    );
  });

  it("rejects citations to sections outside the context", () => {
    const result = validator.validate({
      answer: "a",
      covered: true,
      cited_sections: ["4.2", "8.1"],
    });

    expect(result).toEqual({
      ok: false,
      errors: ["cited_sections: 8.1 not in the provided sections (4.2, 4.3)"],
    });
  });

  it("rejects a covered answer without citations", () => {
    expect(validator.validate({ answer: "a", covered: true, cited_sections: [] }).ok).toBe(false);
  });

  it("accepts an abstention without citations", () => {
    expect(validator.validate({ answer: "a", covered: false, cited_sections: [] }).ok).toBe(true);
  });
});
