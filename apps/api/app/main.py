from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from . import inference, providers
from .coaching import Coach, Facts, Feedback

app = FastAPI(title="ChessMind API", version="0.1.0")
coach = Coach(providers.configured())


@app.post("/coaching")
async def coaching(facts: Facts) -> Feedback:
    return await coach.explain(facts)


class Health(BaseModel):
    service: Literal["chessmind-api"]
    status: Literal["ok"]


@app.get("/health")
def health() -> Health:
    """Report process liveness without accessing external services."""
    return Health(service="chessmind-api", status="ok")


@app.post("/inference")
def infer(opening: inference.Opening) -> inference.Prediction:
    try:
        return inference.predict(opening, inference.MODEL)
    except (
        OSError,
        ValueError,
        TypeError,
        KeyError,
        AttributeError,
        ArithmeticError,
    ) as exc:
        raise HTTPException(503, "Opening model unavailable") from exc


@app.exception_handler(RequestValidationError)
async def validation_error(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    # Echoing overflowing floats in the default error response breaks JSON encoding.
    if request.url.path == "/coaching":
        return JSONResponse(
            status_code=422, content={"detail": "Invalid coaching facts"}
        )
    if request.url.path == "/inference":
        return JSONResponse(status_code=422, content={"detail": "Invalid opening"})
    return await request_validation_exception_handler(request, exc)
