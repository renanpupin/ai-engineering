"""Training pipeline: tracking, gates, registry and promotion (FR-020, ADR-0015)."""

import pytest
from mlflow import MlflowClient

from lumen_ml.config import RiskModelConfig
from lumen_ml.promote import PromotionRefusedError, promote
from lumen_ml.train import TrainingResult, train


def test_registers_the_best_candidate_when_every_gate_passes(
    trained: TrainingResult, tracking_uri: str, config: RiskModelConfig
) -> None:
    assert all(trained.gates.values()), trained.gates
    assert trained.best_candidate in config.candidates
    assert trained.holdout["auc"] >= config.gates.auc_min

    client = MlflowClient(tracking_uri=tracking_uri)
    version = client.get_model_version_by_alias(config.registered_model_name, "candidate")
    assert str(version.version) == trained.registered_version
    assert version.tags["gates_passed"] == "true"


def test_tracks_parameters_metrics_and_lineage(trained: TrainingResult, tracking_uri: str) -> None:
    run = MlflowClient(tracking_uri=tracking_uri).get_run(trained.run_id)

    assert run.data.tags["dataset_hash"]
    assert "holdout_auc" in run.data.metrics
    assert "fairness_disparate_impact_min" in run.data.metrics
    assert run.data.params["best_candidate"] == trained.best_candidate


def test_does_not_register_a_model_that_fails_a_gate(
    config: RiskModelConfig, tmp_path: pytest.TempPathFactory
) -> None:
    strict = config.model_copy(update={"gates": config.gates.model_copy(update={"auc_min": 0.999})})

    result = train(strict, f"sqlite:///{tmp_path}/strict.db", rows=2000)

    assert result.gates["auc"] is False
    assert result.registered_version is None


def test_promotion_requires_passed_gates_and_an_approver(
    trained: TrainingResult, tracking_uri: str, config: RiskModelConfig
) -> None:
    client = MlflowClient(tracking_uri=tracking_uri)
    name = config.registered_model_name
    assert trained.registered_version is not None

    with pytest.raises(PromotionRefusedError):
        promote(client, name, trained.registered_version, approved_by=" ")

    client.set_model_version_tag(name, trained.registered_version, "gates_passed", "false")
    try:
        with pytest.raises(PromotionRefusedError):
            promote(client, name, trained.registered_version, approved_by="jane")
    finally:
        client.set_model_version_tag(name, trained.registered_version, "gates_passed", "true")
