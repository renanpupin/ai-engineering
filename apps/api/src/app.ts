import Fastify, { type FastifyInstance } from "fastify";
import type { Services } from "./container";
import { registerErrorHandler } from "./errors";
import { registerAuditRoutes } from "./routes/audit";
import { registerCaseRoutes } from "./routes/cases";
import { registerPolicyRoutes } from "./routes/policy";

export interface AppOptions {
  readonly logger?: boolean;
  /** Use cases. Omitted in tests that only exercise health endpoints. */
  readonly services?: Services;
}

/** Builds the API without starting it, so tests can use `app.inject`. */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: options.logger ?? false,
    // Reject unknown fields instead of silently dropping them: the API contract is strict.
    ajv: { customOptions: { removeAdditional: false } },
  });
  registerErrorHandler(app);
  // Every response carries the trace id (contracts/api.md).
  app.addHook("onSend", async (request, reply) => {
    reply.header("x-trace-id", request.id);
  });

  // Liveness: the process is up (contracts/api.md, NFR-R01).
  app.get("/health", async () => ({ status: "ok" }));

  // Readiness: dependencies are reachable and a policy is indexed.
  app.get("/ready", async (_request, reply) => {
    if (!options.services) return { status: "ready", checks: {} };
    const { ready, checks } = await options.services.readiness();
    return reply.status(ready ? 200 : 503).send({ status: ready ? "ready" : "not_ready", checks });
  });

  if (options.services) {
    registerPolicyRoutes(app, options.services);
    registerCaseRoutes(app, options.services);
    registerAuditRoutes(app, options.services);
  }

  return app;
}
