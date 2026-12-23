"""Promotes a registered model version to production (human-approved step, ADR-0015).

    uv run python -m lumen_ml.promote --version 3 --approved-by "jane.doe"

Only versions tagged `gates_passed=true` by the training pipeline can be promoted.
"""

import argparse

from mlflow import MlflowClient

from lumen_ml.config import load_config
from lumen_ml.train import DEFAULT_TRACKING_URI


class PromotionRefusedError(RuntimeError):
    pass


def promote(client: MlflowClient, name: str, version: str, approved_by: str) -> None:
    model_version = client.get_model_version(name, version)
    if model_version.tags.get("gates_passed") != "true":
        raise PromotionRefusedError(f"{name} v{version} did not pass the promotion gates.")
    if not approved_by.strip():
        raise PromotionRefusedError("Promotion requires the approver's identity.")
    client.set_model_version_tag(name, version, "approved_by", approved_by)
    client.set_registered_model_alias(name, "production", version)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", required=True)
    parser.add_argument("--approved-by", required=True)
    parser.add_argument("--tracking-uri", default=DEFAULT_TRACKING_URI)
    args = parser.parse_args()

    name = load_config().registered_model_name
    promote(MlflowClient(tracking_uri=args.tracking_uri), name, args.version, args.approved_by)
    print(f"{name} v{args.version} is now in production (approved by {args.approved_by}).")


if __name__ == "__main__":
    main()
