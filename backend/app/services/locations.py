from app.core.cache import AsyncTTLCache
from app.schemas.location import Location, LocationSearchResponse
from app.services.openmeteo import OpenMeteoClient

SEARCH_TTL = 24 * 60 * 60


class LocationService:
    def __init__(self, client: OpenMeteoClient) -> None:
        self._client = client
        self._cache: AsyncTTLCache[list[Location]] = AsyncTTLCache(SEARCH_TTL)

    async def search(self, query: str) -> LocationSearchResponse:
        async def load() -> list[Location]:
            payload = await self._client.geocode(query)
            return [
                Location(
                    name=r.name,
                    region=r.admin1,
                    country=r.country,
                    latitude=r.latitude,
                    longitude=r.longitude,
                    timezone=r.timezone,
                )
                for r in payload.results
            ]

        entry = await self._cache.get(query.casefold(), load)
        return LocationSearchResponse(query=query, results=entry.value)
