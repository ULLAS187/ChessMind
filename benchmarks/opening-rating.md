# Opening rating experiment

**Question.** Does combining ten opening features reduce held-out rating error compared with a simple centipawn-loss rule?

On this sample, validation-selected Ridge reduced mean absolute error by 9.46 points against that rule. It classified one fewer test player in the correct band. The evidence is too limited to recommend automatic difficulty changes.

## Source and exclusions

The [reproduction procedure](../ml/README.md) uses the first 5,000 games of the [January 2013 standard rated archive](https://database.lichess.org/standard/lichess_db_standard_rated_2013-01.pgn.zst) from the [Lichess CC0 database](https://database.lichess.org/). The input contains 1,848 blitz, 1,336 bullet, 1,803 classical and 13 correspondence records. This is a chronological sample of historical games.

Seed 42 selected one side per game, shuffled candidates and assigned partitions after filtering. Of 5,000 records, 265 were too short, 11 failed identity checks, seven continued after automatic draws and one had a conflicting result. Another 4,390 shared a player with an already selected game. The 512-game limit left all 326 remaining games eligible.

## Results

Both candidates used the same 195 training games and ten standardized features. Ridge achieved validation MAE 124.13 against Huber's 125.70 on 49 games. Selection used validation MAE alone. The independent test results below include the losing candidate for transparency. Its lower test error did not change the selection.

| Predictor       | Test MAE | Test RMSE | Correct band |
| --------------- | -------: | --------: | -----------: |
| Training mean   |   165.83 |    196.90 |        32/49 |
| Training median |   166.84 |    196.29 |        32/49 |
| Loss heuristic  |   165.62 |    195.45 |        32/49 |
| Ridge, selected |   156.16 |    187.85 |        31/49 |
| Huber           |   150.65 |    181.29 |        33/49 |

The loss heuristic used training medians of 1607.5, 1535 and 1408 in order of increasing mean loss. See [definitions](../docs/algorithms/player-rating.md). The middle band contains 32 of the 49 test observations. A constant middle-band prediction therefore scores 65.31%.

| Observed rating | Games | Ridge MAE | Ridge RMSE |
| --------------- | ----: | --------: | ---------: |
| Under 1400      |    11 |    209.33 |     220.78 |
| 1400–1799       |    32 |    112.62 |     144.00 |
| 1800 or higher  |     6 |    290.88 |     297.07 |

The 31st smallest absolute error among 33 calibration games gave a 90% interval radius of 353.06 rating points. Test coverage was 95.92% (47/49). This measures marginal coverage on a small holdout. Error is largest at the high end. See the [model card](../ml/MODEL_CARD.md) for limitations.

## Run identity

The run used Python 3.14.4, chess 1.11.2, NumPy 2.4.2, scikit-learn 1.8.0, Node 22.22.1 and Stockfish 19 Lite WASM at depth 5 with a 1 MiB hash. Preparation from plain and compressed copies of the same records produced byte-identical rows. Repeating training reproduced both JSON artifacts byte for byte on this machine.

- Model version `linear-v1-d8f20d616113`
- Decoded input SHA-256 `a78b80ced594b4a050327b3406287bc7fa975e6129950ccf97d79c4975117e7b`
- Prepared dataset SHA-256 `a592d74eacedaee78cc650abb3f0600c1bb9430ef65c892e94e0d3d32c755c0c`
- ML lockfile SHA-256 `15b9d4b8991d3dd73522eed70dd08ce770d405485c451848519db4be7fb707c3`
- Stockfish WASM SHA-256 `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de`

## Dependency check and February replication

After upgrading chess to 2.1.0, replaying the January sample reproduced every row and the selected model byte for byte. Version metadata changed. The current ML lockfile SHA-256 is `4d47c2e8f8ea0c5169ffe6e9ebfa1d3cb497e8ab48eb2eaa8881c3523e154982`. The updated January dataset SHA-256 is `2a2cbf90e8425ded0ccedfdbd4da9821f8b6e64d88b9b562681c6a02d351769b`.

A separate run used the first 7,500 complete records from the [February 2013 Lichess archive](https://database.lichess.org/standard/lichess_db_standard_rated_2013-02.pgn.zst). The transfer stopped after the required prefix. The decoded sample SHA-256 is `4582d9db2b6ee083203f81446b34113d749557e003399060f05cd273a58c750b`. Filtering removed 323 short games, 23 games continuing after automatic draws, 22 with unusable identities and 6,679 involving previously selected players.

The 453 retained games included 906 distinct player names. The split assigned 271 games to training, 68 to validation, 46 to calibration and 68 to testing. Each account occurs once within this run. January and February share 239 names. The two runs used separate models and test sets. Differences between months cannot isolate the effect of sample size.

Validation MAE favored Ridge (159.27) over Huber (162.53). On the February test set, the selected Ridge model `linear-v1-41c6a3350f2d` had MAE 128.57 and RMSE 162.02. Its band accuracy was 52/68. The loss heuristic did better on all three measures with MAE 124.20, RMSE 159.61 and 53/68 correct. The nominal 90% interval of ±323.43 covered 65/68 ratings. Only six test players were rated at least 1800. Ridge MAE for those players was 296.92.
