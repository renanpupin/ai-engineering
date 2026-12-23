"""Feature definitions follow the credit policy ratios (policy section 4)."""

import pytest

from lumen_ml.features import MODEL_FEATURES, RATIO_CAP, InvalidFeaturesError, derive_one


def test_ratios_follow_the_policy_formulas(application: dict[str, float]) -> None:
    f = derive_one(application).iloc[0]

    assert f["dscr"] == pytest.approx(150_000 / (14_000 * 12))  # policy 4.2
    assert f["leverage"] == pytest.approx(600_000 / 150_000)  # policy 4.3
    assert f["liquidity_months"] == pytest.approx(90_000 / 110_000)  # policy 4.4
    assert list(f.index) == list(MODEL_FEATURES)


def test_ratios_are_capped_when_the_denominator_is_not_positive(
    application: dict[str, float],
) -> None:
    f = derive_one({**application, "ebitda": -10_000.0, "monthly_debt_service": 0.0}).iloc[0]

    assert f["leverage"] == RATIO_CAP
    assert f["dscr"] == RATIO_CAP


def test_reports_every_invalid_field(application: dict[str, float]) -> None:
    bad = {**application, "annual_revenue": -1.0, "top_customer_share": 1.5, "extra": 1.0}
    del bad["cash"]

    with pytest.raises(InvalidFeaturesError) as error:
        derive_one(bad)

    assert set(error.value.errors) == {
        "cash: missing",
        "extra: unknown feature",
        "annual_revenue: must be positive",
        "top_customer_share: must be between 0 and 1",
    }
