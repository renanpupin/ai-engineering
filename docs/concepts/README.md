# Concepts

One file per concept used in Lumen. Each file follows the same structure: **What it is**, **Why it matters**, **How it works**, **In Lumen**, **Pitfalls and trade-offs** and **Related** specs and concepts.

Suggested reading order follows the folders: fundamentals first, then how context and retrieval feed agents, then how quality, operations, security and infrastructure make them production-ready.

## LLM fundamentals

| Concept | In one line |
|---|---|
| [Large Language Models (LLMs)](01-llm-fundamentals/llms.md) | Neural networks trained to predict the next token, which turns out to be enough to read, reason, extract and write. |
| [Tokens](01-llm-fundamentals/tokens.md) | The unit an LLM reads, writes, is limited by and bills by. |
| [LLM Parameters](01-llm-fundamentals/llm-parameters.md) | The knobs that control how a model generates text: randomness, length and stopping. |
| [Context Window](01-llm-fundamentals/context-window.md) | The maximum number of tokens a model can consider in one call — its working memory. |
| [Training](01-llm-fundamentals/training.md) | Learning model weights from data — from pre-training a foundation model to training a small task model. |
| [Inference](01-llm-fundamentals/inference.md) | Running a trained model to produce outputs — where cost, latency and scale are decided in production. |
| [Embeddings](01-llm-fundamentals/embeddings.md) | Dense vectors that place semantically similar content close together, enabling search by meaning. |
| [Structured Outputs](01-llm-fundamentals/structured-outputs.md) | Making model output conform to a schema so software can rely on it. |
| [Reasoning Models](01-llm-fundamentals/reasoning-models.md) | Models that spend extra compute thinking before answering — better on hard problems, slower and pricier. |

## Prompt and context engineering

| Concept | In one line |
|---|---|
| [Role & Behavior (System Prompts)](02-prompt-and-context/role-and-behavior.md) | The system prompt defines who the agent is, what it may do, how it behaves and when it refuses. |
| [Prompt Engineering](02-prompt-and-context/prompt-engineering.md) | Designing instructions, examples and structure so a model produces reliable outputs. |
| [Zero-Shot Prompting](02-prompt-and-context/zero-shot.md) | Solving a task from instructions alone, without examples. |
| [Few-Shot Prompting](02-prompt-and-context/few-shot.md) | Including a few worked input → output examples so the model copies the pattern. |
| [Chain-of-Thought (CoT)](02-prompt-and-context/chain-of-thought.md) | Asking the model to reason step by step before answering, which improves multi-step tasks. |
| [ReAct (Reason + Act)](02-prompt-and-context/react.md) | An agent loop that interleaves reasoning with tool calls and observations until the task is done. |
| [Context](02-prompt-and-context/context.md) | Everything the model sees in one call — and the only thing it knows about your task. |
| [Context Engineering](02-prompt-and-context/context-engineering.md) | Deciding what goes into the context, in what form, order and size — the core skill of building agents. |
| [Context Evaluation](02-prompt-and-context/context-evaluation.md) | Measuring whether the context given to the model was relevant, sufficient and used. |
| [Context Security](02-prompt-and-context/context-security.md) | Keeping secrets and personal data out of the context, and keeping untrusted content from taking control. |

## Retrieval (RAG)

| Concept | In one line |
|---|---|
| [Retrieval-Augmented Generation (RAG)](03-retrieval/rag.md) | Retrieve relevant documents at query time and make the model answer from them, with citations. |
| [Vector Database](03-retrieval/vector-database.md) | Storage and fast similarity search over embeddings, with metadata filtering. |
| [Chunking](03-retrieval/chunking.md) | Splitting documents into retrievable units — small enough to be precise, large enough to be meaningful. |
| [Hybrid Search](03-retrieval/hybrid-search.md) | Combining keyword search and vector search to get both exact matches and semantic matches. |
| [Reranking](03-retrieval/reranking.md) | Re-scoring retrieved candidates with a stronger model so the best few reach the LLM. |
| [Citations & Grounding](03-retrieval/citations-and-grounding.md) | Every claim points to its source, and claims without a source are not allowed. |
| [Multimodality](03-retrieval/multimodality.md) | Models that read images, scanned PDFs and charts alongside text. |

## Agentic AI

| Concept | In one line |
|---|---|
| [Agentic AI](04-agentic/agentic-ai.md) | Systems where an LLM decides which steps to take and which tools to use to reach a goal. |
| [Multi-Agent Systems](04-agentic/multi-agent-systems.md) | Several specialized agents coordinated to solve a task, each with a focused role, context and toolset. |
| [Tool Calling](04-agentic/tool-calling.md) | Letting the model request a function call with typed arguments; your code executes it. |
| [Planning](04-agentic/planning.md) | Decomposing a goal into explicit steps before acting, and re-planning when reality differs. |
| [Memory](04-agentic/memory.md) | What an agent keeps between steps and between tasks — selected, budgeted and governed. |
| [Model Context Protocol (MCP)](04-agentic/mcp.md) | An open standard for exposing tools, resources and prompts to AI applications through a common interface. |
| [Autonomy Levels](04-agentic/autonomy-levels.md) | Explicit, configurable limits on what the system may do without a human. |
| [Human-in-the-Loop (HITL)](04-agentic/human-in-the-loop.md) | A human reviews or approves before high-impact actions become final. |

