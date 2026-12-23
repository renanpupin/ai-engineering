import { ToolCallError, type ToolErrorKind, type ToolGateway } from "@lumen/application";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

export type McpServerConfig =
  | {
      readonly transport: "stdio";
      readonly command: string;
      readonly args: readonly string[];
      readonly cwd?: string;
    }
  | { readonly transport: "http"; readonly url: string };

const KINDS: readonly ToolErrorKind[] = [
  "validation_error",
  "not_found",
  "forbidden",
  "unavailable",
];

/**
 * ToolGateway over the Model Context Protocol (ADR-0008). Connects lazily to each server,
 * once, and maps MCP results and tool errors to the application's types.
 */
export class McpToolGateway implements ToolGateway {
  private readonly clients = new Map<string, Promise<Client>>();

  constructor(
    private readonly servers: Readonly<Record<string, McpServerConfig>>,
    private readonly options: {
      readonly timeoutMs: number;
      /** Test seam: supply a transport instead of starting a process or opening a connection. */
      readonly transportFor?: (server: string, config: McpServerConfig) => Transport;
    },
  ) {}

  async call(server: string, tool: string, args: Record<string, unknown>): Promise<unknown> {
    const name = `${server}/${tool}`;
    let client: Client;
    try {
      client = await this.connect(server);
    } catch (error) {
      this.clients.delete(server);
      throw new ToolCallError("unavailable", name, (error as Error).message, { cause: error });
    }

    let result: Awaited<ReturnType<Client["callTool"]>>;
    try {
      result = await client.callTool({ name: tool, arguments: args }, undefined, {
        timeout: this.options.timeoutMs,
      });
    } catch (error) {
      throw new ToolCallError("unavailable", name, (error as Error).message, { cause: error });
    }

    const content = (result.content ?? []) as { type: string; text?: string }[];
    const text = content.find((c) => c.type === "text")?.text ?? "";
    if (result.isError) {
      const kind = KINDS.find((k) => text.includes(`${k}:`)) ?? "validation_error";
      throw new ToolCallError(kind, name, text);
    }
    const structured = result.structuredContent as Record<string, unknown> | undefined;
    if (structured) {
      // Servers wrap non-object results as {"result": ...}.
      const keys = Object.keys(structured);
      return keys.length === 1 && keys[0] === "result" ? structured.result : structured;
    }
    try {
      return JSON.parse(text);
    } catch {
      throw new ToolCallError("validation_error", name, "tool returned no JSON content");
    }
  }

  async close(): Promise<void> {
    const clients = await Promise.allSettled([...this.clients.values()]);
    this.clients.clear();
    await Promise.all(clients.map((c) => (c.status === "fulfilled" ? c.value.close() : undefined)));
  }

  private connect(server: string): Promise<Client> {
    let pending = this.clients.get(server);
    if (!pending) {
      const config = this.servers[server];
      if (!config) return Promise.reject(new Error(`MCP server "${server}" is not configured`));
      const transport = this.options.transportFor?.(server, config) ?? defaultTransport(config);
      const client = new Client({ name: "lumen-agents", version: "1.0.0" });
      pending = client.connect(transport).then(() => client);
      this.clients.set(server, pending);
    }
    return pending;
  }
}

function defaultTransport(config: McpServerConfig): Transport {
  if (config.transport === "http") return new StreamableHTTPClientTransport(new URL(config.url));
  return new StdioClientTransport({
    command: config.command,
    args: [...config.args],
    ...(config.cwd ? { cwd: config.cwd } : {}),
    stderr: "pipe",
  });
}
