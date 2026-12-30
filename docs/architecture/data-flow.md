# Data flow

## Local play at /

```mermaid
flowchart LR
    Input[Pointer or keyboard] --> Board
    Board -->|Promotion choice if needed| Store[Per-game Zustand store]
    Import[PGN or FEN] -->|Validate separate game| Core[Chess core]
    Store -->|Move or result| Core
    Core -->|Position snapshot| Store
    Store --> Board
    Store --> History
    Core --> Export[PGN download]
```

The game has no backend dependency. Reset and successful import replace the game and clear board selection. Refreshing the page discards unsaved play.

## Service check at /status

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

The status check collects no player data. The theme follows the system unless toggled for the current page.

## Computer turns

```mermaid
sequenceDiagram
    participant Table
    participant Controller
    participant Engine as UCI adapter
    participant Worker as Stockfish WASM
    Table->>Controller: Start computer game
    Controller->>Engine: Initialize
    Engine->>Worker: uci
    Worker-->>Engine: uciok
    Engine->>Worker: ucinewgame and isready
    Worker-->>Engine: readyok
    Controller->>Engine: Search on computer turn
    Engine->>Worker: Options, initial position, moves and go
    Worker-->>Engine: info lines and bestmove
    Engine-->>Controller: Variation list and chosen move
    Controller->>Table: Commit only for matching game, position and legal move
```

Loading and search run independently of board orientation and dialogs. A reset interrupts the worker. Failed searches leave the board intact for retry or local play. The browser can warn before unloading an active game. Export PGN to retain it.

## Move analysis

```mermaid
flowchart LR
    Position[Game snapshot] --> Queue[Analysis queue]
    Queue -->|Unscored ply| Worker[Dedicated Stockfish worker]
    Worker -->|Rank one score and move| Eval[Evaluation package]
    Core[Chess core] -->|Board outcomes and verified moves| Eval
    Eval --> Cache[Scores by ply]
    Cache -->|Current score| Bar[Evaluation bar]
    Cache -->|Adjacent scores| Report[Move grade and details]
    Report --> History[History and alternative diagram]
```

The analysis worker uses the same full-strength settings for both sides. Fixed play uses the chosen skill independently of analysis.

## Adaptive turns

```mermaid
flowchart LR
    Move[Live human move] --> Pending[Pending human plies]
    Report[Analysis report] --> Pending
    Pending -->|In order, once per ply| Estimate[Quality and confidence]
    Estimate --> Target[Bounded target]
    Target --> Search[Playing worker]
    Search --> Lines[Legal lines and draw checks]
    Lines --> Policy[Seeded selection]
    Target --> Policy
    Policy --> Core[Chess core]
    Estimate --> Log[Difficulty history]
    Policy --> Log
```

After 850 ms or an analysis failure the playing worker uses the last available target. Imported moves receive analysis but never enter the estimate. Replacement clears the session and cancels outstanding work. Retry preserves the session and can fill missing reports without counting earlier moves twice.

## Offline rating experiment

1. Read local PGN or PGN.zst records. Check eligibility and isolate both player identities and exact opening prefixes.
2. Send only the opening and target color to Stockfish feature extraction. Store the rating separately from the ordered feature vector.
3. Fit the scaler, baselines and regressors on training rows. Use validation MAE to select a candidate and separate calibration rows for uncertainty.
4. Evaluate on untouched test rows. Save local numeric JSON and an aggregate report with the same model version. Training runs stay isolated.

See the [training protocol](../algorithms/player-rating.md) and [observed results](../../benchmarks/opening-rating.md).

## From move to review

```mermaid
sequenceDiagram
    participant Game as Live game
    participant Coach as Browser coach
    participant Web as Next.js proxy
    participant API as FastAPI
    participant DB as SQLite
    participant Review as Dashboard
    Game->>Coach: Latest player report
    Coach-->>Game: Immediate local explanation
    Coach->>Web: POST /api/coaching
    Web->>API: POST /coaching
    API-->>Web: Local or validated provider plan
    Web-->>Coach: Plan if available
    Coach-->>Game: Update only for current report
    opt Explicit save after result and completed analysis
        Game->>Web: POST /api/profile
        Web->>API: POST /profile/games
        API->>DB: Insert or compare existing UUID
        API-->>Web: 204 on insert or identical retry
        Web-->>Game: Save status
    end
    Review->>Web: GET /api/profile
    Web->>API: GET /profile/export
    API->>DB: Read games in save order
    DB-->>API: Snapshots
    API-->>Web: Version, derived profile and games
    Web-->>Review: Replay and practice locally
```

The coach request runs independently of opponent search and saving. Each new game starts with fresh evidence. Saved history informs the dashboard only. Neither practice attempts nor saved ratings automatically change live difficulty.

## Assisted games

1. A new standard adaptive game with assistance enabled waits for 20 plies. Imported histories and custom positions skip inference.
2. A temporary Stockfish worker replays the opening. It clears state between depth-five searches to match training. Existing play and grading workers continue independently.
3. The browser posts aggregate features to the same-origin proxy. The proxy calls FastAPI. Inference excludes the optional long-term rating.
4. The browser validates the version and numeric ranges. Later human move reports can use the estimate. Earlier decisions remain unchanged.
5. A five-second deadline covers extraction and transport. Failure leaves the heuristic active. Game replacement, completion and unmount cancel pending work. Game identity and abort checks discard late results.

## Move feedback

1. The history panel selects the latest human report. The coach renders verified local feedback immediately.
2. The browser automatically sends the report facts and beginner level through the same-origin coaching proxy.
3. FastAPI checks the schema and cache. Within budget it requests a structured plan from the configured provider. Invalid plans use deterministic defaults.
4. The browser checks role-specific move references and the allowed style and tip before rendering. It never displays raw provider text. Replacing a report or starting a game cancels the pending browser request. An upstream request already sent may finish within its deadline.

## Local profile

After a result and all move reports, **Save game** sends an immutable snapshot through the same-origin profile route. Local players select one side explicitly. Computer games use the assigned human color. A new game or import gets a fresh identifier. Retry keeps the identifier. No profile requests run during normal play.

FastAPI validates the snapshot and writes one transaction. Export reads the saved games in insertion order and derives statistics from that same collection. Confirmed deletion removes the source records together. No separate aggregate cache remains. Profile operations never send data to coaching or inference.

## Review and practice

1. Opening or refreshing the dashboard requests the profile export through the local proxy. Old requests are cancelled on refresh or unmount.
2. The dashboard groups rating sources separately, converts complete error-rate windows into percentages and maps supported recurring patterns to practice advice.
3. Selecting a game validates the line. First, Previous, Next, Last and notation controls choose the displayed position. Every saved ply remains available, including imported prefixes and computer moves.
4. Practice starts immediately before an eligible player mistake. Chess core limits attempts to legal moves. The trainer compares the complete UCI move, including promotion, with the saved alternative. Retry restores the original position. Nothing feeds back into the live controller.
