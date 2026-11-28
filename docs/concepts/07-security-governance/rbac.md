# Role-Based Access Control (RBAC)

> Permissions granted to roles, and roles to users — applied to people and to agents.

## What it is

RBAC assigns permissions (submit case, decide case, manage prompts) to roles (Analyst, Reviewer, Admin, Auditor), and roles to identities. In agentic systems, agents also have identities and permissions: which tools they may call, for which case and on behalf of which user.

## Why it matters

Agents act on behalf of users. Without scoped agent permissions, an agent can do more than the user who triggered it (privilege escalation through the agent).

## How it works

Check permissions at two points: the **API** (user → action) and the **tool gateway** (agent → tool, scoped to the case and the calling user). See the matrix in `security-governance.md §5`.

## In Lumen

- OIDC roles mapped to RBAC at the API; tool allowlists per agent; `cases:escalate` only for the Orchestrator.
- Denied checks are logged and monitored (M-S04).

## Pitfalls and trade-offs

- One powerful service account shared by all agents.

## Related

**Specs:** FR-051, security-governance.md §5, NFR-SEC04

**See also:** [Tool calling](../04-agentic/tool-calling.md), [Audit trail](audit-trail.md)
