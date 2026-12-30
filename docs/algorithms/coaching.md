# Move coaching

Coaching consumes the latest completed [move report](move-classification.md) for the human player. In local two-player games either side can receive feedback. The browser renders two to four sentences immediately. An optional provider can choose the teaching style and practice tip for that report.

## Grounding

Chess core validates each UCI move against its own position. The played move and alternative belong to the position before the move. The reply belongs to the resulting position. A reply describes a possible continuation even if the opponent has already played something else.

Stockfish supplies the grade evidence, score changes and preferred moves. Deterministic logic supplies checks, checkmate, knight forks, promotions and en passant. The coach uses SAN from these reports. For a mating reply, it also replays the alternative on a separate board. It checks whether that exact reply remains legal, still gives check and leaves a legal defense. This comparison makes no claim about other replies. It can describe a higher evaluation without inventing a tactical reason. Separate searches can disagree. Low-confidence reports warrant caution.

The game and move review always use beginner explanations. The web client requests the beginner level from the API. Hints use the current position's verified candidate origin when available. Otherwise they suggest a general search strategy. A move clears the hint.

## Optional provider

The browser automatically sends [structured facts](../api/overview.md#post-coaching) through Next.js to FastAPI. Gemini or Ollama chooses a direct explanation or a guided question and one practice topic. The provider must repeat all three move references exactly, including null values. Both the API and the browser check the references by role. Even a legal move fails validation if the engine did not supply it for that role.

The browser renders only its own verified chess facts and approved teaching language. No free-form provider text enters the interface. This deliberately limits variety. A provider failure, invalid reply, exhausted budget or absent API leaves the deterministic explanation available.

## Adaptive challenge

The [adaptive controller](adaptive-difficulty.md) raises the challenge in response to sustained strong play. Feedback and alternatives remain visible. Each graded move also has a local explanation in move review, including earlier moves that finished analysis out of order.

## Reading the source label

**Local** identifies the explanation currently shown. It appears immediately, including while a provider request is pending. It can remain after a timeout, rejected response, cache miss with no provider, or exhausted budget. It gives no guarantee that a provider saw no facts. **Gemini** and **Ollama** identify validated plans, including cached ones. Set `CHESSMIND_COACH=local` in the [API environment](../development/setup.md#optional-ai-coach) to disable provider calls.

The [API fallback](../../apps/api/app/coaching.py) uses direct style. It prioritizes king safety when facing mate, then forcing moves for reply or alternative motifs, candidate comparison for an alternative and replay otherwise. The [browser](../../apps/web/features/game/coaching.ts) suppresses guided questions at Low confidence. Checkmate ends the explanation with the absence of an escape.
