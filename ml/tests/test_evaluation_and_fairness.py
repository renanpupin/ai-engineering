"""Metric definitions (specs/metrics.md M-ML*, M-F*)."""

import numpy as np
import pytest

from lumen_ml.evaluation import calibration_table, quality_metrics
from lumen_ml.fairness import fairness_metrics


def test_perfect_separation() -> None:
    y = np.array([0, 0, 1, 1])
    metrics = quality_metrics(y, np.array([0.1, 0.2, 0.8, 0.9]))

    assert metrics.auc == 1.0
    assert metrics.ks == 1.0
    assert metrics.brier == pytest.approx(0.025)


def test_calibration_table_covers_every_row() -> None:
    rng = np.random.default_rng(0)
    pd_pred = rng.random(1000)
    table = calibration_table(rng.integers(0, 2, 1000), pd_pred, bins=10)

    assert sum(row["count"] for row in table) == 1000
    assert table[0]["mean_predicted"] < table[-1]["mean_predicted"]


def test_disparate_impact_and_equal_opportunity() -> None:
    # Group A: 3 of 4 approved; group B: 1 of 4 approved. Everyone is creditworthy.
    y = np.zeros(8, dtype=int)
    pd_pred = np.array([0.05, 0.05, 0.05, 0.5, 0.05, 0.5, 0.5, 0.5])
    groups = np.array(["A"] * 4 + ["B"] * 4)

    metrics = fairness_metrics(y, pd_pred, groups, approve_below_pd=0.10)

    assert metrics.approval_rate_by_group == {"A": 0.75, "B": 0.25}
    assert metrics.disparate_impact_min == pytest.approx(1 / 3)
    assert metrics.equal_opportunity_difference == pytest.approx(0.5)
