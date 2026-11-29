from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    app_env: str = "development"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    gemini_api_key: SecretStr | None = None
    gemini_model: str | None = None
    rate_limit_per_minute: int = 60
    rate_limit_total_per_minute: int = 300
    chat_limit_per_minute: int = 5
    chat_limit_total_per_minute: int = 30
    # turn on only behind a proxy that sets X-Forwarded-For (Render does)
    trust_proxy_headers: bool = False

    @property
    def cors_origin_list(self) -> list[str]:
        origins = (o.strip().rstrip("/") for o in self.cors_origins.split(","))
        return [o for o in origins if o]


@lru_cache
def get_settings() -> Settings:
    return Settings()
