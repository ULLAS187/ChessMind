# Opening rating research

The offline experiment estimates one player's pre-game PGN rating from the first ten full moves. The [model card](MODEL_CARD.md) and [experiment report](../benchmarks/opening-rating.md) document the measured limits. The API uses a reviewed copy of the January model for optional assistance. Training never updates that copy automatically.

## Reproduce the public run

Run from the project root with the [pinned tools](../docs/development/setup.md). Preparation uses the workspace Stockfish.js package directly. No server, credentials or global engine installation is required.

```sh
pnpm install --frozen-lockfile
uv sync --project ml --locked
uv run --directory ml --locked python -m research --help
```

The [Lichess database](https://database.lichess.org/) releases games under CC0. The January 2013 standard rated archive is about 18 MB compressed. This optional download has a size cap. The pipeline itself reads local files only.

```sh
mkdir -p ml/data
source_url=https://database.lichess.org/standard/lichess_db_standard_rated_2013-01.pgn.zst
curl -fL --max-filesize 18000000 "$source_url" -o ml/data/january.pgn.zst
uv run --directory ml --locked python -m research prepare data/january.pgn.zst data/public.json --source "$source_url" --license CC0-1.0
uv run --directory ml --locked python -m research train data/public.json runs/public
```

The experiment used the first 5,000 records. The report gives their decoded SHA-256. A local copy of those records in `ml/data/sample.pgn` works in place of the compressed input. Paths following `--directory ml` resolve inside `ml/`. Choose fresh output names on every run.

## Use your games

Supply one UTF-8 multi-game PGN or PGN.zst per run. Use a consistent rating pool, stable player IDs in White and Black, and pre-game WhiteElo and BlackElo tags. Only process data you have permission to use. Source and license fields record your declaration. Avoid credentials in source labels.

```sh
uv run --directory ml --locked python -m research prepare data/my-games.pgn data/local.json --source local-collection --license private-use
uv run --directory ml --locked python -m research train data/local.json runs/local
```

Preparation works on small files. Training requires at least 100 independent games so calibration has at least ten examples. Games from one account alone cannot satisfy the separation rule. ChessMind exports without pre-game ratings cannot supply labels.

## Selection and leakage controls

- Read up to `--scan 5000` records. Parse standard chess from the initial position. Ignore variations for feature extraction. Reject setup positions, parser errors, unrecognized movetext, null moves, play after automatic draws, conflicting header and movetext results, contradictions with terminal board outcomes and fewer than 20 plies.
- Reject missing, anonymous, guest or identical player IDs, declared bots or programs, and missing or noninteger ratings outside the accepted 100–4000 range. Trim and case-fold names. A valid unfinished main line is eligible. No result or termination category is required.
- Draw one target color per record with Python's seeded generator (`--seed 42`). Shuffle eligible records. Greedily retain at most `--limit 512` games, discarding previously selected 20-ply prefixes and any player already seen on either side. Shuffle again before partitioning. This conservative rule underweights frequent players. Different accounts belonging to one person cannot be detected.
- Only the 20 opening moves and target color enter the extractor. Check legality on replay. Full-game validation may exclude corrupt records. Neither later play nor headers, comments, clocks, ratings, outcome or identity enter the feature vector.
- Store only hashed player and prefix identifiers alongside the label, side, split and numeric features. These identifiers remain linkable. Keep PGNs, rows and generated runs private in the ignored `data/` and `runs/` folders.
- Before fitting, check the search depth, row count, partition order, two distinct player identifiers per row, disjoint identities, unique prefixes, integer ratings, schema and finite numeric features. See [feature definitions and evaluation](../docs/algorithms/player-rating.md).

## Outputs and larger experiments

Both commands print JSON summaries. Preparation writes the feature schema, provenance, rejection counts, engine details and rows. Training writes `model.json` with numeric parameters and `report.json` with the matching model version, data and lockfile fingerprints, preprocessing metadata, candidate settings and evaluation. The format contains no executable serialized objects.

For a separate larger experiment, obtain an authorized local archive. Increase the scan and selection caps explicitly. The pool grows with records scanned. Search cost grows with retained games and depth. Use new files and reserve a fresh evaluation cohort for new model choices.

```sh
uv run --directory ml --locked python -m research prepare data/larger.pgn.zst data/larger.json --source local-rated-archive --license private-use --scan 50000 --limit 2000 --depth 7 --seed 42
uv run --directory ml --locked python -m research train data/larger.json runs/larger
```

Depth defaults to 5 and accepts 1–20. Changing depth changes feature semantics. Keep the depth, dataset, seed, lockfiles and model version together. Different numeric libraries or hardware can change floating-point results.

## February replication

Use the first 7,500 complete games in `ml/data/february.pgn` or substitute the local compressed archive. The [replication report](../benchmarks/opening-rating.md#dependency-check-and-february-replication) gives the decoded sample fingerprint, exclusions and scores.

```sh
uv run --directory ml --locked python -m research prepare data/february.pgn data/feb-replay.json --scan 7500 --limit 1024 --source https://database.lichess.org/standard/lichess_db_standard_rated_2013-02.pgn.zst --license CC0-1.0
uv run --directory ml --locked python -m research train data/feb-replay.json runs/feb-replay
```
