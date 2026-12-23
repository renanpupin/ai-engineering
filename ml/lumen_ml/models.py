"""Candidate models and their explanations (feature contributions).

Contributions are exact SHAP values in log-odds space: XGBoost's native TreeSHAP
(`pred_contribs`) and, for logistic regression, coefficient x standardized feature value.
"""

from typing import Any, Protocol, cast

import numpy as np
import pandas as pd
import xgboost as xgb
from numpy.typing import NDArray
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler


class Model(Protocol):
    """What the pipeline needs from a classifier (scikit-learn API)."""

    def fit(self, x: Any, y: Any) -> Any: ...

    def predict_proba(self, x: Any) -> Any: ...


def build_candidate(name: str, params: dict[str, Any], seed: int) -> Model:
    if name == "logistic_regression":
        pipeline = Pipeline(
            [
                ("scale", StandardScaler()),
                ("model", LogisticRegression(max_iter=2000, random_state=seed, **params)),
            ]
        )
        return cast(Model, pipeline)
    if name == "xgboost":
        booster = xgb.XGBClassifier(eval_metric="logloss", random_state=seed, n_jobs=2, **params)
        return cast(Model, booster)
    raise ValueError(f"Unknown candidate model: {name}")


def predict_pd(model: Model, features: pd.DataFrame) -> NDArray[np.float64]:
    return np.asarray(model.predict_proba(features)[:, 1], dtype=np.float64)


def contributions(model: Model, features: pd.DataFrame) -> tuple[NDArray[np.float64], float]:
    """Per-feature log-odds contributions (rows x features) and the base log-odds."""
    if isinstance(model, xgb.XGBClassifier):
        raw = model.get_booster().predict(xgb.DMatrix(features), pred_contribs=True)
        values = np.asarray(raw, dtype=np.float64)
        return values[:, :-1], float(values[0, -1])
    steps = cast(Any, model).named_steps
    scaler: StandardScaler = steps["scale"]
    logistic: LogisticRegression = steps["model"]
    scaled = scaler.transform(features)
    return np.asarray(scaled * logistic.coef_[0], dtype=np.float64), float(logistic.intercept_[0])
