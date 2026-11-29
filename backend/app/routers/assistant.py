"""Chat over server-sent events: `token`, then `done`, or `error`."""

import json
import logging
from collections.abc import AsyncIterator

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse

from app.core.errors import AppError
from app.core.rate_limit import limit_chat, limit_requests
from app.schemas.assistant import AssistantStatus, ChatRequest
from app.services.assistant import build_context, conversation, system_prompt

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/assistant", tags=["assistant"])


def sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


@router.get("/status", response_model=AssistantStatus, dependencies=[Depends(limit_requests)])
async def status(request: Request) -> AssistantStatus:
    """Whether a key and model are set. Does not call Gemini or prove the key works."""
    return AssistantStatus(configured=request.app.state.gemini.configured)


@router.post("/chat", dependencies=[Depends(limit_chat)])
async def chat(request: Request, body: ChatRequest) -> StreamingResponse:
    gemini = request.app.state.gemini
    gemini.require_configured()

    async def events() -> AsyncIterator[str]:
        try:
            context = await build_context(request.app.state.air, body)
            async for text in gemini.stream(system_prompt(context), conversation(body)):
                yield sse("token", {"text": text})
            yield sse("done", {})
        except AppError as exc:
            yield sse("error", {"code": exc.code, "message": exc.message})
        except Exception:
            logger.exception("Chat failed")
            yield sse(
                "error", {"code": "internal_error", "message": "Something went wrong on our side."}
            )

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
