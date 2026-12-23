"""Fairness metrics on approval decisions (specs/metrics.md M-F01, M-F02; GOV-07).

Approval follows policy 5.2: bands A to C (probability of default <= 10 %) may be approved.
"""

from dataclasses import asdict, dataclass

import numpy as np
import pandas as pd
from fairlearn.metrics import MetricFrame, selection_rate, true_positive_rate
from numpy.typing import NDArray


@dataclass(frozen=True)
class FairnessMetrics:
    approval_rate_by_group: dict[str, float]
    #: M-F01: approval rate of each group divided by the reference group's, worst case.
    disparate_impact_min: float
    disparate_impact_max: float
    #: M-F02: largest difference in approval rate among creditworthy applicants.
    equal_opportunity_difference: float

    def as_dict(self) -> dict[str, object]:
        return asdict(self)


def fairness_metrics(
    y_true: NDArray[np.int_],
    pd_pred: NDArray[np.float64],
    groups: NDArray[np.str_] | pd.Series,
    approve_below_pd: float,
    reference_group: str = "A",
) -> FairnessMetrics:
    approved = (pd_pred <= approve_below_pd).astype(int)
    creditworthy = 1 - np.asarray(y_true)  # "positive" outcome = would repay
    frame = MetricFrame(
        metrics={"approval_rate": selection_rate, "tpr": true_positive_rate},
        y_true=creditworthy,
        y_pred=approved,
        sensitive_features=np.asarray(groups),
    )
    by_group = frame.by_group
    rates = {str(g): float(v) for g, v in by_group["approval_rate"].items()}
    reference = rates[reference_group]
    ratios = [rate / reference for g, rate in rates.items() if g != reference_group]
    tprs = by_group["tpr"].astype(float)
    return FairnessMetrics(
        approval_rate_by_group=rates,
        disparate_impact_min=float(min(ratios)),
        disparate_impact_max=float(max(ratios)),
        equal_opportunity_difference=float(tprs.max() - tprs.min()),
    )
