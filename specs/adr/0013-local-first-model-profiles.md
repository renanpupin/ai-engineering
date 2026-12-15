# ADR-0013 — Local-first model profiles

- **Status:** Accepted
- **Date:** 2026-12-09
- **Related specs:** FR-001, NFR-C04, NFR-R03, NFR-M04, ADR-0004

## Context

ADR-0004 decided that agents request logical tiers and configuration maps tiers to models. We still need to decide **which** models are used by default. Constraints:

- Anyone who clones the repository should be able to run it without paid API keys (NFR-M04).
- The system must also demonstrate hosted frontier models, routing and fallback across providers.
- Model choice must be a configuration change, validated by evals, never a code change.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Hosted API only | Best quality, simplest setup | Requires a paid key to run anything; tests risk real spend |
| Local only (Ollama) | Free, offline, private | Lower quality; no hosted-provider path |
| **Profiles: local by default, hosted optional** | Free to run; hosted path and cross-provider fallback still exercised | Two adapters to maintain; quality differs between profiles |

## Decision

- `config/models.yaml` defines **profiles**. Each maps every tier to an ordered fallback chain of `provider/model` targets.
- The default profile is **`local`** (Ollama). The **`anthropic`** profile uses Claude models and falls back to local models.
- The active profile is chosen with `LUMEN_MODEL_PROFILE`. Providers without credentials are skipped by the router.
- Adapters call vendor HTTP APIs directly (no vendor SDK) to keep them small and to make the request mapping explicit.
- Costs come from a versioned price table, `config/pricing.yaml`; a test fails if any configured model has no price.

## Consequences

- `pnpm ask` and the API work offline after `ollama pull llama3.2:3b`.
- Automated tests never call real models: they use fakes and recorded HTTP responses. Real-model checks belong to evals (Phase 5).
- Eval results must be reported per profile, because quality differs between local and hosted models.

## How we will know it was right

Running the project needs no API key; switching profile requires no code change; eval reports show the quality and cost trade-off between profiles.
