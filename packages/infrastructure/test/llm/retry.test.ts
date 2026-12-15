// covers: NFR-R03 (retry with backoff)
import { LLMError } from "@lumen/application";
import { describe, expect, it, vi } from "vitest";
import { withRetry } from "../../src";

const noSleep = { sleep: async () => {} };

describe("withRetry", () => {
  it("retries transient errors until success", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new LLMError("rate_limited", "429"))
      .mockResolvedValueOnce("ok");

    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 10, ...noSleep })).resolves.toBe(
      "ok",
    );
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry permanent errors", async () => {
    const fn = vi.fn().mockRejectedValue(new LLMError("authentication", "401"));

    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 10, ...noSleep })).rejects.toThrow(
      "401",
    );
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("gives up after the maximum attempts with exponential backoff", async () => {
    const sleeps: number[] = [];
    const fn = vi.fn().mockRejectedValue(new LLMError("unavailable", "503"));

    await expect(
      withRetry(fn, {
        maxAttempts: 3,
        baseDelayMs: 100,
        sleep: async (ms) => void sleeps.push(ms),
      }),
    ).rejects.toThrow("503");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(sleeps[0]).toBeGreaterThanOrEqual(100);
    expect(sleeps[1]).toBeGreaterThanOrEqual(200);
  });
});
