import asyncio
import json
from typing import Literal

import httpx
import pytest

from app import main
from app.coaching import Coach, Facts
from app.providers import Gemini, Ollama, configured

facts = Facts(
    level="beginner",
    grade="Blunder",
    played="g2g4",
    alternative="e2e4",
    reply="d8h4",
    played_motifs=[],
    alternative_motifs=[],
    reply_motifs=["Checkmate"],
    loss=None,
    mate_against=True,
    low_confidence=False,
)
answer = {
    "played": "g2g4",
    "alternative": "e2e4",
    "reply": "d8h4",
    "style": "guided",
    "tip": "safety",
}


class Fake:
    name: Literal["gemini"] = "gemini"

    def __init__(self, text: str = json.dumps(answer)) -> None:
        self.calls = 0
        self.text = text

    async def generate(self, data: Facts) -> str:
        self.calls += 1
        await asyncio.sleep(0)
        return self.text


@pytest.mark.parametrize(
    "invalid",
    [
        {"played": "a1a1"},
        {"alternative": "d2d4"},
        {"alternative": "d8h4", "reply": "e2e4"},
        {"reply": None},
        {"tip": "Play Qh5 and win a queen"},
        {"claim": "Fork"},
        {"style": "attack"},
    ],
)
def test_reject_hallucination(invalid: dict[str, object]) -> None:
    provider = Fake(json.dumps({**answer, **invalid}))
    coach = Coach(provider)
    for _ in range(2):
        result = asyncio.run(coach.explain(facts))
        assert (
            result.source == "local"
            and result.reply == "d8h4"
            and result.alternative == "e2e4"
        )
    assert provider.calls == 2


def test_cache_and_budget(monkeypatch: pytest.MonkeyPatch) -> None:
    clock = [0.0]
    monkeypatch.setattr(
        "app.coaching.time", type("Clock", (), {"monotonic": lambda: clock[0]})
    )
    provider = Fake()
    coach = Coach(provider)
    for _ in range(2):
        assert asyncio.run(coach.explain(facts)).style == "guided"
    assert provider.calls == 1
    for loss in range(19):
        assert (
            asyncio.run(coach.explain(facts.model_copy(update={"loss": loss}))).source
            == "gemini"
        )
    assert (
        asyncio.run(
            coach.explain(facts.model_copy(update={"level": "intermediate"}))
        ).source
        == "local"
    )
    assert provider.calls == 20
    clock[0] = 601
    assert asyncio.run(coach.explain(facts)).source == "gemini"
    assert provider.calls == 21


def test_timeout_and_bad_json() -> None:
    for coach in (Coach(Fake(), timeout=0), Coach(Fake("malformed")), Coach(None)):
        assert asyncio.run(coach.explain(facts)).source == "local"
        assert coach.active == 0


def test_contract(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(main, "coach", Coach(None))

    async def run() -> None:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=main.app), base_url="http://test"
        ) as client:
            body = facts.model_dump()
            response = await client.post("/coaching", json=body)
            assert response.status_code == 200 and response.json()["source"] == "local"
            for extra in (
                {"pgn": "secret"},
                {"played": "Qh4"},
                {"alternative": "g2g4"},
                {"reply": None},
                {"grade": "Best"},
            ):
                assert (
                    await client.post("/coaching", json={**body, **extra})
                ).status_code == 422

    asyncio.run(run())


@pytest.mark.parametrize("cloud", [True, False])
def test_provider_contract(monkeypatch: pytest.MonkeyPatch, cloud: bool) -> None:
    monkeypatch.setenv("CHESSMIND_COACH", "gemini" if cloud else "ollama")
    monkeypatch.setenv("CHESSMIND_COACH_MODEL", "test")
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    if cloud:
        assert configured() is None
    monkeypatch.setenv("GEMINI_API_KEY", "secret")
    provider = configured()
    assert isinstance(provider, Gemini if cloud else Ollama)

    async def send(
        self: httpx.AsyncClient, request: httpx.Request, **kwargs: object
    ) -> httpx.Response:
        body = json.loads(request.content)
        assert b"secret" not in request.content and "secret" not in str(request.url)
        assert b"Checkmate" in request.content
        if cloud:
            assert request.headers["x-goog-api-key"] == "secret"
            assert request.url.host == "generativelanguage.googleapis.com"
            assert body["generationConfig"]["responseJsonSchema"]["properties"][
                "played"
            ]
            return httpx.Response(
                200,
                request=request,
                json={
                    "candidates": [
                        {
                            "finishReason": "STOP",
                            "content": {"parts": [{"text": json.dumps(answer)}]},
                        }
                    ]
                },
            )
        assert (
            request.url.host == "127.0.0.1" and "x-goog-api-key" not in request.headers
        )
        assert not body["stream"] and body["format"]["properties"]["reply"]
        return httpx.Response(
            200,
            request=request,
            json={"message": {"content": json.dumps(answer)}, "done": True},
        )

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    assert asyncio.run(Coach(provider).explain(facts)).style == "guided"


def test_concurrent_limit() -> None:
    async def run() -> None:
        provider = Fake()
        coach = Coach(provider)
        results = await asyncio.gather(*(coach.explain(facts) for _ in range(3)))
        assert [r.source for r in results] == ["gemini", "gemini", "local"]
        assert provider.calls == 2
        assert coach.active == 0

    asyncio.run(run())
