from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

Color = Literal["w", "b"]
Uci = Annotated[str, Field(pattern=r"^[a-h][1-8][a-h][1-8][qrbn]?$")]
Target = Annotated[float, Field(ge=0, le=20)]
Fraction = Annotated[float, Field(ge=0, le=1)]
Motif = Literal[
    "Check", "Double check", "Checkmate", "En passant", "Promotion", "Knight fork"
]


class Record(BaseModel):
    model_config = ConfigDict(
        extra="forbid", strict=True, allow_inf_nan=False, str_max_length=256
    )


class Prediction(Record):
    rating: float = Field(ge=0, le=5000)
    confidence: Fraction
    model_version: str
    radius: float = Field(ge=0)


class Adjustment(Record):
    previous: Target
    target: Target
    performance: Fraction | None
    confidence: Fraction
    reason: str


class Reply(Record):
    target: Target
    skill: int = Field(ge=0, le=20)
    depth: int = Field(ge=1)
    searchedDepth: int = Field(ge=1)
    multiPV: int = Field(ge=1)
    moveTimeMs: int = Field(gt=0)
    reason: str


class Analysis(Record):
    grade: Literal[
        "Forced",
        "Best",
        "Winning",
        "Good",
        "Inaccuracy",
        "Mistake",
        "Blunder",
        "Missed mate",
        "Facing mate",
        "Escaped mate",
    ]
    confidence: Literal["Low", "Moderate", "Full depth"]
    cp: int | None = Field(ge=0)
    change: float = Field(ge=-100, le=100)
    alternative: Uci | None
    motifs: list[Motif] = Field(max_length=6)
    reply_motifs: list[Motif] = Field(max_length=6)


class Move(Record):
    color: Color
    piece: Literal["p", "n", "b", "r", "q", "k"]
    phase: Literal["opening", "middlegame", "endgame"]
    san: str = Field(min_length=1, max_length=16)
    uci: Uci
    remaining_ms: int | None = Field(default=None, ge=0)
    analysis: Analysis
    adjustment: Adjustment | None = None
    reply: Reply | None = None


class Game(Record):
    game_id: str = Field(pattern=r"^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$")
    player: Color
    mode: Literal["local", "fixed", "adaptive"]
    personality: Literal["Balanced", "Precise", "Varied"] | None = None
    result: Literal["1-0", "0-1", "1/2-1/2"]
    reason: str
    starting_fen: str = Field(min_length=1)
    imported: int = Field(ge=0)
    prior: int | None = Field(default=None, ge=100, le=4000)
    prediction: Prediction | None = None
    moves: list[Move] = Field(min_length=1, max_length=4096)

    @model_validator(mode="after")
    def check_history(self) -> Self:
        fields = self.starting_fen.split()
        if len(fields) != 6 or self.imported > len(self.moves):
            raise ValueError("Invalid game")
        turn = fields[1]
        for index, move in enumerate(self.moves):
            adaptive = self.mode == "adaptive" and index >= self.imported
            if (
                move.color != turn
                or (move.adjustment and (not adaptive or turn != self.player))
                or (move.reply and (not adaptive or turn == self.player))
            ):
                raise ValueError("Invalid ply")
            turn = "b" if turn == "w" else "w"
        return self
