from functools import lru_cache
import re
from typing import Annotated

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

ORIGIN_RE = re.compile(r"^https?://[^/\s]+$")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str
    cors_origins: Annotated[list[str], NoDecode]
    firebase_service_account_json: str | None = None
    organizer_allowlist: Annotated[list[str], NoDecode] = []
    resend_api_key: str | None = None
    resend_from: str | None = None

    @field_validator("organizer_allowlist", mode="before")
    @classmethod
    def split_allowlist(cls, v: str | list[str] | None) -> list[str]:
        if not v:
            return []
        items = [e.strip().lower() for e in (v.split(",") if isinstance(v, str) else v) if e.strip()]
        return items

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, v: str | list[str]) -> list[str]:
        items = [o.strip() for o in (v.split(",") if isinstance(v, str) else v) if o.strip()]
        if not items:
            raise ValueError("CORS_ORIGINS must list at least one origin")
        for o in items:
            if o == "*" or not ORIGIN_RE.fullmatch(o):
                raise ValueError(f"invalid origin: {o!r}")
        return items


@lru_cache
def get_settings() -> Settings:
    return Settings()
