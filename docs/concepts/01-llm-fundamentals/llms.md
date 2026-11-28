# Large Language Models (LLMs)

> Neural networks trained to predict the next token, which turns out to be enough to read, reason, extract and write.

## What it is

An LLM is a transformer-based neural network with billions of parameters, trained on large text (and often image) corpora to predict the next token in a sequence. After pre-training, models are usually **instruction-tuned** and aligned (e.g. with reinforcement learning from human feedback) so they follow instructions and behave helpfully and safely.

## Why it matters

LLMs are general-purpose engines for language tasks: classification, extraction, summarization, reasoning, code and tool use. They replace many bespoke NLP models with one interface, but they are **probabilistic**: the same input can produce different outputs, and outputs can be fluent and wrong. Every engineering practice in this repository exists to make that probabilistic component reliable.

## How it works

1. Text is split into **tokens** and mapped to vectors.
2. Stacked **self-attention** layers let every token attend to every previous token in the **context window**.
3. The final layer produces a probability distribution over the vocabulary for the next token.
4. A **sampling** strategy (controlled by parameters such as temperature) picks the token; the loop repeats until a stop condition.

```mermaid
flowchart LR
    T["Prompt tokens"] --> E["Embeddings"] --> A["N × attention + MLP layers"] --> P["Next-token probabilities"] --> S["Sampling"] --> O["Output token"]
    O -->|appended| T
```

## In Lumen

- Every agent calls an LLM through the `LLMProvider` port (ADR-0004), never a vendor SDK directly.
- Agents ask for a **tier** (`small`, `mid`, `reasoning`, `vision`); configuration maps tiers to concrete models.
- Local models (Ollama) and hosted APIs are interchangeable, so the project runs without paid APIs.

## Pitfalls and trade-offs

- Hallucination: confident, unsupported output. Mitigated by grounding, citations and judges.
- Non-determinism makes testing hard. Mitigated by evals, pinned versions and `temperature = 0` for graded steps.
- Knowledge cutoff: models do not know recent facts unless given them in context (RAG).
- Cost and latency grow with model size and tokens; the biggest model is rarely the right default.

## Related

**Specs:** FR-001, ADR-0004

**See also:** [Tokens](tokens.md), [LLM parameters](llm-parameters.md), [Context window](context-window.md), [RAG](../03-retrieval/rag.md)

**References:** Vaswani et al., *Attention Is All You Need* (2017)
