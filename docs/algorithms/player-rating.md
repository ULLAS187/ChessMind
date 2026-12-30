# Estimating pre-game ratings

The [offline pipeline](../../ml/README.md) predicts a source-specific player rating from a 20-ply opening. The browser can use this prediction alongside a manually supplied long-term estimate in [adaptive play](adaptive-difficulty.md#optional-opening-estimate). Saved games retain available estimates separately.

## Opening features

The ordered schema `opening-v1` is defined in [features.py](../../ml/research/features.py). The target player has ten moves at the observation cutoff. Exclude forced moves from engine statistics and rates. Development and castling describe the entire opening.

For each eligible move, run single-threaded Stockfish 19 Lite WASM from the position before play. Use a fresh UCI game per search, a 1 MiB hash and fixed depth 5 by default. This clears search history between examples. A match to the principal move counts as zero loss. Otherwise search the resulting position and use the target player's perspective for both scores.

```text
loss = min(500, max(0, before_cp - after_cp))
```

Score terminal draws as zero. Map winning and losing mates to signed 10,000 minus distance in magnitude. This bounded proxy keeps mate transitions finite. It differs from the live interface, which reports mate separately.

| Feature      | Definition                                               |
| ------------ | -------------------------------------------------------- |
| mean_loss    | Mean capped loss in centipawns                           |
| loss_sd      | Population standard deviation of loss                    |
| best_rate    | Fraction matching the engine's principal move            |
| mistake_rate | Fraction losing more than 75 cp, including blunders      |
| blunder_rate | Fraction losing more than 175 cp                         |
| mean_choices | Mean number of legal moves before play                   |
| capture_rate | Fraction of moves capturing a piece                      |
| check_rate   | Fraction giving check                                    |
| development  | Distinct home-rank squares vacated by a knight or bishop |
| castled      | One if the player castled, zero otherwise                |

## Evaluation protocol

Use cumulative floor cutoffs at 60%, 75% and 85% of the shuffled, player-disjoint rows. Fit means, scales, models and baselines on training rows only. Validation chooses the smaller mean absolute error (MAE), with Ridge first on a tie. Calibration sets interval width for the selected model. The last 15% remain held out for final reporting.

Compare training mean and median against a loss heuristic. The latter returns the training median within a mean-loss bucket (up to 25 cp, over 25 through 75 cp, or above 75 cp). Empty buckets use the global training median. These thresholds follow the live grade cutoffs. The adaptive target itself has no rating units.

Ridge uses an L2 penalty of 10 and SVD. Huber uses epsilon 1.35, penalty 0.0001 and at most 1,000 iterations. Both operate on train-standardized features. Save the selected intercept, coefficients, centers and scales in schema order.

```text
estimate = intercept + sum(weights[i] * (x[i] - center[i]) / scale[i])
MAE = mean(abs(estimate - rating))
RMSE = sqrt(mean((estimate - rating)^2))
```

Compare predicted and observed bands below 1400, 1400 through 1799 and 1800 or above. Report overall accuracy and errors by observed band. Split conformal calibration takes the absolute residual at one-based rank `ceil((n + 1) × 0.90)` from sorted calibration errors. The interval extends this distance on both sides. Coverage depends on exchangeability. An individual prediction or a different rating pool has no guaranteed accuracy.

## Local player history

The profile records self-reported long-term ratings and optional opening predictions separately in save order. Predictions include model version, interval radius and confidence. A game without either contributes no rating observation. Difficulty targets, actual search settings and controller performance remain separate. No rating is inferred from an opponent setting. Saving never changes the next game.

Only live moves by the selected player count. Ignore imported prefixes, Low confidence, Forced and Facing mate. Count Mistake, Blunder and Missed mate as errors. Use the moved piece before promotion. Phase uses pre-move material across both sides. With at most 20 non-pawn points (knight or bishop 3, rook 5, queen 9), use endgame. Otherwise use opening through full move 10 and middlegame thereafter.

Experimental constants live in `apps/api/app/profile.py`. For each group show counts immediately. Report errors divided by eligible moves only after 12 moves across at least three games. Until then rate and recurrence are null. Recurrence requires errors in three distinct games. It measures repetition, without establishing disproportionate weakness or a cause. For tactics require the overall sample minimum and three distinct games with a missed mate or the same verified motif in Stockfish's best reply after an error. A possible reply need not have been played.

Group known pre-move clock readings at or below 30,000 ms as pressure and larger readings as regular. Untimed web games leave this field absent. Thinking duration alone says nothing about time remaining.

Close each non-overlapping progress window at the first game boundary satisfying both minima. Record the previous error rate minus the current rate. Positive differences indicate fewer observed errors per eligible move. The first window has no comparison. Incomplete windows contribute to overall counts only. Opponent, position, search depth and selective saving can change rates. These descriptive statistics cannot establish a skill gain.

## Dashboard measures

The dashboard orders observations by save sequence. The horizontal axis uses equal spacing between observations. Dates show local save times. User-entered ratings and model estimates have separate series. Missing observations are omitted. Model details include the saved interval radius and version. Changing versions can affect comparisons.

Move accuracy is `100 × (1 − error_rate)` rounded to one decimal place for each completed Phase 8 window. Inaccuracies count as non-errors under this definition. A single point is an observation. Interpreting change requires multiple windows. This statistic does not estimate Elo or certify improvement.

Recurring phase, piece, clock and tactical groups use the existing sample rules above. Suggestions map each supported group to a practice habit. Single mistakes can be replayed before any pattern qualifies. Practice requires a live player Mistake, Blunder or Missed mate with Moderate or Full depth confidence and a distinct legal alternative. Training attempts never count toward measured performance.
