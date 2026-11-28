# Experiment Tracking

> Recording every training run's inputs, settings and results so they can be compared and reproduced.

## What it is

Experiment tracking logs, per run: code version, dataset version/hash, hyperparameters, metrics, plots and artifacts (model files, reports).

## Why it matters

Without it, "the good model" is a file on someone's laptop and nobody knows how it was made. Tracking enables comparison, reproducibility and audits.

## How it works

Training code is Python (`ml/`, ADR-0012):

```python
with mlflow.start_run():
    mlflow.log_params({"model": "xgboost", "max_depth": 4})
    mlflow.log_param("dataset_hash", ds_hash)
    model.fit(X_train, y_train)
    mlflow.log_metrics({"auc": auc, "ks": ks, "brier": brier})
    mlflow.sklearn.log_model(model, "model")
```

## In Lumen

- All risk model runs are tracked in MLflow; prompt experiments are tracked in Langfuse.

## Pitfalls and trade-offs

- Logging metrics without the dataset version — results are not comparable.

## Related

**Specs:** FR-020, ADR-0009

**See also:** [Model registry](model-registry.md), [MLOps](mlops.md)
