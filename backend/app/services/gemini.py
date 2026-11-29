"""The only module that talks to Gemini."""

import asyncio
import logging
from collections.abc import AsyncIterator
from typing import Any

from google import genai
from google.genai import errors, types

from app.core.config import Settings
from app.core.errors import AppError

logger = logging.getLogger(__name__)

FIRST_CHUNK_TIMEOUT = 30.0
NEXT_CHUNK_TIMEOUT = 20.0
REQUEST_TIMEOUT_MS = 60_000
# generous because some models spend part of this budget on internal reasoning
MAX_OUTPUT_TOKENS = 2048
# SDK 3.x defaults to "v1", where some models are not found
API_VERSION = "v1beta"


def _error(code: str, message: str, status: int) -> AppError:
    return AppError(code, message, status)


def map_error(exc: Exception) -> AppError:
    """Turn any SDK failure into a safe message. Never echoes provider details."""
    if isinstance(exc, AppError):
        return exc
    if isinstance(exc, TimeoutError) or "Timeout" in type(exc).__name__:
        return _error("gemini_timeout", "The AI took too long to answer. Please try again.", 504)
    if isinstance(exc, errors.APIError):
        text = f"{exc.status} {exc.details}"
        if exc.code in (401, 403) or "API_KEY_INVALID" in text or "API key" in text:
            return _error(
                "gemini_auth",
                "The AI service key was rejected. The site owner needs to check it.",
                502,
            )
        if exc.code == 429:
            return _error(
                "gemini_quota", "The AI has reached its usage limit. Please try again later.", 429
            )
        if exc.code == 404:
            return _error("gemini_model", "The configured AI model is not available.", 502)
        if exc.code == 504:
            return _error(
                "gemini_timeout", "The AI took too long to answer. Please try again.", 504
            )
    return _error(
        "gemini_unavailable", "The AI service is unavailable right now. Please try again.", 502
    )


class GeminiService:
    def __init__(self, settings: Settings, client: Any | None = None) -> None:
        self._key = (
            settings.gemini_api_key.get_secret_value().strip() if settings.gemini_api_key else ""
        )
        self._model = (settings.gemini_model or "").strip()
        self._client = client

    @property
    def configured(self) -> bool:
        return bool(self._key and self._model)

    def require_configured(self) -> None:
        if not self.configured:
            raise _error(
                "gemini_not_configured", "The AI assistant is not set up on the server yet.", 503
            )

    def _get_client(self) -> Any:
        if self._client is None:
            self._client = genai.Client(
                api_key=self._key,
                http_options=types.HttpOptions(api_version=API_VERSION, timeout=REQUEST_TIMEOUT_MS),
            )
        return self._client

    async def stream(self, system: str, turns: list[tuple[str, str]]) -> AsyncIterator[str]:
        """Yield text pieces. `turns` are (role, text) with role "user" or "model"."""
        self.require_configured()
        contents = [types.Content(role=role, parts=[types.Part(text=text)]) for role, text in turns]
        config = types.GenerateContentConfig(
            system_instruction=system, max_output_tokens=MAX_OUTPUT_TOKENS
        )
        sent = False
        finish = ""
        try:
            chunks = await asyncio.wait_for(
                self._get_client().aio.models.generate_content_stream(
                    model=self._model, contents=contents, config=config
                ),
                FIRST_CHUNK_TIMEOUT,
            )
            iterator = chunks.__aiter__()
            while True:
                try:
                    chunk = await asyncio.wait_for(
                        anext(iterator), NEXT_CHUNK_TIMEOUT if sent else FIRST_CHUNK_TIMEOUT
                    )
                except StopAsyncIteration:
                    break
                for candidate in (chunk.candidates or [])[:1]:
                    finish = str(candidate.finish_reason or finish)
                if chunk.text:
                    sent = True
                    yield chunk.text
        except Exception as exc:
            error = map_error(exc)
            # class and code only: provider messages could contain sensitive detail
            logger.warning("Gemini failed: %s (%s)", type(exc).__name__, error.code)
            raise error from None
        if not sent:
            raise _error("gemini_no_reply", "The AI did not return an answer. Try rephrasing.", 502)
        if finish.endswith("MAX_TOKENS"):
            yield "\n\n(This reply was cut short.)"
