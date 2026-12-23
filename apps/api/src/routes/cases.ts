import { CaseNotFoundError, type CaseRecord } from "@lumen/application";
import type { FastifyInstance } from "fastify";
import type { Services } from "../container";

/** Public view of a case (contracts/api.md). Documents are not echoed back. */
export function caseView(record: CaseRecord) {
  const { snapshot, artifacts, submission } = record;
  return {
    case_id: record.id,
    status: snapshot.status,
    applicant: submission.applicant,
    requested_amount: submission.requested_amount,
    escalation_reasons: snapshot.escalationReasons,
    recommendation: artifacts.recommendation ?? null,
    review: artifacts.review ?? null,
    decision: snapshot.decision,
    extraction: artifacts.extraction ?? null,
    plan: artifacts.plan ?? null,
    steps: artifacts.steps,
    usage: artifacts.usage,
    versions: artifacts.versions,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

/** POST /v1/cases and GET /v1/cases/:id (FR-030, FR-033). Processing is asynchronous. */
export function registerCaseRoutes(app: FastifyInstance, services: Services): void {
  app.post<{ Headers: { "idempotency-key"?: string } }>(
    "/v1/cases",
    {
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
      });
      return reply
        .status(created ? 202 : 200)
        .header("location", `/v1/cases/${record.id}`)
        .send({ case_id: record.id, status: record.snapshot.status });
    },
  );

  app.get<{ Params: { id: string } }>("/v1/cases/:id", async (request) => {
    const record = await services.cases.get(request.params.id);
    if (!record) throw new CaseNotFoundError(`Case ${request.params.id} not found.`);
    return caseView(record);
  });
}
