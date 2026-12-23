"""Training pipeline (FR-020, docs/architecture/06-ml-lifecycle.md).

    uv run python -m lumen_ml.train                 # train, evaluate, register if gates pass
    uv run python -m lumen_ml.train --rows 5000     # faster run

Every candidate is tracked in MLflow with its parameters, dataset hash, quality and fairness
metrics. The best candidate by validation AUC is evaluated on the holdout set; if all gates pass
it is registered and receives the alias "candidate". Promotion to "production" is a separate,
human-approved step (`lumen_ml.promote`).
"""

import argparse
import json
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import mlflow
import mlflow.sklearn
import pandas as pd
from mlflow import MlflowClient
from sklearn.model_selection import train_test_split

from lumen_ml.config import REPO_ROOT, RiskModelConfig, load_config
from lumen_ml.evaluation import calibration_table, quality_metrics
from lumen_ml.fairness import fairness_metrics
from lumen_ml.features import MODEL_FEATURES, derive
from lumen_ml.models import Model, build_candidate, predict_pd
from lumen_ml.synthetic import dataset_hash, generate

DEFAULT_TRACKING_URI = f"sqlite:///{REPO_ROOT / 'ml' / 'mlflow.db'}"
EXPERIMENT = "lumen-risk"


@dataclass(frozen=True)
class TrainingResult:
    run_id: str
    best_candidate: str
    holdout: dict[str, float]
    fairness: dict[str, object]
    gates: dict[str, bool]
    registered_version: str | None


def evaluate_gates(
    holdout: dict[str, float], fairness: dict[str, Any], config: RiskModelConfig
) -> dict[str, bool]:
    g = config.gates
    return {
        "auc": holdout["auc"] >= g.auc_min,
        "ks": holdout["ks"] >= g.ks_min,
        "brier": holdout["brier"] <= g.brier_max,
        "disparate_impact": g.disparate_impact_min
        <= fairness["disparate_impact_min"]
        <= fairness["disparate_impact_max"]
        <= g.disparate_impact_max,
        "equal_opportunity": fairness["equal_opportunity_difference"] <= g.equal_opportunity_max,
    }


def _git_commit() -> str:
    try:
        out = subprocess.run(
            ["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True, check=True
        )
        return out.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def train(config: RiskModelConfig, tracking_uri: str, rows: int | None = None) -> TrainingResult:
    mlflow.set_tracking_uri(tracking_uri)
    mlflow.set_experiment(EXPERIMENT)

    seed = config.data.seed
    data = generate(rows or config.data.rows, seed)
    holdout_size = config.data.split.holdout
    rest, holdout = train_test_split(
        data, test_size=holdout_size, stratify=data["default"], random_state=seed
    )
    validation_share = config.data.split.validation / (1 - holdout_size)
    train_df, validation = train_test_split(
        rest, test_size=validation_share, stratify=rest["default"], random_state=seed
    )

    def xy(frame: pd.DataFrame) -> tuple[pd.DataFrame, Any]:
        return derive(frame), frame["default"].to_numpy()

    x_train, y_train = xy(train_df)
    x_val, y_val = xy(validation)
    x_hold, y_hold = xy(holdout)

    with mlflow.start_run(run_name="training") as parent:
        mlflow.set_tags({"git_commit": _git_commit(), "dataset_hash": dataset_hash(data)})
        mlflow.log_params({"rows": len(data), "seed": seed, "features": ",".join(MODEL_FEATURES)})

        trained: dict[str, tuple[Model, float]] = {}
        for name, params in config.candidates.items():
            with mlflow.start_run(run_name=name, nested=True):
                model = build_candidate(name, params, seed)
                model.fit(x_train, y_train)
                val = quality_metrics(y_val, predict_pd(model, x_val))
                mlflow.log_params({"candidate": name, **params})
                mlflow.log_metrics({f"val_{k}": v for k, v in val.as_dict().items()})
                trained[name] = (model, val.auc)

        best_name, (best_model, _) = max(trained.items(), key=lambda item: item[1][1])
        pd_hold = predict_pd(best_model, x_hold)
        holdout_metrics = quality_metrics(y_hold, pd_hold).as_dict()
        fairness = fairness_metrics(
            y_hold, pd_hold, holdout["owner_group"].to_numpy(), config.approve_below_pd
        ).as_dict()
        gates = evaluate_gates(holdout_metrics, fairness, config)

        mlflow.log_param("best_candidate", best_name)
        mlflow.log_metrics({f"holdout_{k}": v for k, v in holdout_metrics.items()})
        mlflow.log_metrics(
            {
                "fairness_disparate_impact_min": float(fairness["disparate_impact_min"]),  # type: ignore[arg-type]
                "fairness_equal_opportunity_difference": float(
                    fairness["equal_opportunity_difference"]  # type: ignore[arg-type]
                ),
            }
        )
        mlflow.set_tag("gates_passed", str(all(gates.values())).lower())
        with tempfile.TemporaryDirectory() as tmp:
            report = Path(tmp) / "evaluation_report.json"
            report.write_text(
                json.dumps(
                    {
                        "best_candidate": best_name,
                        "holdout": holdout_metrics,
                        "fairness": fairness,
                        "gates": gates,
                        "calibration": calibration_table(y_hold, pd_hold),
                        "gate_thresholds": config.gates.model_dump(),
                    },
                    indent=2,
                )
            )
            mlflow.log_artifact(str(report))

        version: str | None = None
        info = mlflow.sklearn.log_model(
            best_model,
            name="model",
            input_example=x_hold.head(3),
        )
        if all(gates.values()):
            registered = mlflow.register_model(info.model_uri, config.registered_model_name)
            client = MlflowClient()
            version = str(registered.version)
            client.set_model_version_tag(
                config.registered_model_name, version, "gates_passed", "true"
            )
            client.set_model_version_tag(
                config.registered_model_name, version, "candidate", best_name
            )
            client.set_registered_model_alias(config.registered_model_name, "candidate", version)

        return TrainingResult(
            run_id=parent.info.run_id,
            best_candidate=best_name,
            holdout=holdout_metrics,
            fairness=fairness,
            gates=gates,
            registered_version=version,
        )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rows", type=int, default=None)
    parser.add_argument("--tracking-uri", default=DEFAULT_TRACKING_URI)
    args = parser.parse_args()

    result = train(load_config(), args.tracking_uri, args.rows)
    print(json.dumps(result.__dict__, indent=2, default=str))
    if result.registered_version is None:
        raise SystemExit("Gates failed: model not registered.")


if __name__ == "__main__":
    main()
