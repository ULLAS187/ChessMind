# Model card · Opening rating regression

**Version** `linear-v1-d8f20d616113` uses the `opening-v1` schema. This is a local research model for studying how much information ten moves provide about a player's recorded rating. The optional inference API loads a pinned numeric copy. Its wide interval limits its influence on adaptive play.

## Intended use

Compare offline experiments from the same rating pool under the [evaluation protocol](../docs/algorithms/player-rating.md). The continuous output is in historical Lichess rating points. It cannot establish a verified Elo, player improvement, individual potential or a fair difficulty setting. Do not use it to rank players, detect cheating or make matchmaking decisions.

## Data and design

The [January 2013 Lichess standard rated archive](https://database.lichess.org/) supplies CC0 game records. From the first 5,000, the [pipeline](README.md) retained 326 distinct 20-ply prefixes involving 652 distinct case-folded account names. A seeded draw chose one player's pre-game label per game. Search used Stockfish 19 Lite WASM at depth 5. The model uses ten numeric features, including centipawn loss, agreement with engine moves, legal choices, captures, checks, development and castling.

Training standardized inputs on 195 games. Ridge regression with penalty 10 won the 49-game validation comparison. An independent 33-game sample determined the interval radius. Only then did the evaluation use the last 49 games. The [experiment report](../benchmarks/opening-rating.md) compares baselines and error by band.

## Accuracy and limits

Held-out MAE was 156.16 rating points and RMSE was 187.85. Band accuracy was 63.27%. A nominal 90% interval of ±353.06 points covered 47 of 49 test ratings. That range is too wide for precise individual assessments.

This historical slice mixes time controls. It excludes games shorter than ten full moves, accounts with missing labels and many repeat players. Name matching cannot identify multiple accounts controlled by one person. Search noise and opening familiarity can dominate short samples. Only six test players had ratings of at least 1800. Their MAE was 290.88 points. No modern, cross-platform or longitudinal validation has been performed.

## Artifact and privacy

The [reproduction commands](README.md#reproduce-the-public-run) write a versioned numeric JSON model and matching report. The version suffix identifies the serialized model parameters and schema. Keep generated files local. Hashed player IDs remain linkable to public games and never enter the model.

## Larger sample check

The [February replication](../benchmarks/opening-rating.md#dependency-check-and-february-replication) trained a separate Ridge model on 271 of 453 eligible games. Its nominal 90% interval still extended 323.43 points in each direction. The loss heuristic beat Ridge on held-out MAE, 124.20 versus 128.57. The cohorts differ, so the narrower interval cannot be attributed to sample size alone. Neither run supports precise individual ratings.
