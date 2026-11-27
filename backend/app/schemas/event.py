from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator


def _ensure_naive(dt: datetime | None, field_name: str) -> None:
    if dt is not None and dt.tzinfo is not None:
        raise ValueError(f"{field_name} must be a naive local datetime without timezone offset")


class EventCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str = Field(min_length=1, max_length=255)
    description: str | None = None
    location: str = Field(min_length=1, max_length=255)
    starts_at: datetime
    ends_at: datetime
    capacity: int = Field(gt=0)

    @model_validator(mode="after")
    def validate_times(self) -> "EventCreate":
        _ensure_naive(self.starts_at, "starts_at")
        _ensure_naive(self.ends_at, "ends_at")
        if self.starts_at >= self.ends_at:
            raise ValueError("starts_at must be strictly before ends_at")
        return self


class EventUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=255)
    description: str | None = None
    location: str | None = Field(default=None, min_length=1, max_length=255)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    capacity: int | None = Field(default=None, gt=0)
    status: Literal["open", "closed"] | None = None

    @model_validator(mode="after")
    def validate_times(self) -> "EventUpdate":
        _ensure_naive(self.starts_at, "starts_at")
        _ensure_naive(self.ends_at, "ends_at")
        if self.starts_at is not None and self.ends_at is not None:
            if self.starts_at >= self.ends_at:
                raise ValueError("starts_at must be strictly before ends_at")
        return self


class EventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    description: str | None = None
    location: str
    starts_at: datetime
    ends_at: datetime
    capacity: int
    status: str
    registered_count: int = 0
    created_at: datetime
    updated_at: datetime


class EventSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    slug: str
    title: str
    starts_at: datetime
    status: str
    registered_count: int = 0
    capacity: int


class AttendeeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    organization: str | None = None
    contact_number: str
    qr_token: str
    email_status: str
    registered_at: datetime
    checked_in_at: datetime | None = None


class ResendOut(BaseModel):
    registration_id: int
    email_status: str
