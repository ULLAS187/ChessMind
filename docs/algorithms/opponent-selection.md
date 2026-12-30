# Opponent selection

**Fixed** uses Stockfish Skill Level 0, 10 or 20 for Casual, Club or Expert. It requests three lines and plays the legal UCI bestmove. This path remains available for internal comparisons.

**Adaptive** uses Skill Level 20 so Stockfish's own weakening policy does not control selection. It requests four principal variations and limits depth to `round(8 + 10 × target / 20)`. Computer games started from the interface always use adaptive play with an 800 ms search limit. Search can finish below the depth limit. Nearby targets can yield identical settings and moves.

## Selection rules

The bridge checks every candidate against legal moves, including promotion pieces. Scores use the computer's perspective. A missing legal rank one triggers the engine recovery controls. The [controller](../../packages/adaptive-engine/index.ts) applies these rules in order.

1. Preserve the shortest reported winning mate at the principal line's depth, excluding immediate draws.
2. Keep rank one in check, in a losing position, for remaining mate scores, below depth 7 or when the principal move allows a draw.
3. Consider only different moves at the same depth with a nonnegative centipawn score no higher than rank one. A lead of at least 100 cp must retain at least 100 cp. Chess core excludes alternatives allowing immediate draws, including stalemate, the fifty-move rule and threefold repetition. This includes claims the opponent can make by declaring an intended move.
4. Set the ordinary gap limit to `55 - 45 × target / 20` cp. With probability `0.75 × (1 - target / 20)`, pick uniformly among eligible alternatives within the limit. Otherwise keep rank one.
5. A Blunder or Missed mate with moderate or full-depth confidence on the immediately preceding human move enables a separate 40% chance. When triggered, replace the ordinary draw in step 4 with uniform selection within 80 cp. All safety checks remain. Mark forgiveness only if the chosen gap exceeds the ordinary limit.

An empty alternative set always keeps rank one. A forced reply cannot be swapped. Finite search can miss tactics. These experimental limits in `defaults` reduce risk without guaranteeing sound play or any result.

## Reproduction and timing

The browser samples one unsigned 32-bit seed per game. Each decision uses Mulberry32 with the seed plus the reply ply modulo 2^32. The session retains that decision seed, legal lines, settings, selected move, gap and reason. Identical inputs reproduce selection. Time-limited Stockfish output can vary between runs.

The computer waits up to `analysisWaitMs` (850 ms) for pending human reports before starting the search. This time is separate from the move budget. If analysis fails or runs late, the last available target applies. Later reports update future decisions in move order. New games and imports start fresh. Retry preserves completed adjustments. PGN export contains the chess game only.

## Playing styles

Every style uses the same adaptive estimate, search configuration, seeded generator, mate protection, defensive rules and candidate limits. The experimental presets in `packages/adaptive-engine/index.ts` adjust two probabilities. Steps 4 and 5 above describe Balanced, the default.

| Style    | Variation probability before strength scaling | Wider margin after a serious error |
| -------- | --------------------------------------------- | ---------------------------------- |
| Balanced | 75%                                           | 40%                                |
| Precise  | 0%                                            | 0%                                 |
| Varied   | 100%                                          | 20%                                |

Multiply the variation probability by `1 − target / 20`. The wider-margin branch runs first when eligible. Precise follows the principal line subject to mate protection. Varied favors ordinary close alternatives. Forced positions may produce identical moves across all styles. These styles have no Elo calibration.
