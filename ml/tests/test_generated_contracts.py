"""Generated Pydantic models stay in sync with the Zod contracts (ADR-0012)."""

import subprocess
import sys


def test_contract_models_are_up_to_date() -> None:
    result = subprocess.run(
        [sys.executable, "-m", "lumen_ml.gen_contracts", "--check"],
        capture_output=True,
        text=True,
        check=False,
    )

    assert result.returncode == 0, result.stdout + result.stderr
