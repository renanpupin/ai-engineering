// covers: FR-003, NFR-C03 (refuse before sending)
import { BudgetExceededError } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { FakeLLMProvider, TokenBudgetGuard } from "../../src";

describe("TokenBudgetGuard", () => {
  it("lets requests within budget through", async () => {
    const inner = new FakeLLMProvider();
    const guard = new TokenBudgetGuard(inner, 1000);

    await guard.complete({
      tier: "small",
      messages: [{ role: "user", content: "hi" }],
      maxTokens: 100,
    });

    expect(inner.requests).toHaveLength(1);
  });

  it("refuses requests whose input plus max output exceed the budget, without calling the model", async () => {
    const inner = new FakeLLMProvider();
    const guard = new TokenBudgetGuard(inner, 1000);

    await expect(
      guard.complete({
        tier: "small",
        messages: [{ role: "user", content: "x".repeat(4000) }],
        maxTokens: 100,
      }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(inner.requests).toHaveLength(0);
  });
});
