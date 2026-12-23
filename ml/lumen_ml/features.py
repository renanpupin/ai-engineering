"""Feature definitions shared by training and serving, so both compute them identically.

Applicants send raw financials; the model uses ratios that mirror the credit policy
(data/policy/credit-policy-2026.1.md, section 4).
"""

import math
from collections.abc import Mapping

import numpy as np
import pandas as pd

RAW_FEATURES: tuple[str, ...] = (
    "annual_revenue",
    "ebitda",
    "total_debt",
    "cash",
    "monthly_operating_expenses",
    "monthly_debt_service",
    "years_in_business",
    "top_customer_share",
)

MODEL_FEATURES: tuple[str, ...] = (
    "dscr",
    "leverage",
    "liquidity_months",
    "years_in_business",
    "top_customer_share",
    "log_revenue",
    "ebitda_margin",
)

# Caps keep ratios finite when a denominator is zero or negative.
RATIO_CAP = 10.0


class InvalidFeaturesError(ValueError):
    """Raised with every problem found in a raw feature set."""

    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


def validate_raw(raw: Mapping[str, float]) -> dict[str, float]:
    errors = [f"{name}: missing" for name in RAW_FEATURES if name not in raw]
    unknown = sorted(set(raw) - set(RAW_FEATURES))
    errors += [f"{name}: unknown feature" for name in unknown]
    values: dict[str, float] = {}
    for name in RAW_FEATURES:
        if name not in raw:
            continue
        value = raw[name]
        if not isinstance(value, int | float) or not math.isfinite(value):
            errors.append(f"{name}: must be a finite number")
            continue
        values[name] = float(value)
    if values.get("annual_revenue", 1.0) <= 0:
        errors.append("annual_revenue: must be positive")
    for name in ("total_debt", "cash", "monthly_operating_expenses", "monthly_debt_service"):
        if values.get(name, 0.0) < 0:
            errors.append(f"{name}: must not be negative")
    if not 0 <= values.get("top_customer_share", 0.0) <= 1:
        errors.append("top_customer_share: must be between 0 and 1")
    if values.get("years_in_business", 0.0) < 0:
        errors.append("years_in_business: must not be negative")
    if errors:
        raise InvalidFeaturesError(errors)
    return values


def _ratio(numerator: pd.Series, denominator: pd.Series) -> pd.Series:
    ratio = numerator / denominator.where(denominator > 0)
    return ratio.fillna(RATIO_CAP).clip(-RATIO_CAP, RATIO_CAP)


def derive(frame: pd.DataFrame) -> pd.DataFrame:
    """Raw financials (columns RAW_FEATURES) → model features (columns MODEL_FEATURES)."""
    annual_debt_service = frame["monthly_debt_service"] * 12
    out = pd.DataFrame(index=frame.index)
    # Policy 4.2: DSCR = EBITDA / annual debt service. No debt → capped as very safe.
    out["dscr"] = _ratio(frame["ebitda"], annual_debt_service)
    # Policy 4.3: leverage = total debt / EBITDA. Non-positive EBITDA → capped as very risky.
    out["leverage"] = _ratio(frame["total_debt"], frame["ebitda"])
    # Policy 4.4: months of operating expenses covered by cash.
    out["liquidity_months"] = _ratio(frame["cash"], frame["monthly_operating_expenses"])
    out["years_in_business"] = frame["years_in_business"]
    # Policy 4.5: revenue concentration.
    out["top_customer_share"] = frame["top_customer_share"]
    out["log_revenue"] = np.log10(frame["annual_revenue"])
    out["ebitda_margin"] = (frame["ebitda"] / frame["annual_revenue"]).clip(-1, 1)
    return out[list(MODEL_FEATURES)]


def derive_one(raw: Mapping[str, float]) -> pd.DataFrame:
    return derive(pd.DataFrame([validate_raw(raw)]))
