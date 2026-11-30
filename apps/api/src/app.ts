import Fastify, { type FastifyInstance } from "fastify";

export interface AppOptions {
  readonly logger?: boolean;
}

/** Builds the API without starting it, so tests can use `app.inject`. */
export function buildApp(options: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  // Liveness: the process is up (contracts/api.md, NFR-R01).
  app.get("/health", async () => ({ status: "ok" }));

  // Readiness: dependencies are reachable. Checks are added as adapters are wired in.
  app.get("/ready", async () => ({ status: "ready", checks: {} }));

  return app;
}
