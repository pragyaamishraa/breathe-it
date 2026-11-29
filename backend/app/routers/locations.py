from typing import Annotated

from fastapi import APIRouter, Query, Request

from app.core.errors import AppError
from app.schemas.location import LocationSearchResponse

router = APIRouter(prefix="/locations", tags=["locations"])


@router.get("/search", response_model=LocationSearchResponse)
async def search(
    request: Request, q: Annotated[str, Query(max_length=80)]
) -> LocationSearchResponse:
    query = " ".join(q.split())
    if len(query) < 2:
        raise AppError("invalid_request", "Type at least 2 characters.", 422)
    return await request.app.state.locations.search(query)
