import asyncio
from typing import Annotated

from fastapi import APIRouter, Query, Request

from app.core.errors import AppError
from app.schemas import air as schemas

router = APIRouter(tags=["air"])

Latitude = Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)]
Longitude = Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)]


@router.get("/air/current", response_model=schemas.CurrentAir)
async def current(request: Request, lat: Latitude, lon: Longitude) -> schemas.CurrentAir:
    return await request.app.state.air.current(lat, lon)


@router.get("/air/forecast", response_model=schemas.ForecastAir)
async def forecast(
    request: Request, lat: Latitude, lon: Longitude, days: Annotated[int, Query(ge=1, le=5)] = 5
) -> schemas.ForecastAir:
    return await request.app.state.air.forecast(lat, lon, days)


@router.post("/compare", response_model=schemas.CompareResponse)
async def compare(request: Request, body: schemas.CompareRequest) -> schemas.CompareResponse:
    """Each city succeeds or fails on its own."""

    async def one(city: schemas.Coordinates) -> schemas.CompareResult:
        try:
            data = await request.app.state.air.current(city.latitude, city.longitude)
            return schemas.CompareResult(name=city.name, data=data)
        except AppError as exc:
            error = schemas.ErrorDetail(code=exc.code, message=exc.message)
            return schemas.CompareResult(name=city.name, error=error)

    return schemas.CompareResponse(results=await asyncio.gather(*map(one, body.locations)))
