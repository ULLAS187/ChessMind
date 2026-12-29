"""Read standard main lines, then sample without shared players or openings."""

import re
from collections import Counter
from compression import zstd
from dataclasses import dataclass
from hashlib import sha256
from io import BufferedReader, TextIOWrapper
from pathlib import Path
from random import Random

import chess
import chess.pgn

PLIES = 20
PARTITIONS = ("train", "validation", "calibration", "test")


class CheckedGame(chess.pgn.GameBuilder[chess.pgn.Game]):
    """Retain explicit Result tags, including * which is also the parser default."""

    declared: str | None = None

    def visit_header(self, tagname: str, tagvalue: str) -> None:
        if tagname == "Result":
            self.declared = tagvalue
        super().visit_header(tagname, tagvalue)

    def visit_result(self, result: str) -> None:
        if self.declared is not None and self.declared != result:
            self.handle_error(ValueError("Conflicting PGN results"))
        super().visit_result(result)


class Reader(TextIOWrapper):
    """Hash only the UTF-8 records actually consumed, regardless of compression."""

    def __init__(self, stream: BufferedReader | zstd.ZstdFile) -> None:
        super().__init__(stream, encoding="utf-8-sig")
        self.digest = sha256()
        self.record: list[str] = []

    def readline(self, size: int = -1, /) -> str:  # type: ignore[override]
        line = super().readline(size)
        self.digest.update(line.encode())
        if not line.lstrip().startswith(("[", "%")):
            self.record.append(line)
        return line

    def invalid_tokens(self) -> bool:
        # python-chess can silently skip unrecognized text between valid moves.
        text = re.sub(r"\{[^}]*\}|;[^\n]*", " ", "".join(self.record))
        remainder = chess.pgn._MOVETEXT_REGEX.sub(" ", text)
        return bool(re.sub(r"\d+\.+|\.\.\.|[+#]|\s+", "", remainder))


@dataclass(frozen=True)
class Example:
    players: tuple[str, str]
    moves: tuple[chess.Move, ...]
    side: chess.Color
    rating: int

    @property
    def key(self) -> str:
        return sha256(" ".join(move.uci() for move in self.moves).encode()).hexdigest()


def parse(game: chess.pgn.Game, side: chess.Color) -> Example | str:
    h = game.headers
    if game.errors:
        return "parse_error"
    if (
        h.get("Variant", "Standard").lower() not in {"standard", "chess"}
        or "FEN" in h
        or h.get("SetUp") == "1"
    ):
        return "nonstandard"
    players = (h["White"].strip().casefold(), h["Black"].strip().casefold())
    if players[0] == players[1] or any(
        p in {"", "?", "-", "anonymous", "guest"} for p in players
    ):
        return "identity"
    if any(
        h.get(color + "Title", "").upper() == "BOT"
        or h.get(color + "Type", "").lower() == "program"
        for color in ("White", "Black")
    ):
        return "computer"
    ratings = [h.get(color + "Elo", "") for color in ("White", "Black")]
    if not all(
        r.isdecimal() and len(r) <= 4 and 100 <= int(r) <= 4000 for r in ratings
    ):
        return "rating"
    moves = tuple(game.mainline_moves())
    if any(not m for m in moves):
        return "null_move"
    if len(moves) < PLIES:
        return "short"
    # python-chess checks legality during parsing. Also reject play after automatic draws.
    board = chess.Board()
    for move in moves:
        if (
            board.is_insufficient_material()
            or board.is_seventyfive_moves()
            or board.is_fivefold_repetition()
        ):
            return "after_draw"
        board.push(move)
    outcome = board.outcome()
    if outcome and h["Result"] not in ("*", outcome.result()):
        return "result_conflict"
    return Example(players, moves[:PLIES], side, int(ratings[0 if side else 1]))


def sample(
    path: Path, scan: int, limit: int, seed: int
) -> tuple[list[Example], dict[str, object]]:
    rng = Random(seed)
    counts: Counter[str] = Counter()
    pool = []
    stream: BufferedReader | zstd.ZstdFile = (
        zstd.open(path, "rb") if path.suffix == ".zst" else path.open("rb")
    )
    with Reader(stream) as reader:
        for _ in range(scan):
            reader.record.clear()
            game = chess.pgn.read_game(reader, Visitor=CheckedGame)
            if game is None:
                break
            side = rng.choice((chess.WHITE, chess.BLACK))
            entry = "parse_error" if reader.invalid_tokens() else parse(game, side)
            if isinstance(entry, str):
                counts[entry] += 1
            else:
                pool.append(entry)
    rng.shuffle(pool)
    seen: set[str] = set()
    prefixes: set[str] = set()
    selected: list[Example] = []
    for item in pool:
        if item.key in prefixes:
            counts["duplicate_prefix"] += 1
        elif seen.intersection(item.players):
            counts["shared_player"] += 1
        elif len(selected) >= limit:
            counts["limit"] += 1
        else:
            prefixes.add(item.key)
            seen.update(item.players)
            selected.append(item)
    rng.shuffle(selected)
    return selected, {
        "scanned": len(selected) + counts.total(),
        "excluded": dict(counts),
        "decoded_sha256": reader.digest.hexdigest(),
    }


def partition(index: int, n: int) -> str:
    # Reserve validation for model choice and calibration for prediction intervals.
    if index < n * 60 // 100:
        return "train"
    if index < n * 75 // 100:
        return "validation"
    if index < n * 85 // 100:
        return "calibration"
    return "test"
