"""Numerical fixtures for split invariants and artifact math only."""

import json
from copy import deepcopy
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from research.data import partition
from research.features import FEATURES, SCHEMA
from research.training import experiment, metrics, radius, train, validate


@pytest.fixture
def matrix() -> dict[str, Any]:
    n = 100
    return {
        "schema": deepcopy(SCHEMA),
        "metadata": {"selected": n, "depth": 5},
        "rows": [
            {
                "players": [str(2 * i), str(2 * i + 1)],
                "prefix": str(i),
                "rating": 1200 + i % 17 * 40,
                "split": partition(i, n),
                "x": [float((i * (j + 1)) % 11) for j in range(len(FEATURES))],
            }
            for i in range(n)
        ],
    }


@pytest.mark.parametrize(
    "field", ["players", "prefix", "split", "schema", "x", "rating"]
)
def test_reject_malformed_or_overlapping(matrix: dict[str, Any], field: str) -> None:
    last = matrix["rows"][-1]
    if field == "schema":
        matrix["schema"]["features"].reverse()
    elif field == "x":
        last["x"][0] = float("nan")
    elif field == "rating":
        last["rating"] = 0
    else:
        last[field] = matrix["rows"][0][field]
    with pytest.raises(ValueError):
        validate(matrix)


def test_no_test_leakage(matrix: dict[str, Any]) -> None:
    model, report = experiment(matrix)
    for r in matrix["rows"]:
        if r["split"] == "test":
            r["rating"] = 3000
            r["x"][0] = 400
    second, other = experiment(matrix)
    assert model == second
    assert report["validation"] == other["validation"]
    assert report["train_medians"] == other["train_medians"]
    assert report["test"] != other["test"]


def test_interval_and_band_boundaries() -> None:
    assert radius(np.arange(10, dtype=float), 0.9) == 9
    with pytest.raises(ValueError):
        radius(np.array([1.0]), 0.9)
    values = metrics(
        np.array([1399.0, 1400.0, 1800.0]), np.array([1400.0, 1400.0, 1799.0])
    )
    assert values["mae"] == pytest.approx(2 / 3)
    assert values["rmse"] == pytest.approx((2 / 3) ** 0.5)
    assert values["band_accuracy"] == pytest.approx(1 / 3)


def test_saved_model_reproduces_test_error(
    matrix: dict[str, Any], tmp_path: Path
) -> None:
    dataset = tmp_path / "data.json"
    dataset.write_text(json.dumps(matrix))
    train(dataset, tmp_path / "run")
    model = json.loads((tmp_path / "run/model.json").read_text())
    report = json.loads((tmp_path / "run/report.json").read_text())
    assert model["version"] == report["version"]
    x, y = validate(matrix)["test"]
    pred = ((x - model["center"]) / model["scale"]) @ model["weights"] + model[
        "intercept"
    ]
    assert np.mean(abs(y - pred)) == pytest.approx(report["test"][model["kind"]]["mae"])
    with pytest.raises(FileExistsError):
        train(dataset, tmp_path / "run")


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("players", ["u", "v", "u"]),
        ("players", "ab"),
        ("prefix", None),
        ("rating", 1300.5),
        ("depth", 0),
        ("x", ["1"] * 10),
    ],
)
def test_reject_invalid_types(
    matrix: dict[str, Any], field: str, value: object
) -> None:
    target = matrix["metadata"] if field == "depth" else matrix["rows"][0]
    target[field] = value
    with pytest.raises(ValueError):
        validate(matrix)
