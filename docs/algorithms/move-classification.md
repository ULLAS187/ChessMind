# Move classification

## Inputs and perspective

The browser uses a dedicated Stockfish 19 Lite worker for both sides, independent of the playing opponent. Each nonterminal position gets one principal variation at skill 20, depth 12 and a 250 ms time budget. The first limit reached stops search. Only complete score lines without upper or lower bounds count. The engine may stop earlier for a forced line. Scores are estimates and can vary across machines and runs.

For each ply, the adapter receives the initial FEN and all UCI moves through that ply. The final position of one move supplies the initial evaluation of the next. Chess core verifies the played move and the first engine move against their original position. Illegal recommendations stop analysis and expose retry. A move grade never changes the game.

Stockfish reports from the side to move. Multiply centipawns by +1 for White to move and −1 for Black to move. The resulting White scores are displayed in pawns. For example, −0.80 favors Black by 80 centipawns. Flipping the board changes bar orientation and keeps the sign convention.

## Loss and win chance

For White scores B before and A after, use s = +1 for a White move and −1 for a Black move.

- Centipawn loss is max(0, s × (B − A)). A Black move changing −20 to +120 loses 140 centipawns.
- The mover's estimated win chance at score C is P(C) = 1 / (1 + exp(−s × C / 250)).
- The displayed change is 100 × (P(A) − P(B)) percentage points. The evaluation bar uses the White probability.

The logistic scale is an experimental heuristic. It does not model draws separately. A drawn board maps to 0 cp and the bar midpoint. These estimates have no human outcome calibration.

## Mate and terminal positions

For positive UCI mate values the side to move wins, and for negative values the other side wins. Keep winner and absolute distance in moves separately. The display uses +M3 for White mating in three and −M3 for Black. Checkmate uses the actual winning color and distance zero. No finite centipawn loss is reported if either endpoint is a mate. For the chance calculation, a reported mating side has probability one.

Chess core supplies exact endpoints for checkmate, stalemate, insufficient material, fivefold repetition and the 75-move rule. A resignation, claim, agreement or imported result alone does not change the board evaluation. The last move retains its position-based grade.

## Grade order

1. **Forced** means exactly one legal move.
2. **Best** means the move matches the engine’s first choice or delivers checkmate.
3. **Winning** means the mover has a forced mate after another move.
4. **Missed mate** means the mover had a forced mate and the new search no longer reports it.
5. **Blunder** applies when a new forced mate for the opponent appears. **Facing mate** applies if that mate already existed. **Escaped mate** means a previous opponent mate is now a finite score.
6. For remaining moves use the following experimental loss thresholds.

| Centipawn loss | Grade      |
| -------------- | ---------- |
| 0–25           | Good       |
| 26–75          | Inaccuracy |
| 76–175         | Mistake    |
| 176 or more    | Blunder    |

The pre-move first choice appears as an alternative only if it differs from the move and there is positive loss, a missed mate or a blunder. The diagram reconstructs the board **before** the move. Its arrow shows the alternative and never changes the live board. Promotion choice appears in SAN.

Use the shallower of the two completed search depths, excluding an exact terminal endpoint. Confidence is **Low** below depth 8, **Moderate** at depths 8–11 and **Full depth** at the depth target. If the engine's first choice loses over 25 cp or over 5 percentage points, mark confidence low. Independent bounded searches can disagree even on a best move. Full depth only means the search reached its configured limit.

## Verified motifs

Chess core replays the move with chess.js. It checks for checkmate, multiple attackers on the king (double check), ordinary check, promotion and en passant. A knight fork requires the moved knight to attack at least two enemy kings, queens or rooks in total. This describes simultaneous attacks and makes no claim about material gain.

The [evaluation source](../../packages/evaluation/index.ts) holds all scoring parameters. [Regression tests](../../packages/evaluation/evaluation.test.ts) cover signs, thresholds, wins, draws, legal alternatives, forced replies and tactical positions.
