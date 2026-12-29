import asyncio
import json
from pathlib import Path

import pytest
from httpx import ASGITransport, AsyncClient, Response

from app import inference
from app.main import app

FEATURES = {
    "mean_loss": 30,
    "loss_sd": 40,
    "best_rate": 0.3,
    "mistake_rate": 0.2,
    "blunder_rate": 0,
    "mean_choices": 30,
    "capture_rate": 0.1,
    "check_rate": 0,
    "development": 3,
    "castled": 1,
}
BODY = {"schema_version": "opening-v1", "depth": 5, "features": FEATURES}


def post(data: object) -> Response:
    async def run() -> Response:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.post("/inference", json=data)

    return asyncio.run(run())


def test_reference_prediction() -> None:
    result = post(BODY)
    assert result.status_code == 200
    prediction = inference.Prediction.model_validate(result.json())
    assert prediction.rating == pytest.approx(1576.21811028)
    assert prediction.model_version == "linear-v1-d8f20d616113"
    assert 0 < prediction.confidence < 0.3
    assert prediction.latency_ms >= 0
    unusual = post({**BODY, "features": {**FEATURES, "mean_choices": 150}})
    assert unusual.json()["confidence"] < prediction.confidence


@pytest.mark.parametrize(
    "changes",
    [
        {"depth": 12},
        {"schema_version": "unknown"},
        {"rating": 1700},
        {"features": {}},
        {"features": {**FEATURES, "castled": True}},
        {"features": {**FEATURES, "best_rate": 1.5}},
        {"features": {**FEATURES, "blunder_rate": 0.6}},
        {"features": {**FEATURES, "loss_sd": "40"}},
    ],
)
def test_reject_invalid(changes: dict[str, object]) -> None:
    assert post({**BODY, **changes}).status_code == 422


def test_missing_or_corrupt_model(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = json.loads(inference.MODEL.read_bytes())
    path = tmp_path / "model.json"
    monkeypatch.setattr(inference, "MODEL", path)
    assert post(BODY).status_code == 503
    model["weights"][0] = 42
    path.write_text(json.dumps(model))
    assert post(BODY).status_code == 503


def test_overflow_does_not_break_validation_response() -> None:
    async def run() -> Response:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            return await client.post(
                "/inference",
                content=json.dumps(BODY).replace(
                    '"mean_loss": 30', '"mean_loss": 1e999'
                ),
                headers={"Content-Type": "application/json"},
            )

    assert asyncio.run(run()).status_code == 422
