from __future__ import annotations

import asyncio

import httpx

from backend.app.main import app


class ApiClient:
    def get(self, path: str) -> httpx.Response:
        async def request() -> httpx.Response:
            transport = httpx.ASGITransport(app=app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
                return await client.get(path)

        return asyncio.run(request())


client = ApiClient()
