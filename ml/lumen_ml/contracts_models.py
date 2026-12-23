"""Generated from packages/contracts/schemas. Do not edit: run `uv run python -m lumen_ml.gen_contracts`."""

from __future__ import annotations

from enum import Enum
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


class RiskBand(Enum):
    A = 'A'
    B = 'B'
    C = 'C'
    D = 'D'
    E = 'E'


class TopFactor(BaseModel):
    model_config = ConfigDict(
        extra='forbid',
    )
    feature: Annotated[str, Field(min_length=1)]
    contribution: float


class RiskAssessment(BaseModel):
    model_config = ConfigDict(
        extra='forbid',
    )
    probability_of_default: Annotated[float, Field(ge=0.0, le=1.0)]
    risk_band: RiskBand
    model_version: Annotated[str, Field(min_length=1)]
    top_factors: list[TopFactor]
    explanation: str
