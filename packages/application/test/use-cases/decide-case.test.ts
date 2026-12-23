// covers: FR-050, FR-051 (only reviewers decide), four-eyes rule, FR-052 (audit event)
import { Case, createRecommendation } from "@lumen/domain";
import { describe, expect, it } from "vitest";
import {
  type AuditEvent,
  type AuditLog,
  type CaseRecord,
  DecideCase,
  emptyArtifacts,
  type NewAuditEvent,
  NotAuthorizedError,
  SegregationOfDutiesError,
} from "../../src";
import { bakery } from "../support/case-fixture";
import { InMemoryCaseRepository } from "../support/in-memory-cases";

class MemoryAudit implements AuditLog {
  readonly events: NewAuditEvent[] = [];
  async append(event: NewAuditEvent) {
    this.events.push(event);
    return event as AuditEvent;
  }
  async listByCase() {
    return [];
  }
  async verify() {
    return { ok: true, events: this.events.length };
  }
}

async function setup(submittedBy = "ana") {
  const repo = new InMemoryCaseRepository();
  const kase = Case.receive("case_1");
  kase.startProcessing();
  kase.complete(createRecommendation({ outcome: "refer", confidence: 0.8, citationCount: 1 }), [
    "outcome_requires_human",
  ]);
  const record: CaseRecord = {
    id: "case_1",
    idempotencyKey: "k",
    submittedBy,
    submission: bakery,
    snapshot: kase.toSnapshot(),
    artifacts: emptyArtifacts(),
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
  await repo.save(record);
  const audit = new MemoryAudit();
  return { repo, audit, decide: new DecideCase({ repo, audit }) };
}

describe("DecideCase", () => {
  it("records the reviewer's decision and an audit event", async () => {
    const { repo, audit, decide } = await setup();

    await decide.execute({
      caseId: "case_1",
      outcome: "refer",
      actor: { userId: "rui", role: "reviewer" },
    });

    expect((await repo.get("case_1"))?.snapshot).toMatchObject({
      status: "decided",
      decision: { outcome: "refer", overridesRecommendation: false },
    });
    expect(audit.events).toEqual([
      expect.objectContaining({ action: "case.decided", outputRef: "decision:refer" }),
    ]);
  });

  it("refuses roles without case:decide", async () => {
    const { decide } = await setup();
    await expect(
      decide.execute({
        caseId: "case_1",
        outcome: "refer",
        actor: { userId: "ada", role: "admin" },
      }),
    ).rejects.toBeInstanceOf(NotAuthorizedError);
  });

  it("refuses a reviewer deciding a case they submitted", async () => {
    const { decide, audit } = await setup("rui");
    await expect(
      decide.execute({
        caseId: "case_1",
        outcome: "refer",
        actor: { userId: "rui", role: "reviewer" },
      }),
    ).rejects.toBeInstanceOf(SegregationOfDutiesError);
    expect(audit.events).toEqual([]);
  });
});
