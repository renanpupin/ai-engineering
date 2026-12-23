"""HTTP model server for the risk model (docs/architecture/02-containers.md).

    uv run uvicorn lumen_ml.serving.model_server:create_app_from_env --factory --port 8010

Environment: MLFLOW_TRACKING_URI, LUMEN_RISK_MODEL_ALIAS (default "production").
"""

import os
from typing import Annotated

from fastapi import Body, FastAPI, HTTPException

from lumen_ml.config import load_config
from lumen_ml.contracts_models import RiskAssessment, TopFactor
from lumen_ml.features import InvalidFeaturesError
from lumen_ml.serving.scorer import RiskScorer
from lumen_ml.train import DEFAULT_TRACKING_URI

Features = Annotated[dict[str, float], Body(embed=True)]


def create_app(scorer: RiskScorer) -> FastAPI:
    app = FastAPI(title="lumen-risk model server", version="1.0.0")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "model_version": scorer.model_version}

    @app.post("/v1/score")
    def score(features: Features) -> RiskAssessment:
        try:
            return scorer.score(features)
        except InvalidFeaturesError as error:
            raise HTTPException(status_code=422, detail=error.errors) from error

    @app.post("/v1/explain")
    def explain(features: Features) -> list[TopFactor]:
        try:
            return scorer.attributions(features)
        except InvalidFeaturesError as error:
            raise HTTPException(status_code=422, detail=error.errors) from error

    return app


def create_app_from_env() -> FastAPI:
    scorer = RiskScorer.from_registry(
        os.environ.get("MLFLOW_TRACKING_URI", DEFAULT_TRACKING_URI),
        load_config().registered_model_name,
        os.environ.get("LUMEN_RISK_MODEL_ALIAS", "production"),
    )
    return create_app(scorer)
