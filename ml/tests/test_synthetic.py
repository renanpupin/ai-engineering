"""The synthetic dataset is reproducible and keeps the sensitive attribute out of features."""

from lumen_ml.features import MODEL_FEATURES, RAW_FEATURES
from lumen_ml.synthetic import dataset_hash, generate


def test_same_seed_gives_the_same_data() -> None:
    assert dataset_hash(generate(500, seed=7)) == dataset_hash(generate(500, seed=7))
    assert dataset_hash(generate(500, seed=7)) != dataset_hash(generate(500, seed=8))


def test_has_a_realistic_default_rate_and_both_groups() -> None:
    data = generate(5000, seed=1)

    assert 0.05 < data["default"].mean() < 0.25
    assert set(data["owner_group"]) == {"A", "B"}


def test_the_sensitive_attribute_is_never_a_feature() -> None:
    assert "owner_group" not in RAW_FEATURES
    assert "owner_group" not in MODEL_FEATURES
