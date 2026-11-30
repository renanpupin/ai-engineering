// covers: contracts/api.md (/health, /ready), NFR-R01
import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";

describe("health endpoints", () => {
  const app = buildApp();
  afterAll(() => app.close());

  it("GET /health reports the process is alive", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("GET /ready reports readiness", async () => {
    const res = await app.inject({ method: "GET", url: "/ready" });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: "ready" });
  });
});
