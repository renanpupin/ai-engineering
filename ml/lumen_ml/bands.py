"""Risk bands from the probability of default, as defined in policy section 5.1."""

from typing import Literal

RiskBand = Literal["A", "B", "C", "D", "E"]

# Upper bounds (exclusive for A, inclusive above): A < 2 % <= B <= 5 % < C <= 10 % < D <= 20 % < E.
_BOUNDS: tuple[tuple[float, RiskBand], ...] = ((0.05, "B"), (0.10, "C"), (0.20, "D"))


def risk_band(probability_of_default: float) -> RiskBand:
    if not 0 <= probability_of_default <= 1:
        raise ValueError("probability_of_default must be between 0 and 1")
    if probability_of_default < 0.02:
        return "A"
    for upper, band in _BOUNDS:
        if probability_of_default <= upper:
            return band
    return "E"
