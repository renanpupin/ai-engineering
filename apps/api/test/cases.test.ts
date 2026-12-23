// covers: FR-030, FR-033, NFR-R04, contracts/api.md (/v1/cases), ADR-0016
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import type { Services } from "../src/container";
import { REPO_ROOT } from "../src/env";
import { agentModel, riskTool } from "./support/agent-model";
import { bearer, testServices } from "./support/test-services";

const bakery = JSON.parse(
  readFileSync(join(REPO_ROOT, "data", "applications", "strong-bakery.json"), "utf8"),
);

let services: Services | undefined;
afterEach(() => services?.close());

async function app() {
  services = await testServices(agentModel(), { tools: riskTool });
  return buildApp({ services });
}

const submit = (a: Awaited<ReturnType<typeof app>>, key: string, payload: unknown = bakery) =>
  a.inject({
    method: "POST",
    url: "/v1/cases",
    headers: { "idempotency-key": key, ...bearer("analyst") },
    payload: payload as object,
  });

describe("/v1/cases", () => {
  it("accepts an application, then the worker produces a recommendation", async () => {
    const a = await app();

    const created = await submit(a, "idem-key-0001");
    expect(created.statusCode).toBe(202);
    const { case_id } = created.json();
    expect(created.headers.location).toBe(`/v1/cases/${case_id}`);
    expect(
      (await a.inject({ url: `/v1/cases/${case_id}`, headers: bearer("analyst") })).json(),
    ).toMatchObject({
      status: "received",
    });

    await services?.processCase.processNext();

    const view = (
      await a.inject({ url: `/v1/cases/${case_id}`, headers: bearer("analyst") })
    ).json();
    expect(view).toMatchObject({
      status: "recommended",
      recommendation: {
        outcome: "approve",
        risk: { risk_band: "A" },
        citations: [{ section_id: "4.2" }],
      },
      escalation_reasons: [],
      versions: { policy: "2026.1", risk_model: "lumen-risk@1" },
    });
    expect(view.steps).toHaveLength(5);
  }, 60_000);

  it("is idempotent: same key and payload return the same case; a different payload conflicts", async () => {
    const a = await app();
    const first = (await submit(a, "idem-key-0002")).json();

    const again = await submit(a, "idem-key-0002");
    const conflict = await submit(a, "idem-key-0002", { ...bakery, requested_amount: 5000 });

    expect(again.statusCode).toBe(200);
    expect(again.json().case_id).toBe(first.case_id);
    expect(conflict.statusCode).toBe(409);
  }, 30_000);

  it("rejects a missing Idempotency-Key and an invalid application with 400", async () => {
    const a = await app();

    const noKey = await a.inject({
      method: "POST",
      url: "/v1/cases",
      headers: bearer("analyst"),
      payload: bakery,
    });
    const invalid = await submit(a, "idem-key-0003", { ...bakery, documents: [] });

    expect(noKey.statusCode).toBe(400);
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ code: "invalid_submission" });
  }, 30_000);

  it("returns 404 for an unknown case", async () => {
    const a = await app();

    const res = await a.inject({ url: "/v1/cases/case_missing", headers: bearer("reviewer") });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: "case_not_found" });
  }, 30_000);
});
