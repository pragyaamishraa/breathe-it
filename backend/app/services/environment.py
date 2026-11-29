"""Turn an Open-Meteo payload into clean hourly series. Missing stays None."""

import math
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from app.core.errors import AppError
from app.services.openmeteo import POLLUTANT_FIELDS, AirPayload
from app.standards import cpcb

# factor to convert a provider unit into the unit our rules use
_FACTORS = {
    ("µg/m³", "µg/m³"): 1.0,
    ("μg/m³", "µg/m³"): 1.0,
    ("µg/m³", "mg/m³"): 0.001,
    ("μg/m³", "mg/m³"): 0.001,
}


@dataclass(frozen=True)
class HourlySeries:
    latitude: float
    longitude: float
    timezone: str
    times: list[datetime]  # aware, local offset, one per hour
    pollutants: dict[str, list[float | None]]  # CO in mg/m3, others ug/m3
    us_aqi: list[float | None]

    def index_at(self, moment: datetime) -> int:
        """Latest hour that is not after `moment`."""
        past = [i for i, t in enumerate(self.times) if t <= moment]
        if not past or moment - self.times[past[-1]] >= timedelta(hours=1):
            raise AppError("no_data", "There is no data for the current hour.", 502)
        return past[-1]


def _clean(value: float | None, factor: float = 1.0) -> float | None:
    if value is None or not math.isfinite(value) or value < 0:
        return None
    return value * factor


def normalise(payload: AirPayload) -> HourlySeries:
    offset = timezone(timedelta(seconds=payload.utc_offset_seconds))
    times = [datetime.fromtimestamp(t, offset) for t in payload.hourly["time"] if t is not None]
    empty: list[float | None] = [None] * len(times)
    pollutants = {}
    for name, field in POLLUTANT_FIELDS.items():
        raw = payload.hourly.get(field)
        factor = _FACTORS.get((payload.hourly_units.get(field, ""), cpcb.RULES[name].unit))
        # an unknown unit is treated as missing rather than guessed
        pollutants[name] = (
            empty if raw is None or factor is None else [_clean(v, factor) for v in raw]
        )
    return HourlySeries(
        latitude=payload.latitude,
        longitude=payload.longitude,
        timezone=payload.timezone,
        times=times,
        pollutants=pollutants,
        us_aqi=[_clean(v) for v in payload.hourly.get("us_aqi", empty)],
    )
