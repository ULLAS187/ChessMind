"""Exercise the published JSON examples against a disposable local API."""

import asyncio
import json
import re
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient
from sqlalchemy import create_engine

from app import main, storage
from app.coaching import Coach


def test_api_guide(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    root = Path(__file__).resolve().parents[3]
    guide = (root / "docs/api/overview.md").read_text(encoding="utf-8")

    def example(section: str) -> dict[str, object]:
        parts = re.split(r"^#{2,3} (.+)$", guide, flags=re.MULTILINE)
        text = parts[parts.index(section) + 1]
        block = re.search(r"```json\n(.*?)\n```", text, re.DOTALL)
        assert block
        data: dict[str, object] = json.loads(block[1])
        return data

    monkeypatch.setattr(main, "coach", Coach(None))
    db = create_engine(f"sqlite:///{tmp_path}/guide.sqlite3")
    monkeypatch.setattr(storage, "database", db)
    command.upgrade(Config(str(root / "apps/api/alembic.ini")), "head")

    async def check() -> None:
        async with AsyncClient(
            transport=ASGITransport(app=main.app), base_url="http://127.0.0.1"
        ) as client:
            assert (await client.get("/health")).json() == example("GET /health")
            prediction = await client.post(
                "/inference", json=example("POST /inference")
            )
            assert prediction.status_code == 200
            assert round(prediction.json()["rating"]) == 1612
            plan = await client.post("/coaching", json=example("POST /coaching"))
            assert plan.json() == example("Local response")
            game = example("Save example")
            assert (await client.post("/profile/games", json=game)).status_code == 204
            assert (await client.get("/profile")).json() == example("Summary example")
            export = (await client.get("/profile/export")).json()
            assert export["games"][0]["game"]["game_id"] == game["game_id"]
            assert (await client.delete("/profile")).status_code == 204

    asyncio.run(check())
    db.dispose()
