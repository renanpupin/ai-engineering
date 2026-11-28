# Tool Calling

> Letting the model request a function call with typed arguments; your code executes it.

## What it is

With tool (function) calling, you describe available tools — name, description, JSON Schema for arguments — and the model can respond with a structured request to call one. Your application validates the request, executes the tool, and returns the result to the model.

## Why it matters

Tools connect LLMs to data and actions: search, calculations, databases, APIs. They also move precision-critical work (math, scoring) out of the model into deterministic code.

## How it works

```mermaid
sequenceDiagram
    participant M as Model
    participant A as App
    participant T as Tool
    M->>A: call score_application(features)
    A->>A: validate args + permission
    A->>T: execute
    T-->>A: result
    A-->>M: result (as observation)
```

The **model never executes anything**; the application decides whether a call is allowed.

## In Lumen

- Tools are exposed via MCP and called through a `ToolGateway` that checks permissions and records audit events.
- Tools are read-only by default; `escalate` is the only side-effecting tool and only the Orchestrator has it.

## Pitfalls and trade-offs

- Vague tool descriptions lead to wrong tool selection — descriptions are prompts.
- Trusting model-provided arguments without validation.
- Exposing write tools broadly (excessive agency, SEC-04).

## Related

**Specs:** contracts/mcp-tools.md, SEC-04

**See also:** [MCP](mcp.md), [ReAct](../02-prompt-and-context/react.md), [RBAC](../07-security-governance/rbac.md)
