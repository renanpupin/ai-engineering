"""Access to the shared contracts.

The Zod schemas in ``packages/contracts`` are the source of truth. Their generated JSON Schema
files are committed and read here, so both languages validate against the same definition
(ADR-0012).
"""

import json
from pathlib import Path
from typing import Any, cast

from jsonschema import Draft202012Validator

CONTRACTS_DIR = Path(__file__).resolve().parents[2] / "packages" / "contracts"
SCHEMAS_DIR = CONTRACTS_DIR / "schemas"


def load_schema(name: str) -> dict[str, Any]:
    """Load a generated JSON Schema by contract name, e.g. ``"risk-assessment"``."""
    with (SCHEMAS_DIR / f"{name}.json").open(encoding="utf-8") as f:
        return cast(dict[str, Any], json.load(f))


def validation_errors(name: str, instance: object) -> list[str]:
    """Return human-readable validation errors; an empty list means the instance is valid."""
    validator = Draft202012Validator(load_schema(name))
    return [error.message for error in validator.iter_errors(instance)]
