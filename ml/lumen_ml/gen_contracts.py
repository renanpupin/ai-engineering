"""Generates Pydantic models from the JSON Schema produced by the Zod contracts (ADR-0012).

uv run python -m lumen_ml.gen_contracts          # writes lumen_ml/contracts_models.py
uv run python -m lumen_ml.gen_contracts --check  # exits 1 when the file is out of date
"""

import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

from lumen_ml.contracts import SCHEMAS_DIR

TARGET = Path(__file__).with_name("contracts_models.py")
SCHEMAS = ("risk-assessment",)


def generate(output: Path) -> None:
    subprocess.run(
        [
            sys.executable,
            "-m",
            "datamodel_code_generator",
            "--input",
            str(SCHEMAS_DIR / f"{SCHEMAS[0]}.json"),
            "--input-file-type",
            "jsonschema",
            "--output-model-type",
            "pydantic_v2.BaseModel",
            "--class-name",
            "RiskAssessment",
            "--use-annotated",
            "--disable-timestamp",
            "--custom-file-header",
            '"""Generated from packages/contracts/schemas. Do not edit: '
            'run `uv run python -m lumen_ml.gen_contracts`."""',
            "--output",
            str(output),
        ],
        check=True,
        capture_output=True,
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if not args.check:
        generate(TARGET)
        print(f"Wrote {TARGET.name}")
        return
    with tempfile.TemporaryDirectory() as tmp:
        fresh = Path(tmp) / "contracts_models.py"
        generate(fresh)
        if fresh.read_text() != TARGET.read_text():
            raise SystemExit(f"{TARGET.name} is out of date: run python -m lumen_ml.gen_contracts")
    print(f"{TARGET.name} is up to date")


if __name__ == "__main__":
    main()
