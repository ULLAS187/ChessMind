from collections import defaultdict
from dataclasses import dataclass, field

from .records import Game

MIN_GAMES = 3
MIN_MOVES = 12
PRESSURE_MS = 30000
ERRORS = {"Mistake", "Blunder", "Missed mate"}


@dataclass
class Sample:
    games: set[str] = field(default_factory=set)
    error_games: set[str] = field(default_factory=set)
    moves: int = 0
    errors: int = 0

    def add(self, game_id: str, error: bool) -> None:
        self.games.add(game_id)
        self.moves += 1
        if error:
            self.errors += 1
            self.error_games.add(game_id)

    def rate(self) -> float | None:
        if len(self.games) < MIN_GAMES or self.moves < MIN_MOVES:
            return None
        return self.errors / self.moves

    def summary(self) -> dict[str, object]:
        return {
            "games": len(self.games),
            "moves": self.moves,
            "errors": self.errors,
            "error_rate": self.rate(),
            "recurring": None
            if self.rate() is None
            else len(self.error_games) >= MIN_GAMES,
        }


def build(history: list[tuple[str, Game]]) -> dict[str, object]:
    groups: dict[str, dict[str, Sample]] = {
        key: defaultdict(Sample) for key in ("phase", "piece", "clock")
    }
    tactics: dict[str, set[str]] = defaultdict(set)
    ratings = []
    progress = []
    overall = Sample()
    window = Sample()
    previous = None
    for stamp, game in history:
        if game.prior is not None or game.prediction:
            ratings.append(
                {
                    "saved_at": stamp,
                    "game_id": game.game_id,
                    "prior": game.prior,
                    "prediction": game.prediction,
                }
            )
        for move in game.moves[game.imported :]:
            report = move.analysis
            if (
                move.color != game.player
                or report.confidence == "Low"
                or report.grade in {"Forced", "Facing mate"}
            ):
                continue
            error = report.grade in ERRORS
            groups["phase"][move.phase].add(game.game_id, error)
            groups["piece"][move.piece].add(game.game_id, error)
            if move.remaining_ms is not None:
                clock = "pressure" if move.remaining_ms <= PRESSURE_MS else "regular"
                groups["clock"][clock].add(game.game_id, error)
            overall.add(game.game_id, error)
            window.add(game.game_id, error)
            if report.grade == "Missed mate":
                tactics["Missed mate"].add(game.game_id)
            if error:
                for motif in report.reply_motifs:
                    tactics["Reply: " + motif].add(game.game_id)
        rate = window.rate()
        if rate is not None:
            progress.append(
                dict(
                    through=stamp,
                    **window.summary(),
                    error_rate_reduction=None if previous is None else previous - rate,
                )
            )
            previous = rate
            window = Sample()
    return dict(
        saved_games=len(history),
        overall=overall.summary(),
        ratings=ratings,
        progress=progress,
        recurring_tactics={
            name: len(ids)
            for name, ids in sorted(tactics.items())
            if len(ids) >= MIN_GAMES and overall.rate() is not None
        },
        **{
            key: {label: sample.summary() for label, sample in samples.items()}
            for key, samples in groups.items()
        },
    )
