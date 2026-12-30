# Local API

## GET /health

`GET /health` returns HTTP 200 and JSON when the ChessMind API process responds.

```json
{ "service": "chessmind-api", "status": "ok" }
```

This unauthenticated, read-only endpoint accepts no required inputs. POST returns 405. It checks process liveness only. The Next.js caller bypasses caching, rejects redirects and checks the service identifier and status. An unsuccessful response, invalid body or two-second timeout produces the unavailable state. The web row indicates that Next.js rendered the current page.

Inspect [OpenAPI](http://127.0.0.1:8000/openapi.json) or [Swagger UI](http://127.0.0.1:8000/docs) while running locally.

## POST /inference

Send JSON with the ten [opening features](../algorithms/player-rating.md). Example for White after ten full moves in the browser fixture.

```json
{
  "schema_version": "opening-v1",
  "depth": 5,
  "features": {
    "mean_loss": 3.2,
    "loss_sd": 7.166589146867567,
    "best_rate": 0.2,
    "mistake_rate": 0,
    "blunder_rate": 0,
    "mean_choices": 26.7,
    "capture_rate": 0,
    "check_rate": 0,
    "development": 2,
    "castled": 1
  }
}
```

HTTP 200 includes `model_version` (`linear-v1-d8f20d616113`), `rating` (about 1612), nominal 90% interval `radius` (353 points), `confidence` (0.294) and `latency_ms` for artifact loading, verification and prediction. The inference endpoint accepts no player IDs, PGN or rating. Unknown fields, inconsistent rates, invalid numbers or incompatible schemas return 422. Missing or invalid artifacts and invalid predictions return 503.

Next.js forwards `POST /api/inference` to the configured API with a 1500 ms timeout. It rejects bodies over 2048 characters with 413 and maps upstream failures to 503. The browser independently measures total time including opening analysis. Inference itself stores no prediction. An explicit profile save can include it.

## POST /coaching

The browser sends JSON through `/api/coaching`. Example after 1. f3 e5 2. g4 with a sample analysis line.

```json
{
  "level": "beginner",
  "grade": "Blunder",
  "played": "g2g4",
  "alternative": "e2e4",
  "reply": "d8h4",
  "played_motifs": [],
  "alternative_motifs": [],
  "reply_motifs": ["Checkmate"],
  "loss": null,
  "mate_against": true,
  "low_confidence": false
}
```

### Local response

HTTP 200 returns a structured coaching plan. An unconfigured service returns the following deterministic result for that input.

```json
{
  "played": "g2g4",
  "alternative": "e2e4",
  "reply": "d8h4",
  "style": "direct",
  "tip": "safety",
  "source": "local"
}
```

Levels are `beginner` and `intermediate`. Styles are `direct` and `guided`. Tips are `safety`, `candidates`, `forcing` and `replay`. Source is `local`, `gemini` or `ollama`. Alternative and reply may be null. Loss is a nonnegative integer in centipawns or null for mate scores. Invalid requests return 422 from FastAPI. The API validates the contract and trusts the local browser for position legality. It receives no FEN, PGN, identities or ratings.

Each API process allows two concurrent provider calls and 20 starts per rolling minute. A 128-entry least-recently-used cache keeps successful plans for ten minutes by complete request. Budget exhaustion, provider error and validation failure return local plans. The provider deadline is four seconds. The Next.js proxy caps bodies at 2048 characters, maps upstream failures to 503 and times out after five seconds. The browser stops waiting after six seconds.

## Local profile

Run [the migration](../development/setup.md#local-profile) first. The loopback API has no accounts or authentication.

- `POST /profile/games` accepts a [Game](../../apps/api/app/records.py) with a UUID, starting FEN, result, reason, player color, mode, imported ply count and 1–4096 analyzed moves. Each ply includes SAN, UCI, moved piece, phase, grade, confidence, nullable centipawn loss, win chance change, alternative and motifs. Optional fields include pre-move remaining_ms, adjustment, reply settings and game-level ratings. See /docs for the full schema. The API checks types, bounds, turn order and event ownership. It trusts local chess core and Stockfish for legality and analysis.
- An insert or identical retry returns 204. Conflicting content under the same UUID returns 409. Invalid records return 422. Unavailable storage returns 503.
- `GET /profile` returns counts, ratings, progress windows, phase, piece, clock and recurring tactics under the [evidence rules](../algorithms/player-rating.md#local-player-history).
- `GET /profile/export` returns version 1 JSON containing the profile and ordered games with UTC save times.
- `DELETE /profile` clears all saved games and returns 204.

Next.js maps POST, GET and DELETE at `/api/profile` to save, export and clear respectively. It requires the `X-ChessMind: profile` header, accepts only loopback hosts and HTTP loopback upstreams, rejects redirects and limits POST to four million characters. Upstream timeout is five seconds. Browser timeout is eight seconds.

### Dashboard compatibility

The dashboard uses the existing version 1 export. Game records accept an optional `personality` of `Balanced`, `Precise` or `Varied`. Older snapshots load with a null personality. The JSON column requires no new migration. Refresh the dashboard after saving or deleting games in another tab. Closing the tab clears the in-memory review.

## Calling the services

Start with the [local setup](../development/setup.md#local-profile). Use `http://127.0.0.1:8000` for FastAPI and `http://127.0.0.1:3000` for the web routes. Set `Content-Type: application/json` for requests with bodies. All profile routes require a loopback Host. The web proxy also checks the profile header. Neither check authenticates a user. Any local client with access to the API can read or clear the entire profile.

| FastAPI             | Web equivalent      | Success        |
| ------------------- | ------------------- | -------------- |
| GET /health         | /status page        | 200 liveness   |
| POST /inference     | POST /api/inference | 200 prediction |
| POST /coaching      | POST /api/coaching  | 200 plan       |
| POST /profile/games | POST /api/profile   | 204 empty      |
| GET /profile        | Direct API only     | 200 summary    |
| GET /profile/export | GET /api/profile    | 200 export     |
| DELETE /profile     | DELETE /api/profile | 204 empty      |

For read-only inspection, try these requests.

```sh
curl -fsS http://127.0.0.1:8000/health
curl -fsS http://127.0.0.1:8000/profile
curl -fsS -H 'X-ChessMind: profile' http://127.0.0.1:3000/api/profile
```

### Save example

This synthetic contract fixture starts one move before checkmate. POST it only to a disposable database. Supply a fresh lowercase UUID for another game. A retry must preserve every field.

```json
{
  "game_id": "8f83efa8-2af0-4ccb-9798-e59071513fac",
  "player": "b",
  "mode": "local",
  "starting_fen": "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2",
  "imported": 0,
  "result": "0-1",
  "reason": "Checkmate",
  "moves": [
    {
      "color": "b",
      "piece": "q",
      "san": "Qh4#",
      "uci": "d8h4",
      "phase": "opening",
      "analysis": {
        "grade": "Best",
        "confidence": "Full depth",
        "cp": null,
        "change": 0,
        "alternative": null,
        "motifs": ["Checkmate"],
        "reply_motifs": []
      }
    }
  ]
}
```

### Summary example

After that single save in an empty database, GET /profile returns the following summary. Null rates mean insufficient evidence. Export wraps this object under `profile` alongside `version: 1` and a `games` array. Each entry has an ISO 8601 UTC `saved_at` and a validated `game` including defaulted optional fields. There is no pagination or JSON restore endpoint.

```json
{
  "saved_games": 1,
  "overall": {
    "games": 1,
    "moves": 1,
    "errors": 0,
    "error_rate": null,
    "recurring": null
  },
  "ratings": [],
  "progress": [],
  "recurring_tactics": {},
  "phase": {
    "opening": {
      "games": 1,
      "moves": 1,
      "errors": 0,
      "error_rate": null,
      "recurring": null
    }
  },
  "piece": {
    "q": {
      "games": 1,
      "moves": 1,
      "errors": 0,
      "error_rate": null,
      "recurring": null
    }
  },
  "clock": {}
}
```

### Errors and recovery

FastAPI uses JSON with a `detail` field, for example `{"detail":"Invalid game"}`. The web proxies can return empty error bodies. Check status first.

| Status | Meaning and next action                                                                                                                                                                                     |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 403    | Check the profile Host and web header. Keep both services on loopback.                                                                                                                                      |
| 409    | A different game already uses that ID. Inspect the export before retrying.                                                                                                                                  |
| 413    | Web body limit exceeded. Limits count JavaScript string units after decoding.                                                                                                                               |
| 415    | Coaching proxy requires application/json.                                                                                                                                                                   |
| 422    | Check fields against OpenAPI. FastAPI returns Invalid opening, Invalid coaching facts or Invalid game.                                                                                                      |
| 503    | Check process availability, model integrity or database migration and write access. Coaching and inference proxies also map upstream validation errors to 503. The profile proxy preserves upstream errors. |

Provider failure can still return 200 with `source: "local"`. A Local label alone cannot tell whether a cloud request was attempted. Use local mode on the API to keep coaching facts on the machine.
