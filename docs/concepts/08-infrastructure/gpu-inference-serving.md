# GPU / Inference Serving

> Running open models efficiently on your own hardware.

## What it is

Self-hosted inference serves open-weight models with engines such as **vLLM**, TGI or Ollama on GPUs (or CPUs for small models). Efficiency comes from **continuous batching**, **paged KV cache**, **quantization** (e.g. 4/8-bit), tensor parallelism and speculative decoding.

## Why it matters

Self-hosting can reduce cost at high volume, keep data in your infrastructure and remove provider rate limits. It trades that for operational complexity and GPU capacity planning.

## How it works

| Decision | Hosted API | Self-hosted |
|---|---|---|
| Low or spiky volume | ✅ | ❌ idle GPUs |
| High, steady volume | 💸 | ✅ |
| Strict data residency | Depends on provider | ✅ |
| Frontier quality needed | ✅ | Limited |
| Ops capacity | Low needed | High needed |

Size GPU memory for weights + KV cache (grows with context length × concurrency).

## In Lumen

- Optional path: vLLM on a GPU node pool behind the LLM gateway, as one more provider (ADR-0004).
- Ollama for local development without paid APIs.

## Pitfalls and trade-offs

- Ignoring KV cache memory and running out under concurrency.
- Comparing costs without counting idle time and engineering effort.

## Related

**Specs:** ADR-0004, 10-deployment

**See also:** [Inference](../01-llm-fundamentals/inference.md), [Model routing](model-routing.md)
