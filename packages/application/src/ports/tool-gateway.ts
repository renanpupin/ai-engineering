import { ApplicationError } from "../errors";

export type ToolErrorKind = "validation_error" | "not_found" | "forbidden" | "unavailable";

/** A tool call failed; the kind mirrors contracts/mcp-tools.md. */
export class ToolCallError extends ApplicationError {
  readonly code = "tool_error";

  constructor(
    readonly kind: ToolErrorKind,
    readonly tool: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(`${tool}: ${kind}: ${message}`, options);
  }
}

/** Port to agent tools exposed by MCP servers (ADR-0008). */
export interface ToolGateway {
  call(server: string, tool: string, args: Record<string, unknown>): Promise<unknown>;
}

/**
 * Least privilege for agents (SEC-04, NFR-SEC04): each agent gets a gateway that only allows
 * the tools on its allowlist. Anything else fails as `forbidden` and is never sent.
 */
export function scopedTools(gateway: ToolGateway, allowed: readonly string[]): ToolGateway {
  const allow = new Set(allowed);
  return {
    call(server, tool, args) {
      const name = `${server}/${tool}`;
      if (!allow.has(name)) {
        return Promise.reject(new ToolCallError("forbidden", name, "not allowed for this agent"));
      }
      return gateway.call(server, tool, args);
    },
  };
}
