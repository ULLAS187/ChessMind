import os
from datetime import UTC, datetime
from pathlib import Path

from sqlalchemy import (
    JSON,
    URL,
    Column,
    Integer,
    MetaData,
    String,
    Table,
    create_engine,
    select,
)
from sqlalchemy.exc import IntegrityError

from .records import Game

path = Path(
    os.getenv("CHESSMIND_DB", Path(__file__).resolve().parents[1] / "chessmind.sqlite3")
)
database = create_engine(URL.create("sqlite", database=str(path)))
games = Table(
    "games",
    MetaData(),
    Column("sequence", Integer, primary_key=True),
    Column("game_id", String(36), nullable=False, unique=True),
    Column("saved_at", String(40), nullable=False),
    Column("snapshot", JSON, nullable=False),
)


def save(game: Game) -> bool:
    snapshot = game.model_dump(mode="json")
    try:
        with database.begin() as db:
            db.execute(
                games.insert().values(
                    game_id=game.game_id,
                    saved_at=datetime.now(UTC).isoformat(),
                    snapshot=snapshot,
                )
            )
        return True
    except IntegrityError:
        with database.connect() as db:
            return bool(
                db.scalar(
                    select(games.c.snapshot).where(games.c.game_id == game.game_id)
                )
                == snapshot
            )


def history() -> list[tuple[str, Game]]:
    with database.connect() as db:
        return [
            (stamp, Game.model_validate(data))
            for stamp, data in db.execute(
                select(games.c.saved_at, games.c.snapshot).order_by(games.c.sequence)
            )
        ]


def clear() -> None:
    with database.begin() as db:
        db.execute(games.delete())
