import { CaseNotFoundError, type CaseRecord } from "@lumen/application";
import { canReadCase, type Outcome } from "@lumen/domain";
import type { FastifyInstance } from "fastify";
import { authorize, principalOf } from "../auth";
import type { Services } from "../container";

/** Public view of a case (contracts/api.md). Documents are not echoed back. */
export function caseView(record: CaseRecord) {
  const { snapshot, artifacts, submission } = record;
  return {
    case_id: record.id,
    status: snapshot.status,
    applicant: submission.applicant,
    requested_amount: submission.requested_amount,
    submitted_by: record.submittedBy ?? null,
    escalation_reasons: snapshot.escalationReasons,
    recommendation: artifacts.recommendation ?? null,
    review: artifacts.review ?? null,
    decision: snapshot.decision,
    extraction: artifacts.extraction ?? null,
    guardrails: artifacts.guardrails ?? [],
    plan: artifacts.plan ?? null,
    steps: artifacts.steps,
    usage: artifacts.usage,
    versions: artifacts.versions,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

const decisionBody = {
  type: "object",
  required: ["outcome"],
  additionalProperties: false,
  properties: {
    outcome: { type: "string", enum: ["approve", "reject", "refer"] },
    reason: { type: "string", minLength: 1, maxLength: 2000 },
  },
} as const;

/**
 * POST /v1/cases, GET /v1/cases/:id (FR-030, FR-033) and POST /v1/cases/:id/decision (FR-050).
 * Processing is asynchronous. Analysts see only their own cases: others get 404, not 403, so
 * case ids cannot be probed.
 */
export function registerCaseRoutes(app: FastifyInstance, services: Services): void {
  app.post<{ Headers: { "idempotency-key"?: string } }>(
    "/v1/cases",
    {
      preHandler: authorize(services, "case:submit"),
      schema: {
        headers: {
          type: "object",
          required: ["idempotency-key"],
          properties: { "idempotency-key": { type: "string", minLength: 8, maxLength: 200 } },
        },
      },
    },
    async (request, reply) => {
      const { record, created } = await services.submitCase.execute({
        submission: request.body,
        idempotencyKey: request.headers["idempotency-key"] ?? "",
        actor: principalOf(request),
        traceId: request.id,
      });
      return reply
        .status(created ? 202 : 200)
        .header("location", `/v1/cases/${record.id}`)
        .send({ case_id: record.id, status: record.snapshot.status });
    },
  );

  app.get<{ Params: { id: string } }>(
    "/v1/cases/:id",
    { preHandler: authorize(services, "case:read") },
    async (request) => {
      const record = await services.cases.get(request.params.id);
      if (!record || !canReadCase(principalOf(request), record.submittedBy ?? null)) {
        throw new CaseNotFoundError(`Case ${request.params.id} not found.`);
      }
      return caseView(record);
    },
  );

  app.post<{ Params: { id: string }; Body: { outcome: Outcome; reason?: string } }>(
    "/v1/cases/:id/decision",
    { preHandler: authorize(services, "case:decide"), schema: { body: decisionBody } },
    async (request) => {
      const record = await services.decideCase.execute({
        caseId: request.params.id,
        outcome: request.body.outcome,
        ...(request.body.reason ? { reason: request.body.reason } : {}),
        actor: principalOf(request),
        traceId: request.id,
      });
      return caseView(record);
    },
  );
}
