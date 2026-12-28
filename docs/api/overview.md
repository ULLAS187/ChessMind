# Local API

`GET /health` returns HTTP 200 and JSON when the ChessMind API process responds.

```json
{ "service": "chessmind-api", "status": "ok" }
```

This unauthenticated, read-only endpoint accepts no required inputs. POST returns 405. It checks process liveness only. The Next.js caller bypasses caching, rejects redirects and checks the service identifier and status. An unsuccessful response, invalid body or two-second timeout produces the unavailable state. The web row indicates that Next.js rendered the current page.

Inspect [OpenAPI](http://127.0.0.1:8000/openapi.json) or [Swagger UI](http://127.0.0.1:8000/docs) while running locally.
