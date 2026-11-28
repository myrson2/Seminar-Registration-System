from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.validation import EMAIL_RE, normalize_public_registration_fields


class PublicEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    slug: str
    title: str
    description: str | None = None
    location: str
    starts_at: datetime
    ends_at: datetime
    capacity: int
    status: Literal["open", "closed"]
    registered_count: int = 0


class RegistrationCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=1, max_length=255)
    email: str = Field(min_length=1, max_length=255)
    organization: str | None = Field(default=None, max_length=255)
    contact_number: str = Field(min_length=1, max_length=64)

    @model_validator(mode="before")
    @classmethod
    def normalize_public_input(cls, value: Any) -> Any:
        if not isinstance(value, dict):
            return value
        return normalize_public_registration_fields(value)

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        if not EMAIL_RE.fullmatch(value):
            raise ValueError("Request validation failed")
        return value


class RegistrationReceipt(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    event_title: str
    registered_at: datetime
    email_status: str
