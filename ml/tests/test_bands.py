"""Risk bands follow policy section 5.1."""

import pytest

from lumen_ml.bands import risk_band


@pytest.mark.parametrize(
    ("pd_value", "band"),
    [
        (0.0, "A"),
        (0.0199, "A"),
        (0.02, "B"),
        (0.05, "B"),
        (0.0501, "C"),
        (0.10, "C"),
        (0.15, "D"),
        (0.20, "D"),
        (0.2001, "E"),
        (1.0, "E"),
    ],
)
def test_bands_match_the_policy_table(pd_value: float, band: str) -> None:
    assert risk_band(pd_value) == band


def test_rejects_invalid_probabilities() -> None:
    with pytest.raises(ValueError):
        risk_band(1.2)
