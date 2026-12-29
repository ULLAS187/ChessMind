"""Numeric opening model. No training libraries or executable artifacts."""

import json
import math
from hashlib import sha256
from pathlib import Path
from time import perf_counter
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Rate = Annotated[float, Field(ge=0, le=1)]
MODEL = Path(__file__).with_name("opening.json")


class Contract(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", allow_inf_nan=False)


class Features(Contract):
    mean_loss: float = Field(ge=0, le=500)
    loss_sd: float = Field(ge=0, le=250)
    best_rate: Rate
    mistake_rate: Rate
    blunder_rate: Rate
    mean_choices: float = Field(ge=2, le=218)
    capture_rate: Rate
    check_rate: Rate
    development: int = Field(ge=0, le=8)
    castled: int = Field(ge=0, le=1)

    @model_validator(mode="after")
    def consistent(self) -> Features:
        if (
            self.blunder_rate > self.mistake_rate
            or self.best_rate + self.mistake_rate > 1
        ):
            raise ValueError("Inconsistent move rates")
        return self


class Opening(Contract):
    schema_version: Literal["opening-v1"]
    depth: Literal[5]
    features: Features


class Prediction(Contract):
    model_version: str = Field(pattern=r"^linear-v1-[0-9a-f]{12}$")
    rating: float = Field(ge=100, le=4000)
    radius: float = Field(gt=0, le=4000)
    confidence: Rate
    latency_ms: float = Field(ge=0)


def predict(opening: Opening, path: Path) -> Prediction:
    start = perf_counter()
    model = json.loads(path.read_bytes())
    version = model.pop("version")
    fingerprint = sha256(json.dumps(model, sort_keys=True).encode()).hexdigest()[:12]
    if (
        version != "linear-v1-" + fingerprint
        or version != "linear-v1-d8f20d616113"
        or model["schema"]["features"] != list(Features.model_fields)
        or model["depth"] != opening.depth
        or model["schema"]["version"] != opening.schema_version
    ):
        raise ValueError("Unsupported artifact")
    values = opening.features.model_dump().values()
    standardized = [
        (v - center) / scale
        for v, center, scale in zip(
            values, model["center"], model["scale"], strict=True
        )
    ]
    rating = model["intercept"] + math.fsum(
        z * w for z, w in zip(standardized, model["weights"], strict=True)
    )
    # Conservative influence score, distinct from interval coverage.
    confidence = max(0, 1 - model["radius"] / 500) * min(
        1, 3 / max(3, *map(abs, standardized))
    )
    return Prediction(
        model_version=version,
        rating=rating,
        radius=model["radius"],
        confidence=confidence,
        latency_ms=(perf_counter() - start) * 1000,
    )
