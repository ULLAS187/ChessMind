"""Local PGN experiment. No network access or application integration."""

import argparse
import json
import logging
import platform
import subprocess
from compression import zstd
from hashlib import sha256
from pathlib import Path

import chess.engine

from .data import partition, sample
from .features import ENGINE, SCHEMA, extract


def prepare(args: argparse.Namespace) -> dict[str, object]:
    if not args.source.strip() or not args.license.strip():
        raise ValueError("Provide source and permission details")
    if args.output.exists():
        raise ValueError("Choose a new dataset path")
    if min(args.scan, args.limit, args.depth) < 1 or args.depth > 20:
        raise ValueError("Use positive limits and depth 1 to 20")
    entries, meta = sample(args.pgn, args.scan, args.limit, args.seed)
    if not entries:
        raise ValueError(f"No eligible games. {meta}")
    meta.update(
        source=args.source,
        license=args.license,
        seed=args.seed,
        scan=args.scan,
        limit=args.limit,
        selected=len(entries),
        depth=args.depth,
        hash_mb=1,
        python=platform.python_version(),
        chess=chess.__version__,
        node=subprocess.check_output(["node", "--version"], text=True).strip(),
        wasm_sha256=sha256(ENGINE.with_suffix(".wasm").read_bytes()).hexdigest(),
    )
    rows = []
    with chess.engine.SimpleEngine.popen_uci(["node", str(ENGINE)]) as engine:
        engine.configure({"Hash": 1})
        meta["engine"] = engine.id["name"]
        for i, entry in enumerate(entries):
            rows.append(
                {
                    "players": [sha256(p.encode()).hexdigest() for p in entry.players],
                    "prefix": entry.key,
                    "side": "white" if entry.side else "black",
                    "split": partition(i, len(entries)),
                    "x": extract(engine, entry.moves, entry.side, args.depth),
                    "rating": entry.rating,
                }
            )
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with args.output.open("x") as f:
        json.dump(
            {"schema": SCHEMA, "metadata": meta, "rows": rows}, f, allow_nan=False
        )
    return meta


def main() -> None:
    cli = argparse.ArgumentParser(description=__doc__)
    cmds = cli.add_subparsers(dest="command", required=True)
    build = cmds.add_parser(
        "prepare", help="Extract a labeled dataset from PGN or PGN.zst"
    )
    build.add_argument("pgn", type=Path)
    build.add_argument("output", type=Path)
    build.add_argument(
        "--source", required=True, help="Public source URL or private dataset label"
    )
    build.add_argument(
        "--license", required=True, help="Source license or private-use permission"
    )
    build.add_argument("--scan", type=int, default=5000)
    build.add_argument("--limit", type=int, default=512)
    build.add_argument("--seed", type=int, default=42)
    build.add_argument("--depth", type=int, default=5)
    fit = cmds.add_parser(
        "train", help="Fit regressors and write JSON model and evaluation"
    )
    fit.add_argument("dataset", type=Path)
    fit.add_argument("output", type=Path)
    args = cli.parse_args()
    logging.getLogger("chess.pgn").setLevel(logging.CRITICAL)
    try:
        if args.command == "prepare":
            summary = prepare(args)
        else:
            from .training import train

            summary = train(args.dataset, args.output)
    except (
        OSError,
        EOFError,
        zstd.ZstdError,
        subprocess.CalledProcessError,
        ValueError,
        TypeError,
        OverflowError,
        KeyError,
        chess.engine.EngineError,
        TimeoutError,
    ) as exc:
        cli.error(str(exc))
    print(json.dumps(summary, indent=2, allow_nan=False))


if __name__ == "__main__":
    main()
