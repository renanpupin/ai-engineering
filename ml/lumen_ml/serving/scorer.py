"""Scores applications with a registered model and explains each score (FR-021, FR-022)."""

import math
from collections.abc import Mapping
from dataclasses import dataclass

import mlflow
import mlflow.sklearn
import numpy as np
from mlflow import MlflowClient

from lumen_ml.bands import risk_band
from lumen_ml.contracts_models import RiskAssessment, RiskBand, TopFactor
from lumen_ml.features import MODEL_FEATURES, derive_one
from lumen_ml.models import Model, contributions, predict_pd


@dataclass(frozen=True)
class RiskScorer:
    model: Model
    model_version: str
    top_n: int = 5

    @classmethod
    def from_registry(cls, tracking_uri: str, name: str, alias: str = "production") -> "RiskScorer":
        """Loads the model version behind an alias (e.g. `models:/lumen-risk@production`)."""
        mlflow.set_tracking_uri(tracking_uri)
        version = MlflowClient().get_model_version_by_alias(name, alias).version
        model = mlflow.sklearn.load_model(f"models:/{name}@{alias}")
        return cls(model=model, model_version=f"{name}@{version}")

    def attributions(self, raw: Mapping[str, float]) -> list[TopFactor]:
        """All feature contributions, in probability-of-default units, largest effect first.

        Exact SHAP values are additive in log-odds. They are rescaled so they sum to
        (probability of default - base probability), which keeps signs and proportions.
        """
        features = derive_one(raw)
        pd_value = float(predict_pd(self.model, features)[0])
        values, base_log_odds = contributions(self.model, features)
        row = values[0]
        total = float(np.sum(row))
        base_pd = 1 / (1 + math.exp(-base_log_odds))
        scale = (pd_value - base_pd) / total if abs(total) > 1e-12 else 0.0
        factors = [
            TopFactor(feature=name, contribution=round(float(c) * scale, 6))
            for name, c in zip(MODEL_FEATURES, row, strict=True)
        ]
        return sorted(factors, key=lambda f: abs(f.contribution), reverse=True)

    def score(self, raw: Mapping[str, float]) -> RiskAssessment:
        probability = float(predict_pd(self.model, derive_one(raw))[0])
        band = risk_band(probability)
        top = self.attributions(raw)[: self.top_n]
        return RiskAssessment(
            probability_of_default=round(probability, 6),
            risk_band=RiskBand(band),
            model_version=self.model_version,
            top_factors=top,
            explanation=_summary(probability, band, top),
        )


def _summary(probability: float, band: str, factors: list[TopFactor]) -> str:
    """Deterministic, factual summary. The Risk agent turns it into prose (AG-04)."""
    up = [f.feature for f in factors if f.contribution > 0][:2]
    down = [f.feature for f in factors if f.contribution < 0][:2]
    parts = [f"Probability of default {probability:.1%} (band {band})."]
    if up:
        parts.append(f"Increases risk: {', '.join(up)}.")
    if down:
        parts.append(f"Decreases risk: {', '.join(down)}.")
    return " ".join(parts)
