# ReAct (Reason + Act)

> An agent loop that interleaves reasoning with tool calls and observations until the task is done.

## What it is

ReAct combines **reasoning** traces with **actions** (tool calls). At each step the model thinks about what it needs, calls a tool, observes the result and decides the next step, until it can produce a final answer.

## Why it matters

It lets an LLM use information it does not have in its weights or its initial context, and adapt when a tool returns something unexpected. It is the basic loop behind most agents.

## How it works

```mermaid
flowchart LR
    T["Thought"] --> A["Action: tool call"] --> O["Observation"] --> T
    T --> F["Final answer"]
```

Production ReAct loops need: a **step limit**, a **token budget**, typed tools, and handling of tool errors as observations rather than crashes.

## In Lumen

- The Orchestrator runs a ReAct loop over its plan; specialized agents run short loops with their own tools (04-agent-workflow).
- Max 12 steps and a per-case token budget; exceeding either escalates the case (FR-032).

## Pitfalls and trade-offs

- Infinite or repetitive loops without step limits.
- Tool outputs treated as instructions — they are untrusted observations.
- Too many tools in one agent confuse selection; keep toolsets small.

## Related

**Specs:** FR-032, AG-01

**See also:** [Tool calling](../04-agentic/tool-calling.md), [Planning](../04-agentic/planning.md)

**References:** Yao et al., *ReAct: Synergizing Reasoning and Acting in Language Models* (2022)
