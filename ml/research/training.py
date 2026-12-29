"""Train-only preprocessing, validation selection, calibration and frozen test."""

import json
import math
from hashlib import sha256
from pathlib import Path
from typing import Any

import numpy as np
import sklearn
from numpy.typing import NDArray
from sklearn.linear_model import HuberRegressor, Ridge
from sklearn.preprocessing import StandardScaler

from .data import PARTITIONS, partition
from .features import FEATURES, SCHEMA

Vector = NDArray[np.float64]
BANDS = (1400, 1800)
LOSS_BINS = (25, 75)
COVERAGE = 0.9
MIN_ROWS = 100


def validate(data: dict[str, Any]) -> dict[str, tuple[Vector, Vector]]:
    if (
        not isinstance(data, dict)
        or not isinstance(data.get("metadata"), dict)
        or not isinstance(data.get("rows"), list)
    ):
        raise TypeError("Invalid dataset structure")
    depth = data["metadata"].get("depth")
    if type(depth) is not int or not 1 <= depth <= 20:
        raise ValueError("Invalid engine depth")
    rows = data["rows"]
    if data["schema"] != SCHEMA or data["metadata"]["selected"] != len(rows):
        raise ValueError("Dataset schema or row count mismatch")
    if len(rows) < MIN_ROWS:
        raise ValueError(
            f"Need at least {MIN_ROWS} independent games. Increase scan and limit."
        )
    people: set[str] = set()
    prefixes: set[str] = set()
    for i, row in enumerate(rows):
        if not isinstance(row, dict):
            raise TypeError("Invalid dataset row")
        players = row.get("players")
        prefix = row.get("prefix")
        if (
            not isinstance(players, list)
            or len(players) != 2
            or not all(isinstance(p, str) and p.strip() for p in players)
            or not isinstance(prefix, str)
            or not prefix.strip()
        ):
            raise ValueError("Invalid player or prefix identifier")
        values = row.get("x")
        if (
            not isinstance(values, list)
            or len(values) != len(FEATURES)
            or not all(type(v) in (int, float) for v in values)
        ):
            raise ValueError("Invalid feature vector")
        rating = row.get("rating")
        if type(rating) is not int or not 100 <= rating <= 4000:
            raise ValueError("Invalid rating")
        pair = set(players)
        if len(pair) != 2 or people & pair or prefix in prefixes:
            raise ValueError("Repeated player or prefix")
        people.update(pair)
        prefixes.add(prefix)
        if row["split"] != partition(i, len(rows)):
            raise ValueError("Unexpected split")
    x = np.asarray([r["x"] for r in rows], dtype=float)
    y = np.asarray([r["rating"] for r in rows], dtype=float)
    if not np.isfinite(x).all():
        raise ValueError("Expected finite feature matrix")
    splits = np.array([r["split"] for r in rows])
    return {k: (x[splits == k], y[splits == k]) for k in PARTITIONS}


def errors(y: Vector, pred: Vector) -> dict[str, float | int]:
    diff = y - pred
    return {
        "n": len(y),
        "mae": float(np.mean(abs(diff))),
        "rmse": float(np.sqrt(np.mean(diff**2))),
    }


def metrics(y: Vector, pred: Vector) -> dict[str, object]:
    bands = np.digitize(y, BANDS)
    return {
        **errors(y, pred),
        "band_accuracy": float(np.mean(bands == np.digitize(pred, BANDS))),
        "by_band": [
            errors(y[bands == i], pred[bands == i]) if np.any(bands == i) else {"n": 0}
            for i in range(len(BANDS) + 1)
        ],
    }


def radius(residuals: Vector, coverage: float) -> float:
    rank = math.ceil((len(residuals) + 1) * coverage)
    if not 1 <= rank <= len(residuals):
        raise ValueError("Calibration set too small for requested coverage")
    return float(np.sort(abs(residuals))[rank - 1])


def experiment(data: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    splits = validate(data)
    x, y = splits["train"]
    vx, vy = splits["validation"]
    scaler = StandardScaler().fit(x)
    z = scaler.transform(x)
    candidates = {
        "ridge": Ridge(alpha=10.0, solver="svd"),
        "huber": HuberRegressor(epsilon=1.35, max_iter=1000),
    }
    scores = {}
    for name, reg in candidates.items():
        reg.fit(z, y)
        scores[name] = errors(vy, reg.predict(scaler.transform(vx)))
    winner = min(scores, key=lambda name: scores[name]["mae"])
    reg = candidates[winner]
    cx, cy = splits["calibration"]
    width = radius(cy - reg.predict(scaler.transform(cx)), COVERAGE)

    # Loss-only lookup uses the same thresholds as the browser move grades.
    groups = np.digitize(x[:, 0], LOSS_BINS, right=True)
    lookup = np.array(
        [
            np.median(y[groups == i]) if np.any(groups == i) else np.median(y)
            for i in range(len(LOSS_BINS) + 1)
        ]
    )
    tx, ty = splits["test"]
    predictions = {
        "mean": np.full_like(ty, y.mean()),
        "median": np.full_like(ty, np.median(y)),
        "loss_heuristic": lookup[np.digitize(tx[:, 0], LOSS_BINS, right=True)],
        **{
            name: model.predict(scaler.transform(tx))
            for name, model in candidates.items()
        },
    }
    model = {
        "kind": winner,
        "schema": data["schema"],
        "depth": data["metadata"]["depth"],
        "center": scaler.mean_.tolist(),
        "scale": scaler.scale_.tolist(),
        "weights": reg.coef_.tolist(),
        "intercept": float(reg.intercept_),
        "coverage": COVERAGE,
        "radius": width,
    }
    report = {
        "target": "PGN pre-game rating",
        "split_counts": {s: len(v[1]) for s, v in splits.items()},
        "parameters": {name: model.get_params() for name, model in candidates.items()},
        "validation": scores,
        "selected": winner,
        "bands": BANDS,
        "loss_bins": LOSS_BINS,
        "train_medians": lookup.tolist(),
        "test": {name: metrics(ty, p) for name, p in predictions.items()},
        "interval": {
            "nominal": COVERAGE,
            "radius": width,
            "observed": float(np.mean(abs(ty - predictions[winner]) <= width)),
        },
    }
    return model, report


def train(dataset: Path, output: Path) -> dict[str, object]:
    raw = dataset.read_bytes()
    data = json.loads(raw)
    model, report = experiment(data)
    version = (
        "linear-v1-"
        + sha256(json.dumps(model, sort_keys=True).encode()).hexdigest()[:12]
    )
    report.update(
        version=version,
        dataset_sha256=sha256(raw).hexdigest(),
        metadata=data["metadata"],
        numpy=np.__version__,
        sklearn=sklearn.__version__,
        lock_sha256=sha256(
            (Path(__file__).resolve().parents[1] / "uv.lock").read_bytes()
        ).hexdigest(),
    )
    model.update(version=version)
    output.mkdir(parents=True, exist_ok=False)
    for name, artifact in (("model", model), ("report", report)):
        (output / f"{name}.json").write_text(
            json.dumps(artifact, indent=2, allow_nan=False) + "\n"
        )
    return report
