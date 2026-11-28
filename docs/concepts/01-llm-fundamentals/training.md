# Training

> Learning model weights from data — from pre-training a foundation model to training a small task model.

## What it is

Training adjusts a model's parameters to minimize a loss on data. For LLMs there are stages: **pre-training** (next-token prediction on huge corpora), **supervised fine-tuning** (instruction/answer pairs), and **preference optimization** (RLHF, DPO). **Parameter-efficient fine-tuning** such as LoRA trains small adapter matrices instead of all weights. Classical ML models (logistic regression, gradient-boosted trees) are trained on tabular data with labeled outcomes.

## Why it matters

Knowing when *not* to train is as important as knowing how. Most LLM applications are solved with prompting and RAG; fine-tuning is justified for consistent format/style, latency or cost reduction with a smaller model, or domain behavior that prompting cannot reach. Tabular risk prediction, on the other hand, is a classic supervised learning problem where a trained model beats an LLM on accuracy, cost and explainability.

## How it works

Decision ladder, cheapest first:

1. Better prompt (instructions, examples).
2. Better context (RAG, tools).
3. Smaller/cheaper model + few-shot.
4. Fine-tuning (LoRA) on curated examples from production and evals.
5. Training from scratch — almost never for LLMs.

For the risk model: data validation → feature engineering → train/validation/holdout split → train candidates → evaluate (AUC, KS, calibration, fairness) → register.

## In Lumen

- The **risk model** is trained in `ml/`, the Python part of the monorepo (logistic regression and XGBoost baselines), tracked in MLflow (FR-020, ADR-0012).
- LLMs are not fine-tuned by default; the eval datasets are designed so they could be reused as fine-tuning data later.
- Training is reproducible: dataset hash, code commit, hyperparameters and environment are recorded.

## Pitfalls and trade-offs

- Data leakage between train and test inflates metrics.
- Fine-tuning on unreviewed outputs bakes in errors and biases.
- Training without a fairness evaluation in a regulated domain.

## Related

**Specs:** FR-020, M-ML01–M-ML03, ADR-0009

**See also:** [Inference](inference.md), [MLOps](../06-operations/mlops.md), [Bias and fairness](../07-security-governance/bias-and-fairness.md)

**References:** Hu et al., *LoRA: Low-Rank Adaptation of Large Language Models* (2021)
