// covers: domain-model.md (case lifecycle, invariants 1 and 2), FR-050, NFR-G03, NFR-R05
import { describe, expect, it } from "vitest";
import {
  autonomyRule,
  Case,
  HumanApprovalRequired,
  human,
  InvalidTransition,
  OverrideReasonRequired,
} from "../../src";
import { aRecommendation } from "../support/builders";

const analyst = human("u-analyst", "analyst");
const reviewer = human("u-reviewer", "reviewer");

function aProcessingCase(): Case {
  const kase = Case.receive("case-1");
  kase.startProcessing();
  return kase;
}

describe("Case lifecycle", () => {
  it("starts as received", () => {
    expect(Case.receive("case-1").status).toBe("received");
  });

  it("is recommended when no escalation rule is met", () => {
    const kase = aProcessingCase();

    kase.complete(aRecommendation(), []);

    expect(kase.status).toBe("recommended");
  });

  it("awaits review when any escalation rule is met", () => {
    const kase = aProcessingCase();

    kase.complete(aRecommendation({ outcome: "reject" }), ["outcome_requires_human"]);

    expect(kase.status).toBe("awaiting_review");
    expect(kase.escalationReasons).toEqual(["outcome_requires_human"]);
  });

  it("is escalated, never dropped, when processing fails", () => {
    const kase = aProcessingCase();

    kase.fail();

    expect(kase.status).toBe("awaiting_review");
    expect(kase.escalationReasons).toEqual(["processing_failed"]);
  });

  it("rejects invalid transitions", () => {
    const kase = Case.receive("case-1");

    expect(() => kase.complete(aRecommendation(), [])).toThrow(InvalidTransition);
  });

  it("cannot be decided twice", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation(), []);
    kase.decide({ outcome: "approve", actor: analyst });

    expect(() => kase.decide({ outcome: "approve", actor: analyst })).toThrow(InvalidTransition);
  });
});

describe("Case decisions", () => {
  it("lets an analyst confirm a recommended approval", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation(), []);

    kase.decide({ outcome: "approve", actor: analyst });

    expect(kase.status).toBe("decided");
    expect(kase.decision).toMatchObject({ outcome: "approve", overridesRecommendation: false });
  });

  it("requires a human for an adverse outcome, whatever the autonomy level", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation({ outcome: "reject" }), ["outcome_requires_human"]);

    expect(() => kase.decide({ outcome: "reject", actor: autonomyRule("1.0.0", "L3") })).toThrow(
      HumanApprovalRequired,
    );
  });

  it.each(["L0", "L1", "L2"] as const)(
    "does not let autonomy level %s issue decisions",
    (level) => {
      const kase = aProcessingCase();
      kase.complete(aRecommendation(), []);

      expect(() =>
        kase.decide({ outcome: "approve", actor: autonomyRule("1.0.0", level) }),
      ).toThrow(HumanApprovalRequired);
    },
  );

  it("lets autonomy level L3 approve a non-escalated case", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation(), []);

    kase.decide({ outcome: "approve", actor: autonomyRule("1.0.0", "L3") });

    expect(kase.decision?.actor).toEqual(autonomyRule("1.0.0", "L3"));
  });

  it("requires a reviewer for escalated cases", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation({ outcome: "refer" }), ["outcome_requires_human"]);

    expect(() => kase.decide({ outcome: "refer", actor: analyst })).toThrow(HumanApprovalRequired);

    kase.decide({ outcome: "refer", actor: reviewer });
    expect(kase.status).toBe("decided");
  });

  it("requires a reason to override the recommendation", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation({ outcome: "reject" }), ["outcome_requires_human"]);

    expect(() => kase.decide({ outcome: "approve", actor: reviewer, reason: "  " })).toThrow(
      OverrideReasonRequired,
    );

    kase.decide({ outcome: "approve", actor: reviewer, reason: "Collateral not considered" });
    expect(kase.decision).toMatchObject({
      outcome: "approve",
      overridesRecommendation: true,
      reason: "Collateral not considered",
    });
  });
});

describe("Case snapshots", () => {
  it("round-trips through a snapshot and keeps enforcing invariants", () => {
    const kase = aProcessingCase();
    kase.complete(aRecommendation({ outcome: "reject" }), ["outcome_requires_human"]);

    const restored = Case.rehydrate(JSON.parse(JSON.stringify(kase.toSnapshot())));

    expect(restored.toSnapshot()).toEqual(kase.toSnapshot());
    expect(() => restored.decide({ outcome: "reject", actor: analyst })).toThrow(
      HumanApprovalRequired,
    );
  });
});
