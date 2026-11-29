from pydantic import BaseModel


class Location(BaseModel):
    name: str
    region: str | None
    country: str | None
    latitude: float
    longitude: float
    timezone: str | None


class LocationSearchResponse(BaseModel):
    query: str
    results: list[Location]
    source: str = "Open-Meteo Geocoding API"
