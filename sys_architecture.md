flowchart TD
    A[Player] --> B[Next.js Frontend]
    B --> C[Chess Core]
    C --> D[Stockfish Worker]
    D --> E[Move Evaluation]

    E --> F[Feature Extraction]
    F --> G[FastAPI ML Service]
    G --> H[Skill Estimation]

    H --> I[Adaptive Controller]
    E --> I
    I --> J[Opponent Move Selection]
    J --> B

    E --> K[AI Coaching Service]
    K --> L[Gemini or Ollama]
    L --> M[Validated Feedback]
    M --> B

    F --> N[(Player Database)]
    N --> O[Player Profiler]
    O --> I
    O --> K
    O --> P[Training Dashboard]