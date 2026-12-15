"""Cross-language contract tests (contracts/README.md, ADR-0012).

The same fixtures are validated by the TypeScript suite with Zod.
"""

import json
from pathlib import Path

import pytest

from lumen_ml.contracts import CONTRACTS_DIR, load_schema, validation_errors

FIXTURES = CONTRACTS_DIR / "fixtures"


def read_fixture(name: str) -> object:
    return json.loads(Path(FIXTURES / name).read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    "name",
    [
        "extraction-result",
        "policy-answer",
        "policy-answer-draft",
        "policy-findings",
        "risk-assessment",
        "recommendation",
        "rerank-result",
        "review-result",
    ],
)
def test_every_contract_has_a_generated_schema(name: str) -> None:
    schema = load_schema(name)

    assert schema["title"] == name


def test_risk_assessment_accepts_the_valid_fixture() -> None:
    assert validation_errors("risk-assessment", read_fixture("risk-assessment.valid.json")) == []


def test_risk_assessment_rejects_the_invalid_fixture() -> None:
    errors = validation_errors("risk-assessment", read_fixture("risk-assessment.invalid.json"))

    assert len(errors) >= 2
