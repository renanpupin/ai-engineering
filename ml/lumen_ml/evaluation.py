"""Model quality metrics (specs/metrics.md M-ML01-M-ML03)."""

from dataclasses import asdict, dataclass

import numpy as np
from numpy.typing import NDArray
from sklearn.metrics import brier_score_loss, roc_auc_score, roc_curve


@dataclass(frozen=True)
class QualityMetrics:
    auc: float
    ks: float
    brier: float
    default_rate: float
    mean_predicted: float

    def as_dict(self) -> dict[str, float]:
        return asdict(self)


def quality_metrics(y_true: NDArray[np.int_], pd_pred: NDArray[np.float64]) -> QualityMetrics:
    fpr, tpr, _ = roc_curve(y_true, pd_pred)
    return QualityMetrics(
        auc=float(roc_auc_score(y_true, pd_pred)),
        # Kolmogorov-Smirnov: maximum separation between the score distributions of bads and goods.
        ks=float(np.max(tpr - fpr)),
        brier=float(brier_score_loss(y_true, pd_pred)),
        default_rate=float(np.mean(y_true)),
        mean_predicted=float(np.mean(pd_pred)),
    )


def calibration_table(
    y_true: NDArray[np.int_], pd_pred: NDArray[np.float64], bins: int = 10
) -> list[dict[str, float]]:
    """Mean predicted vs. observed default rate per score decile (calibration plot data)."""
    order = np.argsort(pd_pred)
    table = []
    for chunk in np.array_split(order, bins):
        if chunk.size == 0:
            continue
        table.append(
            {
                "mean_predicted": float(np.mean(pd_pred[chunk])),
                "observed_rate": float(np.mean(y_true[chunk])),
                "count": float(chunk.size),
            }
        )
    return table
