# Model Context Protocol (MCP)

> An open standard for exposing tools, resources and prompts to AI applications through a common interface.

## What it is

MCP defines how an AI application (the **client/host**) connects to **servers** that expose **tools** (callable functions), **resources** (readable data) and **prompts** (templates). It uses JSON-RPC over transports such as stdio or HTTP.

## Why it matters

Without a standard, every agent framework reinvents tool integration. With MCP, a capability is built once and reused by any compatible client — your agents, IDE assistants, chat apps — with explicit schemas and a clear process boundary for security.

## How it works

```mermaid
flowchart LR
    subgraph Host["Lumen agent runtime"]
        C["MCP client"]
    end
    C <-->|JSON-RPC| S1["lumen-policy server"]
    C <-->|JSON-RPC| S2["lumen-risk server"]
    S1 --> DB[("pgvector")]
    S2 --> MS["Model server"]
```

## In Lumen

- Domain capabilities are MCP servers: `lumen-policy`, `lumen-risk`, `lumen-docs`, `lumen-cases` (ADR-0008).
- Contract tests verify each tool's schema; tool descriptions are versioned.

## Pitfalls and trade-offs

- Installing third-party MCP servers without review: they run code and can inject content.
- Exposing too many tools to one agent.

## Related

**Specs:** ADR-0008, contracts/mcp-tools.md

**See also:** [Tool calling](tool-calling.md), [Contract tests](../05-quality/contract-tests.md)

**References:** modelcontextprotocol.io — specification
