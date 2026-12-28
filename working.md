flowchart TD
    A[Player makes a move] --> B[Stockfish analysis]
    B --> C[Calculate move quality]
    C --> D[Update performance history]
    D --> E[Estimate current skill]
    E --> F{Performance trend}

    F -->|Consistently strong| G[Increase difficulty]
    F -->|Consistently weak| H[Reduce difficulty]
    F -->|Stable| I[Maintain difficulty]

    G --> J[Apply smoothing and limits]
    H --> J
    I --> J

    J --> K[Generate candidate moves]
    K --> L[Select appropriate response]
    L --> M[Play opponent move]

    C --> N[Generate coaching feedback]
    N --> O[Display explanation]