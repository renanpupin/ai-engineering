# Semantic Caching

> Reusing answers for requests that mean the same thing, not only identical ones.

## What it is

A semantic cache embeds incoming requests and returns a stored response when a previous request is similar enough (above a similarity threshold) and still valid. **Prompt caching** (provider-side) is different: it reuses computation for identical prompt prefixes.

## Why it matters

Many questions repeat with different wording. Serving them from cache cuts cost and latency to near zero for those requests.

## How it works

Key = embedding of the normalized request + scope (policy version, user permissions). Invalidate on policy version change. Only cache **non-personalized** answers. Tune the threshold on an eval set: too low returns wrong answers, too high never hits.

## In Lumen

- Used for policy Q&A, scoped to `policy_version` and permissions; target hit rate ≥ 30 % (M-C04).

## Pitfalls and trade-offs

- Returning a cached answer to a subtly different question.
- Caching personalized or case-specific content across users.

## Related

**Specs:** NFR-C05, M-C04

**See also:** [Embeddings](../01-llm-fundamentals/embeddings.md), [Cost control](../06-operations/cost-control.md)
