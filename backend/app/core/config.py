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
