import type { FastifyInstance } from "fastify";
import { authorize } from "../auth";
import type { Services } from "../container";

/** GET /v1/audit/cases/:id — the append-only audit trail of one case (FR-052). Auditor, Admin. */
export function registerAuditRoutes(app: FastifyInstance, services: Services): void {
  app.get<{ Params: { id: string } }>(
    "/v1/audit/cases/:id",
    { preHandler: authorize(services, "audit:read") },
    async (request) => {
      const events = await services.audit.listByCase(request.params.id);
      return {
        case_id: request.params.id,
        events: events.map((e) => ({
          seq: e.seq,
          event_id: e.eventId,
          occurred_at: e.occurredAt,
          actor: e.actor,
          action: e.action,
          trace_id: e.traceId,
          input_sha256: e.inputSha256,
          output_ref: e.outputRef,
          versions: e.versions,
          details: e.details,
          hash: e.hash,
          prev_hash: e.prevHash,
        })),
      };
    },
  );
}
