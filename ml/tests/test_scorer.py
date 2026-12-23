"""Scoring and explanations (FR-021, FR-022), validated against the shared contract."""

import math

import pytest

from lumen_ml.bands import risk_band
from lumen_ml.contracts import validation_errors
from lumen_ml.features import MODEL_FEATURES, InvalidFeaturesError, derive_one
from lumen_ml.models import contributions
from lumen_ml.serving.scorer import RiskScorer


def test_score_matches_the_cross_language_contract(
    scorer: RiskScorer, application: dict[str, float]
) -> None:
    assessment = scorer.score(application)
    payload = assessment.model_dump(mode="json")

    assert validation_errors("risk-assessment", payload) == []
    assert payload["risk_band"] == risk_band(assessment.probability_of_default)
    assert payload["model_version"].startswith("lumen-risk@")
    assert len(payload["top_factors"]) == scorer.top_n


def test_attributions_cover_every_feature_and_add_up(
    scorer: RiskScorer, application: dict[str, float]
) -> None:
    factors = scorer.attributions(application)
    _, base_log_odds = contributions(scorer.model, derive_one(application))
    base_pd = 1 / (1 + math.exp(-base_log_odds))

    assert {f.feature for f in factors} == set(MODEL_FEATURES)
    total = sum(f.contribution for f in factors)
    assert total == pytest.approx(
        scorer.score(application).probability_of_default - base_pd, abs=1e-4
    )


def test_riskier_financials_score_higher(scorer: RiskScorer, application: dict[str, float]) -> None:
    safe = scorer.score({**application, "monthly_debt_service": 2_000.0, "cash": 600_000.0})
    risky = scorer.score({**application, "ebitda": 20_000.0, "cash": 5_000.0})

    assert risky.probability_of_default > safe.probability_of_default


def test_invalid_features_are_rejected(scorer: RiskScorer) -> None:
    with pytest.raises(InvalidFeaturesError):
        scorer.score({"annual_revenue": 100.0})
