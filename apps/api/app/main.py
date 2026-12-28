from typing import Literal

from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="ChessMind API", version="0.1.0")


class Health(BaseModel):
    service: Literal["chessmind-api"]
    status: Literal["ok"]


@app.get("/health")
def health() -> Health:
    """Report process liveness without accessing external services."""
    return Health(service="chessmind-api", status="ok")
