"""Constrain coaching to references from the caller's verified move report."""

import asyncio
import time
from collections import OrderedDict, deque
from typing import Annotated, Literal, Protocol, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

Move = Annotated[str, Field(pattern=r"^[a-h][1-8][a-h][1-8][qrbn]?$")]
Motif = Literal[
    "Check", "Double check", "Checkmate", "Knight fork", "En passant", "Promotion"
]
Source = Literal["gemini", "ollama", "local"]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Facts(Contract):
    level: Literal["beginner", "intermediate"]
    grade: Literal[
        "Forced",
        "Best",
        "Good",
        "Winning",
        "Inaccuracy",
        "Mistake",
        "Blunder",
        "Missed mate",
        "Facing mate",
        "Escaped mate",
    ]
    played: Move
    alternative: Move | None
    reply: Move | None
    played_motifs: list[Motif] = Field(max_length=6)
    alternative_motifs: list[Motif] = Field(max_length=6)
    reply_motifs: list[Motif] = Field(max_length=6)
    loss: int | None = Field(ge=0)
    mate_against: bool
    low_confidence: bool

    @model_validator(mode="after")
    def consistent(self) -> Self:
        if self.alternative and (
            self.alternative == self.played or self.grade in ("Best", "Forced")
        ):
            raise ValueError("Invalid alternative")
        if (self.alternative_motifs and not self.alternative) or (
            self.reply_motifs and not self.reply
        ):
            raise ValueError("Missing move")
        return self


class Plan(Contract):
    played: Move
    alternative: Move | None
    reply: Move | None
    style: Literal["guided", "direct"]
    tip: Literal["safety", "candidates", "forcing", "replay"]


class Feedback(Plan):
    source: Source


class Provider(Protocol):
    @property
    def name(self) -> Source: ...
    async def generate(self, facts: Facts) -> str: ...


def fallback(facts: Facts) -> Feedback:
    return Feedback(
        source="local",
        style="direct",
        played=facts.played,
        alternative=facts.alternative,
        reply=facts.reply,
        tip="safety"
        if facts.mate_against
        else "forcing"
        if facts.reply_motifs or facts.alternative_motifs
        else "candidates"
        if facts.alternative
        else "replay",
    )


class Coach:
    """One process-wide budget. Cache validated successes only."""

    def __init__(self, provider: Provider | None, timeout: float = 4.0) -> None:
        self.provider = provider
        self.timeout = timeout
        self.cache: OrderedDict[str, tuple[float, Feedback]] = OrderedDict()
        self.calls: deque[float] = deque()
        self.active = 0

    async def explain(self, facts: Facts) -> Feedback:
        default = fallback(facts)
        if not self.provider:
            return default
        key = facts.model_dump_json()
        now = time.monotonic()
        cached = self.cache.get(key)
        if cached and now < cached[0]:
            self.cache.move_to_end(key)
            return cached[1]
        while self.calls and now - self.calls[0] >= 60:
            self.calls.popleft()
        if len(self.calls) >= 20 or self.active >= 2:
            return default
        self.calls.append(now)
        self.active += 1
        try:
            async with asyncio.timeout(self.timeout):
                plan = Plan.model_validate_json(await self.provider.generate(facts))
            if (plan.played, plan.alternative, plan.reply) != (
                facts.played,
                facts.alternative,
                facts.reply,
            ):
                return default
            feedback = Feedback(source=self.provider.name, **plan.model_dump())
            self.cache[key] = (now + 600, feedback)
            if len(self.cache) > 128:
                self.cache.popitem(last=False)
            return feedback
        except Exception:  # noqa: BLE001 - isolate failures across provider implementations
            # Provider failures must not expose credentials or interrupt play.
            return default
        finally:
            self.active -= 1
