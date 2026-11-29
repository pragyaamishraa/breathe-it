"""Fetch (cached) and shape air-quality responses."""

from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from typing import Literal

from app.core.cache import AsyncTTLCache, Cached
from app.schemas import air as schemas
from app.services import aqi
from app.services.environment import HourlySeries, normalise
from app.services.openmeteo import OpenMeteoClient
from app.standards import cpcb, us_aqi

AIR_TTL = 15 * 60
MAX_STALE = 3 * 60 * 60
TREND_THRESHOLD_PERCENT = 10


def utc_now() -> datetime:
    return datetime.now(UTC)


def _round(value: float | None, decimals: int = 1) -> float | None:
    return None if value is None else aqi.round_half_up(value, decimals)


def _int(value: float | None) -> int | None:
    return None if value is None else int(aqi.round_half_up(value))


def _mean(values: Sequence[float]) -> float:
    return sum(values) / len(values)


def _meta(entry: Cached[HourlySeries]) -> schemas.Meta:
    series = entry.value
    return schemas.Meta(
        fetched_at=datetime.fromtimestamp(entry.stored_at, UTC),
        stale=entry.stale,
        timezone=series.timezone,
        latitude=series.latitude,
        longitude=series.longitude,
    )


def build_current(entry: Cached[HourlySeries], now: datetime) -> schemas.CurrentAir:
    series = entry.value
    i = series.index_at(now)
    result = aqi.estimate(series.pollutants, i)

    pollutants = []
    for name, rule in cpcb.RULES.items():
        sub = result.sub_indices[name]
        # skip ammonia where the provider has no coverage at all
        if name == "nh3" and not any(v is not None for v in series.pollutants[name]):
            continue
        decimals = max(rule.decimals, 1) + (1 if name == "co" else 0)
        pollutants.append(
            schemas.Pollutant(
                id=name,
                unit=rule.unit,
                concentration=_round(series.pollutants[name][i], decimals),
                average=sub.average,
                averaging_hours=rule.averaging_hours,
                valid_hours=sub.valid_hours,
                required_hours=rule.required_hours,
                sub_index=sub.value,
            )
        )

    dominant = result.sub_indices.get(result.dominant or "")
    us = _int(series.us_aqi[i])
    return schemas.CurrentAir(
        meta=_meta(entry),
        valid_at=series.times[i],
        indian_aqi=schemas.IndianAqi(
            standard=cpcb.STANDARD_ID,
            label=cpcb.STANDARD_LABEL,
            value=result.value,
            category=result.category,
            status="insufficient_data" if result.value is None else "ok",
            reason=result.reason,
            dominant_pollutant=result.dominant,
            extrapolated=bool(dominant and dominant.extrapolated),
        ),
        us_aqi=schemas.Aqi(
            standard=us_aqi.STANDARD_ID,
            label=us_aqi.STANDARD_LABEL,
            value=us,
            category=None if us is None else us_aqi.category(us),
            status="insufficient_data" if us is None else "ok",
            reason="The data provider has no US AQI for this hour." if us is None else None,
        ),
        pollutants=pollutants,
    )


def _trend(series: HourlySeries, i: int) -> schemas.Trend:
    pm = series.pollutants["pm2_5"]
    before = [v for v in pm[max(0, i - 23) : i + 1] if v is not None]
    after = [v for v in pm[i + 1 : i + 25] if v is not None]
    if len(before) < 16 or len(after) < 16 or _mean(before) == 0:
        return schemas.Trend(direction="unknown", change_percent=None)
    change = (_mean(after) - _mean(before)) / _mean(before) * 100
    direction: Literal["improving", "worsening", "steady"]
    if abs(change) < TREND_THRESHOLD_PERCENT:
        direction = "steady"
    else:
        direction = "worsening" if change > 0 else "improving"
    return schemas.Trend(direction=direction, change_percent=_round(change))


def build_forecast(entry: Cached[HourlySeries], now: datetime, days: int) -> schemas.ForecastAir:
    series = entry.value
    start = series.index_at(now)
    last_date = series.times[start].date() + timedelta(days=days - 1)

    hourly = []
    for i in range(start, len(series.times)):
        time = series.times[i]
        if time.date() > last_date:
            break
        values = {name: series.pollutants[name][i] for name in series.pollutants}
        # hours past the end of the model run carry no data at all
        if series.us_aqi[i] is None and all(v is None for v in values.values()):
            continue
        hourly.append(
            schemas.ForecastHour(
                time=time,
                kind="modelled" if i == start else "forecast",
                indian_aqi=aqi.estimate(series.pollutants, i).value,
                us_aqi=_int(series.us_aqi[i]),
                pollutants={k: _round(v, 3 if k == "co" else 1) for k, v in values.items()},
            )
        )

    daily = []
    for day in sorted({h.time.date() for h in hourly}):
        hours = [h for h in hourly if h.time.date() == day]
        indian = [h.indian_aqi for h in hours if h.indian_aqi is not None]
        us = [h.us_aqi for h in hours if h.us_aqi is not None]
        daily.append(
            schemas.DaySummary(
                date=day,
                hours=len(hours),
                indian_aqi_average=_int(_mean(indian)) if indian else None,
                indian_aqi_peak=max(indian, default=None),
                us_aqi_peak=max(us, default=None),
            )
        )

    return schemas.ForecastAir(
        meta=_meta(entry),
        indian_aqi_label=cpcb.STANDARD_LABEL,
        us_aqi_label=us_aqi.STANDARD_LABEL,
        units={name: rule.unit for name, rule in cpcb.RULES.items()},
        hourly=hourly,
        daily=daily,
        trend=_trend(series, start),
    )


class AirService:
    def __init__(self, client: OpenMeteoClient) -> None:
        self._client = client
        # A failed cold load otherwise makes each browser retry hit Open-Meteo again.
        self._cache: AsyncTTLCache[HourlySeries] = AsyncTTLCache(AIR_TTL, MAX_STALE, failure_ttl=60)

    async def _series(self, latitude: float, longitude: float) -> Cached[HourlySeries]:
        # 2 decimals is about 1 km, far finer than the model grid
        key = (round(latitude, 2), round(longitude, 2))

        async def load() -> HourlySeries:
            return normalise(await self._client.air_quality(*key))

        return await self._cache.get(key, load)

    async def current(self, latitude: float, longitude: float) -> schemas.CurrentAir:
        return build_current(await self._series(latitude, longitude), utc_now())

    async def forecast(self, latitude: float, longitude: float, days: int) -> schemas.ForecastAir:
        return build_forecast(await self._series(latitude, longitude), utc_now(), days)
