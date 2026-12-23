// covers: FR-011, FR-012, contracts/api.md (errors, readiness), FR-003 (metadata in response)
import { AllModelsFailedError, BudgetExceededError, type LLMProvider } from "@lumen/application";
import { FakeLLMProvider } from "@lumen/infrastructure";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import type { Services } from "../src/container";
import { TOKENS, testServices } from "./support/test-services";

let services: Services | undefined;
afterEach(() => services?.close());

async function appWith(llm: LLMProvider, options: { ingest?: boolean } = {}) {
  services = await testServices(llm, options);
  return buildApp({ services });
}

const ask = (app: Awaited<ReturnType<typeof appWith>>, payload: unknown) =>
  app.inject({
    method: "POST",
    url: "/v1/policy/questions",
    headers: { authorization: `Bearer ${TOKENS.analyst}` },
    payload: payload as object,
  });

const grounded = () =>
  '{"answer":"The minimum DSCR is 1.25.","covered":true,"cited_sections":["4.2"]}';

describe("POST /v1/policy/questions", () => {
  it("answers from the policy with citations, sources and metadata", async () => {
    const llm = new FakeLLMProvider(grounded);
    const app = await appWith(llm);

    const res = await ask(app, {
      question: "What is the minimum debt service coverage ratio DSCR?",
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      answer: "The minimum DSCR is 1.25.",
      covered: true,
      policy_version: "2026.1",
      citations: [{ type: "policy", section_id: "4.2", policy_version: "2026.1" }],
      meta: { llm: { prompt: "policy.answer@2.0.0", provider: "fake", attempts: 1 } },
    });
    expect(res.json().sources[0]).toMatchObject({ section_id: "4.2" });
    expect(llm.requests[0]?.messages[1]?.content).toContain("[Section 4.2]");
  }, 30_000);

  it.each([{}, { question: "" }, { question: "x".repeat(2001) }, { question: "ok", extra: 1 }])(
    "rejects an invalid body with 400 problem+json (case %#)",
    async (payload) => {
      const app = await appWith(new FakeLLMProvider(), { ingest: false });

      const res = await ask(app, payload);

      expect(res.statusCode).toBe(400);
      expect(res.headers["content-type"]).toContain("application/problem+json");
    },
  );

  it.each([
    [new BudgetExceededError(9000, 8000), 429, "budget_exceeded"],
    [new AllModelsFailedError("small", []), 503, "all_models_failed"],
  ])(
    "maps %s to HTTP %i",
    async (error, status, code) => {
      const failing: LLMProvider = { complete: () => Promise.reject(error) };
      const app = await appWith(failing);

      const res = await ask(app, { question: "What is the minimum DSCR?" });

      expect(res.statusCode).toBe(status);
      expect(res.json()).toMatchObject({ status, code, trace_id: expect.any(String) });
    },
    30_000,
  );

  it("returns 502 when the model keeps citing sections outside the context", async () => {
    const app = await appWith(
      new FakeLLMProvider(() => '{"answer":"x","covered":true,"cited_sections":["99"]}'),
    );

    const res = await ask(app, { question: "What is the minimum DSCR?" });

    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ code: "structured_output_invalid" });
  }, 30_000);

  it("returns 503 when no policy has been ingested", async () => {
    const app = await appWith(new FakeLLMProvider(grounded), { ingest: false });

    const res = await ask(app, { question: "What is the minimum DSCR?" });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ code: "policy_not_indexed" });
  });
});

describe("GET /ready", () => {
  it("is ready when the database is reachable and a policy is indexed", async () => {
    const app = await appWith(new FakeLLMProvider());

    const res = await app.inject({ method: "GET", url: "/ready" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ready", checks: { database: "ok", policy: "ok" } });
  }, 30_000);

  it("is not ready before a policy is ingested", async () => {
    const app = await appWith(new FakeLLMProvider(), { ingest: false });

    const res = await app.inject({ method: "GET", url: "/ready" });

    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({
      status: "not_ready",
      checks: { policy: "no policy ingested" },
    });
  });
});
