import asyncio
from pathlib import Path
from uuid import UUID

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine, inspect

from app import profile, storage
from app.main import app
from app.records import Analysis, Game, Move, Prediction


def fixture(index: int, errors: bool = True) -> Game:
    # Synthetic grades and clock readings test aggregation only.
    moves = []
    for i, uci in enumerate(
        ["g1f3", "g8f6", "b1c3", "b8c6", "f3g5", "f6g4", "g5f3", "g4f6"]
    ):
        moves.append(
            Move(
                color="b" if i % 2 else "w",
                piece="n",
                phase="opening",
                san="N" + uci[2:],
                uci=uci,
                remaining_ms=30000 if errors else None,
                analysis=Analysis(
                    grade="Mistake" if errors else "Good",
                    confidence="Moderate",
                    cp=90 if errors else 10,
                    change=-1,
                    alternative=None,
                    motifs=[],
                    reply_motifs=["Knight fork"],
                ),
            )
        )
    return Game(
        game_id=str(UUID(int=index)),
        player="w",
        mode="adaptive",
        result="1/2-1/2",
        reason="Draw",
        starting_fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
        imported=0,
        moves=moves,
        prior=1500,
        prediction=Prediction(
            rating=1600, confidence=0.3, model_version="test", radius=300
        ),
    )


def test_profile(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    engine = create_engine(f"sqlite:///{tmp_path}/test.sqlite3")
    monkeypatch.setattr(storage, "database", engine)
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))

    async def check() -> None:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://127.0.0.1"
        ) as client:
            assert (await client.get("/profile")).status_code == 503
            assert (
                await client.get("/profile", headers={"host": "external.example"})
            ).status_code == 403
            command.upgrade(config, "head")
            command.check(config)
            for index in range(6):
                data = fixture(index, index < 3).model_dump()
                for _ in range(2):
                    assert (
                        await client.post("/profile/games", json=data)
                    ).status_code == 204
                assert (
                    await client.post("/profile/games", json={**data, "prior": 1200})
                ).status_code == 409
                assert (
                    await client.post("/profile/games", json={**data, "imported": 9})
                ).status_code == 422
                assert (
                    await client.post("/profile/games", json={**data, "secret": 1})
                ).status_code == 422
                engine.dispose()
                summary = (await client.get("/profile")).json()
                if index == 1:
                    assert summary["piece"]["n"]["error_rate"] is None
                    assert not summary["recurring_tactics"] and not summary["progress"]
            assert summary["overall"]["moves"] == 24
            assert summary["phase"]["opening"]["error_rate"] == 0.5
            assert summary["piece"]["n"]["recurring"]
            assert summary["clock"]["pressure"]["errors"] == 12
            assert summary["recurring_tactics"] == {"Reply: Knight fork": 3}
            assert summary["progress"][1]["error_rate_reduction"] == 1
            assert len(summary["ratings"]) == 6
            download = await client.get("/profile/export")
            assert download.headers["cache-control"] == "no-store"
            export = download.json()
            assert export["profile"] == summary
            assert export["games"][-1]["game"] == data
            assert (await client.delete("/profile")).status_code == 204
            engine.dispose()
            assert not storage.history()
            assert (await client.get("/profile")).json()["ratings"] == []
            command.downgrade(config, "base")
            assert not inspect(engine).has_table("games")

    asyncio.run(check())


def test_exclusions_and_mates() -> None:
    games = [fixture(i, False) for i in range(3)]
    for game in games:
        game.imported = 2
        game.moves[2].analysis.confidence = "Low"
        game.moves[4].analysis.grade = "Forced"
        game.moves[6].phase = "endgame"
        game.moves[6].analysis.grade = "Missed mate"
    result = profile.build([("", g) for g in games])
    assert result["clock"] == {}
    assert result["phase"] == {
        "endgame": {
            "games": 3,
            "moves": 3,
            "errors": 3,
            "error_rate": None,
            "recurring": None,
        }
    }
    assert result["recurring_tactics"] == {}
