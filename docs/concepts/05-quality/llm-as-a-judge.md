# AI Judge (LLM-as-a-Judge)

> Using a model with an explicit rubric to grade outputs that cannot be checked deterministically.

## What it is

An AI judge is an LLM prompted to evaluate another model's output against criteria — groundedness, completeness, policy compliance — returning scores and justifications. It can run offline (in evals) or online (as a reviewer step in the product).

## Why it matters

Many quality properties are semantic and cannot be checked with code, and human review does not scale. Judges scale grading — but only once you have verified they agree with humans.

## How it works

Rules:

- **Deterministic checks first** (schema, citation exists, numeric tolerance).
- **Rubric**: explicit criteria and score definitions; ask for a short justification.
- **Independence**: a different model, or at least an independent prompt, from the one being judged.
- **Calibration**: measure agreement with human labels (Cohen's κ) before trusting it.
- **Bias awareness**: judges favor longer answers, their own style, and the first option in pairwise comparisons.

## In Lumen

- The Reviewer agent (AG-05) is an in-product judge that can block or request revision.
- Judge calibration EV-07 must pass (M-Q09) before any judge change ships.

## Pitfalls and trade-offs

- Using an uncalibrated judge as ground truth.
- Judging with the same model and prompt that produced the output.

## Related

**Specs:** AG-05, FR-040, EV-07, M-Q09

**See also:** [Evals](evals.md), [Hallucination handling](hallucination-handling.md)

**References:** Zheng et al., *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena* (2023)
