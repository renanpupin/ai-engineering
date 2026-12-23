from collections.abc import Iterator
from pathlib import Path

import pytest
from mlflow import MlflowClient

from lumen_ml.config import RiskModelConfig, load_config
from lumen_ml.promote import promote
from lumen_ml.serving.scorer import RiskScorer
from lumen_ml.train import TrainingResult, train

TEST_ROWS = 4000

APPLICATION = {
    "annual_revenue": 1_500_000.0,
    "ebitda": 150_000.0,
    "total_debt": 600_000.0,
    "cash": 90_000.0,
    "monthly_operating_expenses": 110_000.0,
    "monthly_debt_service": 14_000.0,
    "years_in_business": 6.0,
    "top_customer_share": 0.45,
}


@pytest.fixture(scope="session")
def config() -> RiskModelConfig:
    return load_config()


@pytest.fixture(scope="session")
def tracking_uri(tmp_path_factory: pytest.TempPathFactory) -> str:
    path: Path = tmp_path_factory.mktemp("mlflow") / "mlflow.db"
    return f"sqlite:///{path}"


@pytest.fixture(scope="session")
def trained(config: RiskModelConfig, tracking_uri: str) -> TrainingResult:
    return train(config, tracking_uri, rows=TEST_ROWS)


@pytest.fixture(scope="session")
def scorer(trained: TrainingResult, tracking_uri: str, config: RiskModelConfig) -> RiskScorer:
    assert trained.registered_version is not None
    client = MlflowClient(tracking_uri=tracking_uri)
    promote(client, config.registered_model_name, trained.registered_version, "test-approver")
    return RiskScorer.from_registry(tracking_uri, config.registered_model_name)


@pytest.fixture
def application() -> Iterator[dict[str, float]]:
    yield dict(APPLICATION)
