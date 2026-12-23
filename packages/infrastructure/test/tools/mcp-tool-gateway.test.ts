// covers: ADR-0008, contracts/mcp-tools.md (typed errors) — real MCP protocol over an in-memory transport
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { McpToolGateway } from "../../src";

function testServer() {
  const server = new McpServer({ name: "lumen-risk", version: "test" });
  server.registerTool(
    "score_application",
    { description: "score", inputSchema: { features: z.record(z.string(), z.number()) } },
    async ({ features }) => {
      if (!("ebitda" in features)) {
        return {
          isError: true,
          content: [{ type: "text" as const, text: "validation_error: ebitda: missing" }],
        };
      }
      return {
        content: [
          { type: "text" as const, text: JSON.stringify({ risk_band: "B", got: features.ebitda }) },
        ],
      };
    },
  );
  return server;
}

let gateway: McpToolGateway | undefined;
afterEach(() => gateway?.close());

function gatewayWithServer() {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  void testServer().connect(serverTransport);
  gateway = new McpToolGateway(
    { "lumen-risk": { transport: "stdio", command: "unused", args: [] } },
    { timeoutMs: 5000, transportFor: () => clientTransport },
  );
  return gateway;
}

describe("McpToolGateway", () => {
  it("calls a tool and parses its JSON result", async () => {
    const result = await gatewayWithServer().call("lumen-risk", "score_application", {
      features: { ebitda: 360000 },
    });

    expect(result).toEqual({ risk_band: "B", got: 360000 });
  });

  it("maps tool errors to typed ToolCallErrors", async () => {
    await expect(
      gatewayWithServer().call("lumen-risk", "score_application", { features: { cash: 1 } }),
    ).rejects.toMatchObject({
      code: "tool_error",
      kind: "validation_error",
      tool: "lumen-risk/score_application",
    });
  });

  it("reports an unknown server as unavailable", async () => {
    await expect(gatewayWithServer().call("lumen-cases", "escalate", {})).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});
