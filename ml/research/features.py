"""No PGN metadata or future positions cross this boundary."""

from pathlib import Path
from statistics import fmean, pstdev

import chess
import chess.engine

from .data import PLIES

ENGINE = (
    Path(__file__).resolve().parents[2]
    / "apps/web/node_modules/stockfish/bin/stockfish-19-lite-single.js"
)
LOSS_CAP = 500
MISTAKE = 75
BLUNDER = 175
MATE_SCORE = 10000
FEATURES = (
    "mean_loss",
    "loss_sd",
    "best_rate",
    "mistake_rate",
    "blunder_rate",
    "mean_choices",
    "capture_rate",
    "check_rate",
    "development",
    "castled",
)
SCHEMA = {
    "version": "opening-v1",
    "features": list(FEATURES),
    "plies": PLIES,
    "loss_cap": LOSS_CAP,
    "mistake_above": MISTAKE,
    "blunder_above": BLUNDER,
    "mate_score": MATE_SCORE,
}


def evaluate(
    engine: chess.engine.SimpleEngine, board: chess.Board, side: chess.Color, depth: int
) -> tuple[int, chess.Move | None]:
    outcome = board.outcome()
    if outcome:
        return (
            0
            if outcome.winner is None
            else MATE_SCORE
            if outcome.winner == side
            else -MATE_SCORE
        ), None
    # Clear search state between positions, even for two plies from the same game.
    info = engine.analyse(board, chess.engine.Limit(depth=depth), game=object())
    value = info["score"].pov(side).score(mate_score=MATE_SCORE)
    if value is None or info.get("upperbound") or info.get("lowerbound"):
        raise ValueError("Incomplete Stockfish score")
    return value, info["pv"][0]


def extract(
    engine: chess.engine.SimpleEngine,
    moves: tuple[chess.Move, ...],
    side: chess.Color,
    depth: int,
) -> list[float]:
    if len(moves) != PLIES:
        raise ValueError("Expected exactly one opening prefix")
    board = chess.Board()
    losses: list[int] = []
    choices: list[int] = []
    best = captures = checks = castled = 0
    developed: set[chess.Square] = set()
    for move in moves:
        if move not in board.legal_moves:
            raise ValueError("Illegal prefix")
        if board.turn != side:
            board.push(move)
            continue
        if board.piece_type_at(move.from_square) in (
            chess.KNIGHT,
            chess.BISHOP,
        ) and chess.square_rank(move.from_square) == (0 if side else 7):
            developed.add(move.from_square)
        castled += board.is_castling(move)
        options = board.legal_moves.count()
        if options == 1:
            board.push(move)
            continue
        choices.append(options)
        captures += board.is_capture(move)
        before, principal = evaluate(engine, board, side, depth)
        board.push(move)
        checks += board.is_check()
        if move == principal:
            best += 1
            losses.append(0)
        else:
            after, _ = evaluate(engine, board, side, depth)
            losses.append(min(LOSS_CAP, max(0, before - after)))
    n = len(losses)
    if not n:
        raise ValueError("No unforced opening moves")
    return [
        fmean(losses),
        pstdev(losses),
        best / n,
        sum(x > MISTAKE for x in losses) / n,
        sum(x > BLUNDER for x in losses) / n,
        fmean(choices),
        captures / n,
        checks / n,
        float(len(developed)),
        float(castled),
    ]
