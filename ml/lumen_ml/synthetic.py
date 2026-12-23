"""Seeded synthetic SMB loan dataset (FR-020). Not real data, not a real portfolio.

Defaults are drawn from a known risk function of the policy ratios, so a good model is
learnable and its quality is measurable. `owner_group` is a synthetic sensitive attribute: it is
never a model feature and exists only to measure fairness (GOV-06, M-F*). Group B businesses
are on average younger, a realistic proxy effect the fairness checks must surface.
"""

import hashlib

import numpy as np
import pandas as pd

from lumen_ml.features import RAW_FEATURES, derive


def generate(rows: int, seed: int) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    group = rng.choice(["A", "B"], size=rows, p=[0.6, 0.4])

    years = rng.gamma(shape=2.5, scale=3.2, size=rows) + 1.0
    years = np.where(group == "B", years * 0.8, years)
    revenue = np.exp(rng.normal(np.log(1_200_000), 0.8, size=rows))
    margin = rng.normal(0.12, 0.07, size=rows)
    ebitda = revenue * margin
    total_debt = revenue * rng.uniform(0.05, 0.9, size=rows)
    tenor_months = rng.integers(24, 61, size=rows)
    monthly_debt_service = total_debt / tenor_months * rng.uniform(1.05, 1.3, size=rows)
    monthly_opex = revenue * (1 - np.clip(margin, -0.2, 0.5)) / 12
    cash = monthly_opex * rng.gamma(shape=2.0, scale=1.0, size=rows)
    top_share = rng.beta(2.0, 5.0, size=rows)

    raw = pd.DataFrame(
        {
            "annual_revenue": revenue.round(2),
            "ebitda": ebitda.round(2),
            "total_debt": total_debt.round(2),
            "cash": cash.round(2),
            "monthly_operating_expenses": monthly_opex.round(2),
            "monthly_debt_service": monthly_debt_service.round(2),
            "years_in_business": years.round(1),
            "top_customer_share": top_share.round(3),
        }
    )
    f = derive(raw)
    log_odds = (
        -3.6
        - 0.9 * (f["dscr"].clip(-2, 4) - 1.5)
        + 0.35 * (f["leverage"].clip(-2, 8) - 3.0)
        - 0.25 * (f["liquidity_months"].clip(0, 6) - 2.0)
        - 0.07 * (f["years_in_business"] - 8.0)
        + 1.6 * (f["top_customer_share"] - 0.3)
        - 2.0 * (f["ebitda_margin"] - 0.12)
        + rng.normal(0, 0.5, size=rows)
    )
    default = rng.random(rows) < 1 / (1 + np.exp(-log_odds))

    raw["owner_group"] = group
    raw["default"] = default.astype(int)
    return raw[[*RAW_FEATURES, "owner_group", "default"]]


def dataset_hash(frame: pd.DataFrame) -> str:
    """Stable fingerprint recorded with every run, so metrics are tied to the exact data."""
    return hashlib.sha256(frame.to_csv(index=False).encode()).hexdigest()
