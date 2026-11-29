"""Open-Meteo is always mocked. All numbers here are synthetic test fixtures."""

from datetime import datetime, timedelta, timezone

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.main import create_app
from app.services import air as air_service
from app.services import openmeteo

IST = timezone(timedelta(hours=5, minutes=30))
START = datetime(2026, 1, 9, 0, 0, tzinfo=IST)  # yesterday, relative to NOW
NOW = datetime(2026, 1, 10, 12, 20, tzinfo=IST)
HOURS = 6 * 24

# provider units (CO in ug/m3)
LEVELS = {
    "pm2_5": 75.0,
    "pm10": 80.0,
    "nitrogen_dioxide": 20.0,
    "sulphur_dioxide": 10.0,
    "ozone": 40.0,
    "carbon_monoxide": 1500.0,
    "ammonia": None,
    "us_aqi": 160.0,
}


def air_payload(**overrides) -> dict:
    levels = {**LEVELS, **overrides}
    hourly = {k: v if isinstance(v, list) else [v] * HOURS for k, v in levels.items()}
    hourly["time"] = [int(START.timestamp()) + 3600 * i for i in range(HOURS)]
    return {
        "latitude": 26.8,
        "longitude": 80.8,
        "utc_offset_seconds": 19800,
        "timezone": "Asia/Kolkata",
        "hourly_units": {k: "μg/m³" for k in LEVELS if k != "us_aqi"},
        "hourly": hourly,
    }


class FakeOpenMeteo:
    def __init__(self) -> None:
        self.calls: list[httpx.Request] = []
        self.air = air_payload()
        self.geocoding: dict = {
            "results": [
                {
                    "name": "Lucknow",
                    "admin1": "Uttar Pradesh",
                    "country": "India",
                    "latitude": 26.85,
                    "longitude": 80.92,
                    "timezone": "Asia/Kolkata",
                }
            ]
        }
        self.failure = None  # callable(request) -> response or raises

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.calls.append(request)
        if self.failure and (response := self.failure(request)) is not None:
            return response
        is_geo = request.url.host.startswith("geocoding")
        return httpx.Response(200, json=self.geocoding if is_geo else self.air)


@pytest.fixture(autouse=True)
def frozen_time(monkeypatch):
    monkeypatch.setattr(air_service, "utc_now", lambda: NOW)
    monkeypatch.setattr(openmeteo, "RETRY_DELAY_SECONDS", 0)


@pytest.fixture(autouse=True)
def isolated_settings(monkeypatch):
    """Tests must never pick up a real key from a developer's .env."""
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("GEMINI_MODEL", "")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def upstream() -> FakeOpenMeteo:
    return FakeOpenMeteo()


@pytest.fixture
def client(upstream):
    with TestClient(create_app(httpx.MockTransport(upstream))) as test_client:
        yield test_client
