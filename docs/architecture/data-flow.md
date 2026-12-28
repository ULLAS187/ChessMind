# Data flow

## Current request

```mermaid
sequenceDiagram
    participant Browser
    participant Web as Next.js
    participant API as FastAPI
    Browser->>Web: Open page or refresh status
    Web->>API: GET /health
    alt Valid success within two seconds
        API-->>Web: service and status
        Web-->>Browser: Both online
    else Invalid reply, error or timeout
        Web-->>Browser: API unavailable and recovery instructions
    end
```

No player data is collected. The theme follows the system unless toggled for the current page.

## Future game loop

```mermaid
flowchart LR
    UI --> Core[Chess core]
    Core --> Worker[UCI worker]
    Worker --> Eval[Move evaluation]
    Eval --> Controller[Adaptive controller]
    Eval --> Features --> Inference
    Inference -. estimate .-> Controller
    Worker --> Candidates --> Controller
    Controller --> Core
    Core --> UI
    Eval --> Coaching --> Validation --> UI
    Eval --> History --> Profile
    Profile --> Controller
    Profile --> Coaching
    Profile --> Review
```

Validate every move at the core boundary. Tie asynchronous results to game and position identifiers. Keep optional inference and coaching bounded by timeouts. Default to local private storage when history arrives.
