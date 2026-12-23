"""The `lumen-risk` MCP server (specs/contracts/mcp-tools.md, ADR-0008).

    uv run python -m lumen_ml.serving.mcp_risk                         # stdio
    uv run python -m lumen_ml.serving.mcp_risk --transport streamable-http

Tools are read-only. The model is loaded in-process from the registry alias; splitting the
MCP server and the model server into separate deployments is a Phase 8 scaling decision.
"""

import argparse
import os

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.types import ToolAnnotations

from lumen_ml.config import load_config
from lumen_ml.contracts_models import RiskAssessment, TopFactor
from lumen_ml.features import RAW_FEATURES, InvalidFeaturesError
from lumen_ml.serving.scorer import RiskScorer
from lumen_ml.train import DEFAULT_TRACKING_URI

FEATURES_DOC = ", ".join(RAW_FEATURES)
READ_ONLY = ToolAnnotations(read_only_hint=True, idempotent_hint=True, open_world_hint=False)


def build_server(scorer: RiskScorer) -> MCPServer:
    server = MCPServer(
        name="lumen-risk",
        version="1.0.0",
        instructions="Scores SMB loan applications with the approved risk model. Read-only.",
    )

    @server.tool(
        description=(
            "Score a loan application. Returns probability_of_default, risk_band (A-E, policy "
            f"5.1), model_version and top_factors. Required features (numbers): {FEATURES_DOC}. "
            "top_customer_share is a fraction between 0 and 1."
        ),
        annotations=READ_ONLY,
    )
    def score_application(features: dict[str, float]) -> RiskAssessment:
        try:
            return scorer.score(features)
        except InvalidFeaturesError as error:
            raise ToolError(f"validation_error: {error}") from error

    @server.tool(
        description=(
            "Explain a score: signed contribution of every model feature to the probability of "
            "default, largest effect first. model_version must match the score being explained."
        ),
        annotations=READ_ONLY,
    )
    def explain_score(features: dict[str, float], model_version: str) -> list[TopFactor]:
        if model_version != scorer.model_version:
            raise ToolError(
                f"not_found: model {model_version} is not loaded (serving {scorer.model_version})"
            )
        try:
            return scorer.attributions(features)
        except InvalidFeaturesError as error:
            raise ToolError(f"validation_error: {error}") from error

    return server


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--transport", choices=["stdio", "streamable-http"], default="stdio")
    args = parser.parse_args()
    scorer = RiskScorer.from_registry(
        os.environ.get("MLFLOW_TRACKING_URI", DEFAULT_TRACKING_URI),
        load_config().registered_model_name,
        os.environ.get("LUMEN_RISK_MODEL_ALIAS", "production"),
    )
    build_server(scorer).run(transport=args.transport)


if __name__ == "__main__":
    main()
