# Inference

> Running a trained model to produce outputs — where cost, latency and scale are decided in production.

## What it is

Inference is the use of a trained model on new inputs. For LLMs it has two phases: **prefill** (processing all input tokens in parallel) and **decode** (generating output tokens one by one). For the risk model it is a single fast prediction.

## Why it matters

Training happens occasionally; inference happens on every request. Its cost and latency dominate the economics of an AI product. Engineering levers — model size, batching, caching, quantization, routing, streaming — often matter more than the choice of model.

## How it works

| Metric | Meaning |
|---|---|
| Time to first token (TTFT) | Latency until streaming starts; dominated by prefill |
| Tokens per second | Decode speed |
| Throughput | Requests or tokens served per second across users |
| Cost per request | Tokens × price, or GPU-time for self-hosted models |

Levers: **streaming** (perceived latency), **batching** (throughput), **KV cache / prompt caching** (reuse of computed prefixes), **quantization** (smaller, faster weights), **speculative decoding**, **routing** to smaller models.

## In Lumen

- Hosted inference via the LLM gateway; optional self-hosted inference with vLLM or Ollama (10-deployment).
- Policy Q&A streams answers to meet the TTFT target (NFR-P04).
- The risk model is served by a dedicated model server behind the `lumen-risk` MCP server (p95 < 200 ms, NFR-P03).

## Pitfalls and trade-offs

- Measuring average latency instead of p95/p99.
- Optimizing tokens/s while ignoring queueing under load.
- Self-hosting GPUs that sit idle; scale GPU pools to zero.

## Related

**Specs:** NFR-P01–NFR-P04, NFR-S*

**See also:** [GPU / inference serving](../08-infrastructure/gpu-inference-serving.md), [Model routing](../08-infrastructure/model-routing.md)
