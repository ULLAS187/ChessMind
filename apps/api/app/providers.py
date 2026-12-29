"""Server-only structured output adapters."""

import os
import re
from typing import Literal

import httpx

from .coaching import Facts, Plan, Provider


def prompt(facts: Facts) -> str:
    return (
        "Coach the mover at the given level. Copy played, alternative and reply "
        "exactly, including nulls. Choose style guided to ask the student to find the idea first, "
        "or direct to explain the engine comparison immediately. Alternative belongs to the position before the "
        "move. Reply is the engine line after it. Pick the most useful practice tip: "
        "safety (king safety), candidates (compare plans), forcing (scan checks and "
        "captures), replay (visualize the next turn). Favor simple practice for "
        "beginners. Avoid overinterpreting low confidence. Return only JSON. "
        + facts.model_dump_json()
    )


class Gemini:
    name: Literal["gemini"] = "gemini"

    def __init__(self, key: str, model: str) -> None:
        self.key = key
        self.model = model

    async def generate(self, facts: Facts) -> str:
        async with httpx.AsyncClient(trust_env=False) as client:
            response = await client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent",
                headers={"x-goog-api-key": self.key},
                json={
                    "contents": [{"parts": [{"text": prompt(facts)}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "responseJsonSchema": Plan.model_json_schema(),
                        "maxOutputTokens": 1024,
                    },
                },
            )
            response.raise_for_status()
            candidate = response.json()["candidates"][0]
            if candidate["finishReason"] != "STOP":
                raise ValueError("Incomplete response")
            text: str = candidate["content"]["parts"][-1]["text"]
            return text


class Ollama:
    name: Literal["ollama"] = "ollama"

    def __init__(self, model: str) -> None:
        self.model = model

    async def generate(self, facts: Facts) -> str:
        async with httpx.AsyncClient(trust_env=False) as client:
            response = await client.post(
                "http://127.0.0.1:11434/api/chat",
                json={
                    "model": self.model,
                    "messages": [{"role": "user", "content": prompt(facts)}],
                    "stream": False,
                    "format": Plan.model_json_schema(),
                    "options": {"temperature": 0, "num_predict": 256},
                },
            )
            response.raise_for_status()
            result = response.json()
            if not result["done"] or result.get("done_reason") == "length":
                raise ValueError("Incomplete response")
            text: str = result["message"]["content"]
            return text


def configured() -> Provider | None:
    name = os.getenv("CHESSMIND_COACH")
    model = os.getenv("CHESSMIND_COACH_MODEL", "")
    key = os.getenv("GEMINI_API_KEY")
    if name == "gemini" and key and re.fullmatch(r"[A-Za-z0-9._-]+", model):
        return Gemini(key, model)
    if name == "ollama" and model:
        return Ollama(model)
    return None
