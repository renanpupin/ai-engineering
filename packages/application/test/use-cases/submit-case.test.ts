// covers: FR-030, NFR-R04 (idempotency)
import { describe, expect, it } from "vitest";
import { IdempotencyConflictError, InvalidSubmissionError } from "../../src";
import { bakery, caseFixture } from "../support/case-fixture";

describe("SubmitCase", () => {
  it("stores a valid application as a received case", async () => {
    const { submit } = await caseFixture();

    const { record, created } = await submit.execute({ submission: bakery, idempotencyKey: "a" });

    expect(created).toBe(true);
    expect(record.snapshot.status).toBe("received");
  });

  it("returns the same case for the same key and payload", async () => {
    const { submit } = await caseFixture();
    const first = await submit.execute({ submission: bakery, idempotencyKey: "a" });

    const second = await submit.execute({ submission: { ...bakery }, idempotencyKey: "a" });

    expect(second).toMatchObject({ created: false, record: { id: first.record.id } });
  });

  it("rejects a reused key with a different payload", async () => {
    const { submit } = await caseFixture();
    await submit.execute({ submission: bakery, idempotencyKey: "a" });

    await expect(
      submit.execute({ submission: { ...bakery, requested_amount: 1 }, idempotencyKey: "a" }),
    ).rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it("rejects an invalid application with readable errors", async () => {
    const { submit } = await caseFixture();

    await expect(
      submit.execute({ submission: { ...bakery, documents: [] }, idempotencyKey: "b" }),
    ).rejects.toThrow(InvalidSubmissionError);
  });
});
