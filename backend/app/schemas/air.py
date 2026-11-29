from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

Kind = Literal["modelled", "forecast"]

SOURCE = "Open-Meteo Air Quality API (CAMS)"
DISCLAIMER = (
    "Modelled estimate, not a monitoring-station reading or an official CPCB AQI. "
    "Hourly values may be interpolated from coarser model output."
)


class Meta(BaseModel):
    source: str = SOURCE
    disclaimer: str = DISCLAIMER
    fetched_at: datetime
    stale: bool
    timezone: str
    # centre of the model grid cell actually used
    latitude: float
    longitude: float


class Aqi(BaseModel):
    standard: str
    label: str
    value: int | None
    category: str | None
    status: Literal["ok", "insufficient_data"]
    reason: str | None = None


class IndianAqi(Aqi):
    dominant_pollutant: str | None = None
    extrapolated: bool = False


class Pollutant(BaseModel):
    id: str
    unit: str
    concentration: float | None = Field(description="Value for this hour")
    average: float | None = Field(description="Average used for the sub-index")
    averaging_hours: int
    valid_hours: int
    required_hours: int
    sub_index: int | None


class CurrentAir(BaseModel):
    meta: Meta
    kind: Kind = "modelled"
    valid_at: datetime
    indian_aqi: IndianAqi
    us_aqi: Aqi
    pollutants: list[Pollutant]


class ForecastHour(BaseModel):
    time: datetime
    kind: Kind
    indian_aqi: int | None
    us_aqi: int | None
    # hourly concentrations; CO in mg/m3, others ug/m3
    pollutants: dict[str, float | None]


class DaySummary(BaseModel):
    date: date
    hours: int
    indian_aqi_average: int | None
    indian_aqi_peak: int | None
    us_aqi_peak: int | None


class Trend(BaseModel):
    direction: Literal["improving", "worsening", "steady", "unknown"]
    basis: str = "Mean PM2.5 of the next 24 hours compared with the previous 24 hours"
    change_percent: float | None


class ForecastAir(BaseModel):
    meta: Meta
    indian_aqi_label: str
    us_aqi_label: str
    units: dict[str, str]
    hourly: list[ForecastHour]
    daily: list[DaySummary]
    trend: Trend


class Coordinates(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-180, le=180, allow_inf_nan=False)


class CompareRequest(BaseModel):
    locations: list[Coordinates] = Field(min_length=2, max_length=4)


class ErrorDetail(BaseModel):
    code: str
    message: str


class CompareResult(BaseModel):
    name: str
    data: CurrentAir | None = None
    error: ErrorDetail | None = None


class CompareResponse(BaseModel):
    results: list[CompareResult]
