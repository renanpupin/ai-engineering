import {
  AllModelsFailedError,
  ApplicationError,
  BudgetExceededError,
  CaseNotFoundError,
  IdempotencyConflictError,
  InvalidSubmissionError,
  PolicyNotIndexedError,
  StructuredOutputError,
} from "@lumen/application";
import type { FastifyError, FastifyInstance } from "fastify";

interface Problem {
  readonly status: number;
  readonly title: string;
}

/** Maps application errors to HTTP statuses (contracts/api.md). */
function problemFor(error: unknown): Problem {
  if (error instanceof BudgetExceededError) return { status: 429, title: "Token budget exceeded" };
  if (error instanceof AllModelsFailedError) return { status: 503, title: "Model unavailable" };
  if (error instanceof StructuredOutputError) return { status: 502, title: "Invalid model output" };
  if (error instanceof PolicyNotIndexedError) return { status: 503, title: "Policy not indexed" };
  if (error instanceof InvalidSubmissionError) return { status: 400, title: "Invalid application" };
  if (error instanceof IdempotencyConflictError)
    return { status: 409, title: "Idempotency conflict" };
  if (error instanceof CaseNotFoundError) return { status: 404, title: "Case not found" };
  const fastifyError = error as FastifyError;
  if (fastifyError.validation) return { status: 400, title: "Invalid request" };
  return { status: 500, title: "Internal error" };
}

/** Errors follow RFC 9457 (application/problem+json) with the request id as trace id. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const { status, title } = problemFor(error);
    const detail =
      error instanceof ApplicationError || status === 400 ? (error as Error).message : undefined;
    if (status >= 500) request.log.error({ err: error }, title);
    return reply
      .status(status)
      .type("application/problem+json")
      .send({
        type: "about:blank",
        title,
        status,
        ...(detail ? { detail } : {}),
        code: error instanceof ApplicationError ? error.code : undefined,
        trace_id: request.id,
      });
  });
}