## Quality and evaluation

| Concept | In one line |
|---|---|
| [Test-Driven Development (TDD)](05-quality/tdd.md) | Write a failing test, make it pass with the simplest code, then refactor. |
| [Integration Tests](05-quality/integration-tests.md) | Testing components together with their real dependencies — databases, queues, model servers. |
| [Contract Tests](05-quality/contract-tests.md) | Verifying that producers and consumers agree on the shape and meaning of what they exchange. |
| [Evals](05-quality/evals.md) | Systematic, repeatable measurement of AI output quality on representative datasets. |
| [AI Judge (LLM-as-a-Judge)](05-quality/llm-as-a-judge.md) | Using a model with an explicit rubric to grade outputs that cannot be checked deterministically. |
| [Regression Testing](05-quality/regression-testing.md) | Making sure a change to a prompt, model or retrieval setting does not make anything worse. |
| [Evaluation Tools](05-quality/evaluation-tools.md) | Frameworks and platforms for building datasets, running evals and tracking results. |
| [Hallucination Handling](05-quality/hallucination-handling.md) | Preventing, detecting and containing outputs that are not supported by evidence. |

## Operations: MLOps, LLMOps, AIOps

| Concept | In one line |
|---|---|
| [MLOps](06-operations/mlops.md) | Engineering practices for the full lifecycle of ML models: data, training, release, serving and monitoring. |
| [Experiment Tracking](06-operations/experiment-tracking.md) | Recording every training run's inputs, settings and results so they can be compared and reproduced. |
| [Model Registry](06-operations/model-registry.md) | A versioned catalog of models with lifecycle stages and approvals. |
| [Data and Model Drift](06-operations/drift.md) | When production data or model behavior moves away from what the model was trained on. |
| [LLMOps](06-operations/llmops.md) | Operating LLM applications: prompts, models, evals, tracing, cost and safety as one lifecycle. |
| [Prompt / Version Management](06-operations/prompt-management.md) | Treating prompts as versioned, reviewed, tested and deployable artifacts. |
| [AIOps](06-operations/aiops.md) | Using automation and AI to run operations: anomaly detection, alert correlation, triage. |
| [Observability](06-operations/observability.md) | Understanding what the system is doing — and why — from its outputs: traces, metrics and logs. |
| [Tracing](06-operations/tracing.md) | Following a single request across every service, agent step, tool call and model call. |
| [Production Monitoring](06-operations/production-monitoring.md) | Dashboards, SLOs and alerts that tell you the system is healthy, affordable and correct. |
| [Cost Control](06-operations/cost-control.md) | Keeping inference spend predictable and proportional to value. |

## Security and governance

| Concept | In one line |
|---|---|
| [Guardrails](07-security-governance/guardrails.md) | Checks around model inputs and outputs that pass, transform or block content. |
| [Prompt Injection Attacks](07-security-governance/prompt-injection.md) | Untrusted text that tries to override a model's instructions — the top security risk for LLM apps. |
| [PII Protection](07-security-governance/pii-protection.md) | Detecting, minimizing and masking personal data wherever it flows. |
| [Role-Based Access Control (RBAC)](07-security-governance/rbac.md) | Permissions granted to roles, and roles to users — applied to people and to agents. |
| [Audit Trail](07-security-governance/audit-trail.md) | An immutable record of who — person or agent — did what, when, with which inputs and versions. |
| [Bias and Fairness](07-security-governance/bias-and-fairness.md) | Measuring and limiting unjustified differences in outcomes between groups of people. |
| [Explainability](07-security-governance/explainability.md) | Making it understandable why the system produced a given output. |
| [Red Teaming](07-security-governance/red-teaming.md) | Attacking your own system on purpose to find failures before others do. |

## Infrastructure

| Concept | In one line |
|---|---|
| [Docker](08-infrastructure/docker.md) | Packaging each service with its runtime so it runs the same everywhere. |
| [Kubernetes](08-infrastructure/kubernetes.md) | Orchestrating containers: scheduling, scaling, healing and rolling out services. |
| [CI/CD](08-infrastructure/ci-cd.md) | Automated pipelines that build, test, evaluate and deploy every change. |
| [Infrastructure as Code (IaC)](08-infrastructure/infrastructure-as-code.md) | Defining infrastructure in versioned code, reviewed and applied like any other change. |
| [GPU / Inference Serving](08-infrastructure/gpu-inference-serving.md) | Running open models efficiently on your own hardware. |
| [Semantic Caching](08-infrastructure/semantic-caching.md) | Reusing answers for requests that mean the same thing, not only identical ones. |
| [Model Routing](08-infrastructure/model-routing.md) | Sending each request to the cheapest model that meets its quality bar, with fallbacks. |

## Software engineering

| Concept | In one line |
|---|---|
| [Clean Architecture](09-software-engineering/clean-architecture.md) | Business rules at the center, frameworks and infrastructure at the edges, dependencies pointing inward. |
| [Domain-Driven Design (DDD)](09-software-engineering/ddd.md) | Modeling software around the business domain, its language and its boundaries. |
| [SOLID](09-software-engineering/solid.md) | Five design principles for code that is easy to change. |
| [Design Patterns](09-software-engineering/design-patterns.md) | Named, reusable solutions to recurring design problems. |
| [Clean Code](09-software-engineering/clean-code.md) | Code that reveals its intent and is easy to read, test and change. |
