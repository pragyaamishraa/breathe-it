from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import httpx
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.errors import register_error_handlers
from app.core.rate_limit import RateLimiter, limit_requests
from app.core.security import add_security_headers
from app.routers import air, assistant, health, locations
from app.services.air import AirService
from app.services.gemini import GeminiService
from app.services.locations import LocationService
from app.services.openmeteo import OpenMeteoClient

API_PREFIX = "/api/v1"


def create_app(
    transport: httpx.AsyncBaseTransport | None = None, gemini_client: Any | None = None
) -> FastAPI:
    """`transport` and `gemini_client` let tests replace the network."""
    settings = get_settings()
    http = httpx.AsyncClient(transport=transport)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        yield
        await http.aclose()

    app = FastAPI(title="Breathe it API", version="0.3.0", lifespan=lifespan)
    client = OpenMeteoClient(http)
    app.state.settings = settings
    app.state.air = AirService(client)
    app.state.locations = LocationService(client)
    app.state.limiter = RateLimiter(
        settings.rate_limit_per_minute, settings.rate_limit_total_per_minute
    )
    app.state.gemini = GeminiService(settings, gemini_client)
    app.state.chat_limiter = RateLimiter(
        settings.chat_limit_per_minute, settings.chat_limit_total_per_minute
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    register_error_handlers(app)
    add_security_headers(app)
    # /health for the hosting platform, /api/v1/health for the frontend
    app.include_router(health.router)
    app.include_router(health.router, prefix=API_PREFIX)
    for router in (locations.router, air.router):
        app.include_router(router, prefix=API_PREFIX, dependencies=[Depends(limit_requests)])
    # sets its own, stricter limits
    app.include_router(assistant.router, prefix=API_PREFIX)
    return app


app = create_app()
