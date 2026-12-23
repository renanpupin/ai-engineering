"""Loads `config/risk-model.yaml` from the repository root."""

from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel

REPO_ROOT = Path(__file__).resolve().parents[2]


class Split(BaseModel):
    train: float
    validation: float
    holdout: float


class DataConfig(BaseModel):
    rows: int
    seed: int
    split: Split


class Gates(BaseModel):
    auc_min: float
    ks_min: float
    brier_max: float
    disparate_impact_min: float
    disparate_impact_max: float
    equal_opportunity_max: float


class RiskModelConfig(BaseModel):
    version: int
    registered_model_name: str
    data: DataConfig
    candidates: dict[str, dict[str, Any]]
    gates: Gates
    approve_below_pd: float


def load_config(path: Path | None = None) -> RiskModelConfig:
    file = path or REPO_ROOT / "config" / "risk-model.yaml"
    return RiskModelConfig.model_validate(yaml.safe_load(file.read_text(encoding="utf-8")))
