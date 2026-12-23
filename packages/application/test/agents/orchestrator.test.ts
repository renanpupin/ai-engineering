// covers: FR-030–FR-033, FR-040, FR-050, AG-01–AG-05, SEC-04, NFR-R05
import { describe, expect, it } from "vitest";
import { scopedTools, ToolCallError } from "../../src";
import { bakery, caseFixture, scores } from "../support/case-fixture";
import { FakeTools, riskAssessment, toolUnavailable } from "../support/in-memory-cases";

async function runBakery(overrides: Parameters<typeof caseFixture>[0] = {}) {
  const fixture = await caseFixture(overrides);
  const { record } = await fixture.submit.execute({ submission: bakery, idempotencyKey: "k1" });
  const processed = await fixture.process.processById(record.id);
  return { ...fixture, processed };
}

describe("case workflow", () => {
  it("recommends an approval within autonomy limits, with every artifact recorded", async () => {
    const { processed, tools: gateway } = await runBakery();
    const tools = gateway as FakeTools;

    expect(processed.snapshot.status).toBe("recommended");
    expect(processed.artifacts.recommendation).toMatchObject({
      outcome: "approve",
      citations: [{ section_id: "4.2" }],
      escalation_reasons: [],
      risk: { risk_band: "B" },
    });
    expect(processed.artifacts.plan?.source).toBe("model");
    const agents = processed.artifacts.steps.map((s) => s.agent);
    expect(agents.slice(0, 2)).toEqual(["orchestrator", "document"]);
    expect(new Set(agents.slice(2, 4))).toEqual(new Set(["policy", "risk"])); // parallel level
    expect(agents[4]).toBe("reviewer");
    expect(processed.artifacts.usage.inputTokens).toBeGreaterThan(0);
    expect(processed.artifacts.versions).toMatchObject({
      risk_model: "lumen-risk@1",
      autonomy: "L1",
    });
    expect(tools.calls[0]).toMatchObject({ server: "lumen-risk", tool: "score_application" });
    expect(tools.calls[0]?.args).toMatchObject({
      features: { ebitda: 360000, top_customer_share: 0.22 },
    });
  });

  it("escalates a reject recommendation to human review", async () => {
    const { processed } = await runBakery({
      routes: {
        "decision.synthesize": () =>
          JSON.stringify({
            outcome: "reject",
            confidence: 0.9,
            rationale: "DSCR below 1.10.",
            cited_sections: ["4.2"],
          }),
      },
    });

    expect(processed.snapshot.status).toBe("awaiting_review");
    expect(processed.snapshot.escalationReasons).toContain("outcome_requires_human");
  });

  it("falls back to the default plan when the model's plan is invalid", async () => {
    const { processed } = await runBakery({
      routes: {
        "agents.plan": () =>
          JSON.stringify({ steps: [{ id: "s1", agent: "risk", task: "x", depends_on: [] }] }),
      },
    });

    expect(processed.artifacts.plan?.source).toBe("fallback");
    expect(processed.snapshot.status).toBe("recommended");
  });

  it("escalates, never drops, a case whose risk tool fails", async () => {
    const { processed } = await runBakery({ tools: new FakeTools(toolUnavailable) });

    expect(processed.snapshot).toMatchObject({
      status: "awaiting_review",
      escalationReasons: ["processing_failed"],
    });
    const risk = processed.artifacts.steps.find((s) => s.agent === "risk");
    expect(risk).toMatchObject({ status: "failed" });
    expect(risk?.error).toMatch(/unavailable/);
    expect(processed.artifacts.steps.some((s) => s.agent === "reviewer")).toBe(false);
  });

  it("revises once after reviewer issues, then escalates if they persist", async () => {
    const { processed, llm } = await runBakery({
      routes: {
        "review.judge": () =>
          JSON.stringify({ scores: scores(0.5), passed: false, action: "revise" }),
      },
    });

    expect(llm.callsTo("decision.synthesize")).toBe(2);
    expect(processed.artifacts.review?.action).toBe("escalate");
    expect(processed.snapshot.escalationReasons).toContain("reviewer_escalated");
  });

  it("escalates deterministically when an approval contradicts a band E score", async () => {
    const { processed, llm } = await runBakery({
      tools: new FakeTools(() => riskAssessment("E", 0.3)),
    });

    expect(llm.callsTo("review.judge")).toBe(0);
    expect(processed.artifacts.review).toMatchObject({ action: "escalate", passed: false });
    expect(processed.snapshot.status).toBe("awaiting_review");
  });

  it("stops and escalates when the case token budget is exhausted", async () => {
    const { processed } = await runBakery({ limits: { maxSteps: 12, maxTokensPerCase: 150 } });

    expect(processed.snapshot.status).toBe("awaiting_review");
    expect(
      processed.artifacts.steps.some((s) => s.error?.includes("CaseBudgetExceededError")),
    ).toBe(true);
  });
});

describe("scopedTools", () => {
  it("blocks tools outside an agent's allowlist without calling them", async () => {
    const inner = new FakeTools();
    const tools = scopedTools(inner, ["lumen-risk/score_application"]);

    await expect(tools.call("lumen-cases", "escalate", {})).rejects.toMatchObject({
      kind: "forbidden",
    });
    await expect(tools.call("lumen-cases", "escalate", {})).rejects.toBeInstanceOf(ToolCallError);
    expect(inner.calls).toHaveLength(0);
  });
});
