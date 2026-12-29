from fastapi import APIRouter, Depends, HTTPException, Request, Response

from . import profile, storage
from .records import Game


def local_only(request: Request, response: Response) -> None:
    if request.url.hostname not in {"127.0.0.1", "localhost", "::1"}:
        raise HTTPException(403, "Local profile only")
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(prefix="/profile", dependencies=[Depends(local_only)])


@router.post("/games", status_code=204)
def save(game: Game) -> Response:
    if not storage.save(game):
        raise HTTPException(409, "Game already saved with different data")
    return Response(status_code=204)


@router.get("")
def summary() -> dict[str, object]:
    return profile.build(storage.history())


@router.get("/export")
def export() -> dict[str, object]:
    history = storage.history()
    return {
        "version": 1,
        "profile": profile.build(history),
        "games": [{"saved_at": stamp, "game": game} for stamp, game in history],
    }


@router.delete("")
def delete() -> Response:
    storage.clear()
    return Response(status_code=204)
