import type { Principal } from "@lumen/application";
import { can, type Permission } from "@lumen/domain";
import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import type { Services } from "./container";

declare module "fastify" {
  interface FastifyRequest {
    principal?: Principal;
  }
}

function problem(reply: FastifyReply, request: FastifyRequest, status: 401 | 403, title: string) {
  if (status === 401) reply.header("www-authenticate", 'Bearer realm="lumen"');
  return reply
    .status(status)
    .type("application/problem+json")
    .send({
      type: "about:blank",
      title,
      status,
      code: status === 401 ? "unauthenticated" : "forbidden",
      trace_id: request.id,
    });
}

/**
 * Route guard (FR-051): authenticates the bearer token, then checks the permission matrix.
 * Denials are audited (M-S04) without the token.
 */
export function authorize(services: Services, permission: Permission): preHandlerAsyncHookHandler {
  return async function guard(request, reply) {
    const header = request.headers.authorization ?? "";
    const token = /^Bearer\s+(.+)$/i.exec(header)?.[1]?.trim();
    const principal = token ? await services.authenticator.authenticate(token) : null;
    if (!principal) return problem(reply, request, 401, "Not authenticated");
    request.principal = principal;
    if (!can(principal.role, permission)) {
      await services.audit.append({
        actor: { kind: "user", id: principal.userId, role: principal.role },
        action: "access.denied",
        traceId: request.id,
        details: {
          permission,
          method: request.method,
          route: request.routeOptions.url ?? request.url,
        },
      });
      return problem(reply, request, 403, "Not authorized");
    }
  };
}

/** The principal set by `authorize`; routes behind the guard always have one. */
export function principalOf(request: FastifyRequest): Principal {
  if (!request.principal) throw new Error("Route is missing the authorize guard.");
  return request.principal;
}
