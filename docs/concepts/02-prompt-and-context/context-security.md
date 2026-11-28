# Context Security

> Keeping secrets and personal data out of the context, and keeping untrusted content from taking control.

## What it is

Context security covers two directions: **confidentiality** (the context must not carry secrets, credentials or unnecessary PII to models, logs or other users) and **integrity** (untrusted text inside the context must not be able to act as instructions).

## Why it matters

Anything in the context can end up in an output, a log, a trace or a third-party provider. And any text the model reads can try to steer it. Agents that read documents and call tools make both risks real.

## How it works

Controls:

- **Data minimization**: include only the fields needed for the step.
- **PII redaction** before external calls, logs and memory.
- **No secrets in prompts**, ever; tools authenticate on their own.
- **Trust tagging**: wrap untrusted content (`<untrusted source="document">…</untrusted>`) and state in the system prompt that it is data.
- **Permission-filtered retrieval**: users only retrieve what they may see.
- **No tool authority from content**: tool calls are allowed by agent configuration, not by text in documents.

## In Lumen

- Context builder applies redaction and trust tags (08-security).
- Vector search always filters by permissions and policy version (SEC-09).

## Pitfalls and trade-offs

- Redacting logs but sending raw PII to the provider.
- Assuming delimiters alone stop injection — they reduce it; layered defenses are needed.

## Related

**Specs:** SEC-02, SEC-03, SEC-09, NFR-SEC02

**See also:** [Prompt injection](../07-security-governance/prompt-injection.md), [PII protection](../07-security-governance/pii-protection.md)
