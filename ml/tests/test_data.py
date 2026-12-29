"""Rule fixtures only. No training results come from these positions."""

from compression import zstd
from io import StringIO
from pathlib import Path

import chess.engine
import chess.pgn
import pytest

from research.data import Example, parse, sample
from research.features import ENGINE, FEATURES, MATE_SCORE, evaluate, extract

LINE = "1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7"
HEADERS = '[White "A"]\n[Black "B"]\n[WhiteElo "1550"]\n[BlackElo "1400"]\n'


def game(moves: str = LINE) -> chess.pgn.Game:
    parsed = chess.pgn.read_game(StringIO(HEADERS + "\n" + moves + " *\n"))
    assert parsed is not None
    return parsed


@pytest.mark.parametrize(
    ("tag", "value", "reason"),
    [
        ("Variant", "Chess960", "nonstandard"),
        ("WhiteElo", "?", "rating"),
        ("BlackElo", "0", "rating"),
        ("Black", " a ", "identity"),
        ("White", "anonymous", "identity"),
        ("BlackTitle", "BOT", "computer"),
    ],
)
def test_ineligible(tag: str, value: str, reason: str) -> None:
    source = game()
    source.headers[tag] = value
    assert parse(source, True) == reason


def test_bad_moves() -> None:
    assert parse(game("1. e4"), True) == "short"
    assert parse(game("1. e5"), True) == "parse_error"
    assert parse(game("1. --"), True) == "null_move"


def test_no_future_positions_or_labels() -> None:
    short = parse(game(), False)
    longer = game(LINE + " 11. Nbd2")
    longer.headers.update({"WhiteElo": "1900", "BlackElo": "2100", "Result": "1-0"})
    changed = parse(longer, False)
    assert isinstance(short, Example) and isinstance(changed, Example)
    assert (short.rating, changed.rating) == (1400, 2100)
    assert short.moves == changed.moves and short.key == changed.key
    assert len(short.moves) == 20


def test_compression_scan_limit_and_reuse(tmp_path: Path) -> None:
    record = HEADERS + "\n" + LINE + " *\n\n"
    plain = tmp_path / "local.pgn"
    compressed = tmp_path / "local.pgn.zst"
    plain.write_text(record + record + record.replace("Nbd7", "c5"))
    compressed.write_bytes(zstd.compress(plain.read_bytes()))
    rows, meta = sample(plain, 3, 3, 42)
    assert sample(compressed, 3, 3, 42) == (rows, meta)
    assert len(rows) == 1 and meta["scanned"] == 3
    assert sample(plain, 2, 3, 42)[1]["excluded"] == {"duplicate_prefix": 1}
    assert sample(plain, 1, 3, 42)[1]["scanned"] == 1


def test_real_engine_features_reset_and_perspective() -> None:
    entry = parse(game(), True)
    assert isinstance(entry, Example)
    with chess.engine.SimpleEngine.popen_uci(["node", str(ENGINE)]) as engine:
        engine.configure({"Hash": 1})
        x = extract(engine, entry.moves, True, 3)
        assert len(x) == len(FEATURES)
        assert x[FEATURES.index("castled")] == 1
        assert x[FEATURES.index("development")] == 2
        assert extract(engine, entry.moves, False, 3)[-1] == 1
        assert extract(engine, entry.moves, True, 3) == x
        with pytest.raises(ValueError, match="prefix"):
            extract(engine, entry.moves[:-1], True, 3)
        board = game("1. f3 e5 2. g4 Qh4#").end().board()
        assert evaluate(engine, board, True, 3) == (-MATE_SCORE, None)
        assert evaluate(engine, board, False, 3) == (MATE_SCORE, None)


def test_reject_unknown_tokens_and_allow_annotations(tmp_path: Path) -> None:
    path = tmp_path / "annotations.pgn"
    path.write_text(
        HEADERS
        + "\n"
        + LINE
        + " bogus *\n\n"
        + HEADERS
        + "\n"
        + LINE.replace("e4", "e4! {idea} (1. d4)")
        + " *\n"
    )
    rows, meta = sample(path, 2, 2, 42)
    assert len(rows) == 1 and meta["excluded"] == {"parse_error": 1}


@pytest.mark.parametrize("result", ["1-0", "*"])
def test_conflicting_result_marker(tmp_path: Path, result: str) -> None:
    path = tmp_path / "conflict.pgn"
    path.write_text(HEADERS + f'[Result "{result}"]\n\n' + LINE + " 0-1\n")
    rows, meta = sample(path, 1, 1, 42)
    assert not rows and meta["excluded"] == {"parse_error": 1}
