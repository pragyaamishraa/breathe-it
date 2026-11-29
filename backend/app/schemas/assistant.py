from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.air import Coordinates


class ChatPlace(Coordinates):
    # the name is only a label; long ones are shortened rather than rejected
    name: str = Field(min_length=1, max_length=200)


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=20_000)


class ChatRequest(BaseModel):
    """Matches frontend/src/features/assistant/useChat.ts.

    Any readings a client adds are ignored: the server fetches its own.
    """

    location: ChatPlace
    message: str = Field(max_length=500)
    history: list[ChatTurn] = Field(default_factory=list, max_length=12)
    # optional: the user's saved comparison cities (names and coordinates only)
    compare_with: list[ChatPlace] = Field(default_factory=list, max_length=4)

    @field_validator("message")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("empty message")
        return value.strip()


class AssistantStatus(BaseModel):
    configured: bool
