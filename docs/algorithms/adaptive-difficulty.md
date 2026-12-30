# Adaptive difficulty

The [standalone controller](../../packages/adaptive-engine/index.ts) estimates recent human move quality in one game. Its target ranges from 0 to 20. Casual starts at 3, Club at 10 and Expert at 17. Confidence starts at zero and quality stays empty until the first usable move. No rating carries across games.

## Evidence

Only live human moves enter the window. The [browser bridge](../../apps/web/features/game/adaptive.ts) combines the pre-move position with the [analysis report](move-classification.md). Forced moves, single legal choices and moves graded Facing mate leave the window and target unchanged.

Best scores 1. Blunder and Missed mate score 0. For other moves use the larger of normalized centipawn loss and normalized drop in estimated winning chances. Use zero for missing centipawn loss. The chance change is signed from the mover's perspective, in percentage points.

```text
clamp(x) = min(1, max(0, x))
quality = 1 - clamp(max(cpLoss / 200, -chanceChange / 40))
```

Weight starts at 1 for full analysis depth, 0.75 for moderate and 0.35 for low confidence. Multiply by each applicable factor, then clamp to [0, 1].

| Evidence                                                            | Factor |
| ------------------------------------------------------------------- | -----: |
| Recapture on the same square or at most 3 legal moves               |   0.25 |
| Otherwise fewer than 28 legal moves, or fewer than 15 in an endgame |    0.8 |
| Opening move with quality at least 0.72                             |   0.85 |
| Absolute material difference at least 5                             |    0.8 |
| Any verified tactical motif                                         |    1.1 |
| Turn longer than 120 seconds                                        |    0.5 |

The bridge values pawns at 1, knights and bishops at 3, rooks at 5 and queens at 9. At most 20 total non-pawn material points defines an endgame. Otherwise full moves 1–10 form the opening. Later moves count as middlegame. Turn duration includes idle time. These are rough proxies for effort and complexity.

## Adjustment

Keep the newest eight usable samples, indexed from zero. Let P be weighted mean quality and S its weighted population standard deviation. Inconsistent play reduces confidence. The current sample's original weight also limits how far a simple move can shift an established estimate.

```text
w[i] = weight[i] * 0.84^i
P = sum(w[i] * quality[i]) / sum(w)
S = sqrt(sum(w[i] * (quality[i] - P)^2) / sum(w))
confidence = clamp(sum(w) / 4) * clamp(1 - 0.6 * S)
offset = P - 0.72
drive = sign(offset) * max(0, abs(offset) - 0.06)
step = 20 * 0.22 * drive * confidence * weight[0]
target = min(20, max(0, target + min(1, max(-1, step))))
```

Zero total weight holds the previous state. Without model assistance, mean quality between 66% and 78% leaves the target steady. Each update moves at most one point. Old errors can still lower the target after a good move. The history shows the trend, before and after targets, quality and confidence.

All thresholds are experimental. Pass a copy of `defaults` with overrides to `update`, `settings` and `choose` for experiments. Keep positive scales, a positive integer window and probabilities in [0, 1]. Starting levels live in `presets`. See [reply selection](opponent-selection.md) and [seeded simulations](../../benchmarks/README.md#controller-comparison).

## Worked example

Start Club at 10 with an empty window and no model. Assume a full-depth Best move in a balanced middlegame with 30 legal choices, no recapture, no motif and no long pause. Quality and evidence weight are both 1. Spread is zero and confidence is 1/4. Drive is 1 − 0.72 − 0.06 = 0.22. The target rises by 20 × 0.22 × 0.22 × 0.25 = 0.242, to 10.242.

A second identical observation gives total weight 1.84 and confidence 0.46. Its step is 0.44528. A forced reply contributes nothing. The [search depth](opponent-selection.md) still rounds to 13 at 10.68728. A higher target can therefore affect candidate selection before it changes depth.

## Optional opening estimate

The [January model](../../ml/MODEL_CARD.md) supplies a weak signal after ten full moves. The optional prior is a player-entered long-term Lichess rating (100–4000) held in memory until the game is discarded or explicitly saved. Saving can persist both the prior and prediction in the local profile. Without a prior, use the model alone. Without a valid prediction, keep the original heuristic step.

Experimental defaults use the following equations. Clamp fractions to [0, 1] and signed corrections to [−1, 1].

```text
rating = 0.60 × prediction + 0.40 × prior
anchor = 20 × clamp(0.5 + (rating − 1550) / 1000)
modelConfidence = clamp(1 − radius / 500) × 3 / max(3, largest absolute standardized feature)
weight = 0.25 × modelConfidence × (1 − currentGameConfidence / 2)
correction = evidenceWeight × signedClamp((anchor − target) / 4)
step = (1 − weight) × heuristicStep + weight × correction
```

Wide intervals and unusual inputs reduce influence. Confidence here controls weighting and has no probability interpretation. The current model contributes at most 7.35% of the blend. Current-game evidence progressively reduces its influence. Forced moves and facing mate still hold the target. Keep the one-level step limit and 0–20 bounds. This mapping has no Elo calibration.
