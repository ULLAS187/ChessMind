import asyncio

from httpx import ASGITransport, AsyncClient

from app.main import app


def test_liveness_contract() -> None:
    async def check() -> None:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            response = await client.get("/health")
            assert response.status_code == 200
            assert response.json() == {"service": "chessmind-api", "status": "ok"}
            assert (await client.post("/health")).status_code == 405

    asyncio.run(check())
