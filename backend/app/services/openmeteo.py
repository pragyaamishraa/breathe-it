"""The only module that talks to Open-Meteo."""

import asyncio
import logging
from itertools import pairwise
from typing import Any

import httpx
from pydantic import BaseModel, ValidationError, model_validator

from app.core.errors import AppError

logger = logging.getLogger(__name__)

AIR_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
TIMEOUT = httpx.Timeout(8.0, connect=4.0)
RETRY_DELAY_SECONDS = 0.3

# our name -> Open-Meteo name. Ammonia is only provided for Europe.
POLLUTANT_FIELDS = {
    "pm2_5": "pm2_5",
    "pm10": "pm10",
    "no2": "nitrogen_dioxide",
    "so2": "sulphur_dioxide",
    "o3": "ozone",
    "co": "carbon_monoxide",
    "nh3": "ammonia",
}


class AirPayload(BaseModel):
    latitude: float
    longitude: float
    utc_offset_seconds: int
    timezone: str
    hourly_units: dict[str, str]
    hourly: dict[str, list[float | None]]

    @model_validator(mode="after")
    def check_series(self) -> "AirPayload":
        times = self.hourly.get("time")
        if not times or any(t is None for t in times):
            raise ValueError("missing timestamps")
        if any(len(series) != len(times) for series in self.hourly.values()):
            raise ValueError("series lengths differ")
        if any(b - a != 3600 for a, b in pairwise([t for t in times if t is not None])):
            raise ValueError("timestamps are not hourly")
        return self


class GeocodingItem(BaseModel):
    name: str
    latitude: float
    longitude: float
    admin1: str | None = None
    country: str | None = None
    timezone: str | None = None


class GeocodingPayload(BaseModel):
    results: list[GeocodingItem] = []


def _invalid() -> AppError:
    return AppError("upstream_invalid", "The data provider sent an unexpected reply.", 502)


class OpenMeteoClient:
    def __init__(self, http: httpx.AsyncClient) -> None:
        self._http = http

    async def _get(self, url: str, params: dict[str, Any]) -> Any:
        """GET with one retry for timeouts, network errors and 5xx."""
        error = AppError("upstream_unavailable", "The data provider is unavailable.", 502)
        for attempt in range(2):
            if attempt:
                await asyncio.sleep(RETRY_DELAY_SECONDS)
            try:
                response = await self._http.get(url, params=params, timeout=TIMEOUT)
            except httpx.TimeoutException:
                error = AppError("upstream_timeout", "The data provider took too long.", 504)
                continue
            except httpx.HTTPError as exc:
                logger.warning("Open-Meteo request failed: %s", type(exc).__name__)
                continue
            if response.status_code == 429:
                retry_after = response.headers.get("Retry-After")
                headers = {"Retry-After": retry_after} if retry_after else None
                raise AppError("upstream_rate_limited", "The data provider is busy.", 503, headers)
            if response.status_code >= 500:
                continue
            if response.status_code != 200:
                logger.warning("Open-Meteo rejected a request: %s", response.status_code)
                raise error
            try:
                return response.json()
            except ValueError:
                raise _invalid() from None
        raise error

    async def air_quality(self, latitude: float, longitude: float) -> AirPayload:
        data = await self._get(
            AIR_URL,
            {
                "latitude": latitude,
                "longitude": longitude,
                "hourly": ",".join([*POLLUTANT_FIELDS.values(), "us_aqi"]),
                "past_days": 1,  # needed for the 24-hour averages
                "forecast_days": 5,
                "timezone": "auto",
                "timeformat": "unixtime",
            },
        )
        try:
            return AirPayload.model_validate(data)
        except ValidationError:
            raise _invalid() from None

    async def geocode(self, name: str) -> GeocodingPayload:
        data = await self._get(
            GEOCODING_URL, {"name": name, "count": 8, "language": "en", "format": "json"}
        )
        try:
            return GeocodingPayload.model_validate(data)
        except ValidationError:
            raise _invalid() from None
