"""Model server (HTTP) and the lumen-risk MCP server (contracts/mcp-tools.md)."""

import asyncio
import json
from typing import Any

import pytest
from fastapi.testclient import TestClient
from mcp.server.mcpserver.exceptions import ToolError

from lumen_ml.serving.mcp_risk import build_server
from lumen_ml.serving.model_server import create_app
from lumen_ml.serving.scorer import RiskScorer


def test_model_server_scores_and_explains(
    scorer: RiskScorer, application: dict[str, float]
) -> None:
    client = TestClient(create_app(scorer))

    assert client.get("/health").json() == {"status": "ok", "model_version": scorer.model_version}
    score = client.post("/v1/score", json={"features": application})
    assert score.status_code == 200
    assert score.json()["risk_band"] in {"A", "B", "C", "D", "E"}
    explain = client.post("/v1/explain", json={"features": application})
    assert len(explain.json()) == 7


def test_model_server_rejects_invalid_features(scorer: RiskScorer) -> None:
    response = TestClient(create_app(scorer)).post("/v1/score", json={"features": {"cash": 1.0}})

    assert response.status_code == 422
    assert "annual_revenue: missing" in response.json()["detail"]


def _call(server: Any, name: str, arguments: dict[str, Any]) -> Any:
    return asyncio.run(server.call_tool(name, arguments))


def test_mcp_server_exposes_read_only_tools(scorer: RiskScorer) -> None:
    tools = asyncio.run(build_server(scorer).list_tools())

    assert {t.name for t in tools} == {"score_application", "explain_score"}
    assert all(t.annotations and t.annotations.read_only_hint for t in tools)


def test_mcp_score_application_returns_a_risk_assessment(
    scorer: RiskScorer, application: dict[str, float]
) -> None:
    result = _call(build_server(scorer), "score_application", {"features": application})

    assert not result.is_error
    payload = json.loads(result.content[0].text)
    assert payload["model_version"] == scorer.model_version


def test_mcp_tools_raise_typed_errors(scorer: RiskScorer, application: dict[str, float]) -> None:
    server = build_server(scorer)

    with pytest.raises(ToolError, match="validation_error"):
        _call(server, "score_application", {"features": {"cash": 1.0}})
    with pytest.raises(ToolError, match="not_found"):
        _call(server, "explain_score", {"features": application, "model_version": "lumen-risk@999"})
