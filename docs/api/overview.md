# Local API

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

HTTP 200 includes `model_version` (`linear-v1-d8f20d616113`), `rating` (about 1612), nominal 90% interval `radius` (353 points), `confidence` (0.294) and `latency_ms` for artifact loading, verification and prediction. The API accepts no player IDs, PGN or rating. Unknown fields, inconsistent rates, invalid numbers or incompatible schemas return 422. Missing or invalid artifacts and invalid predictions return 503.

Next.js forwards `POST /api/inference` to the configured API with a 1500 ms timeout. It rejects bodies over 2048 characters with 413 and maps upstream failures to 503. The browser independently measures total time including opening analysis. No prediction is persisted.
