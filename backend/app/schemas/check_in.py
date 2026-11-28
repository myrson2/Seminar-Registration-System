from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, field_validator

from app.core.qr import is_uuid4_token


class CheckInRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str

    @field_validator("token")
    @classmethod
    def validate_token(cls, value: str) -> str:
        if not is_uuid4_token(value):
            raise ValueError("token must be a canonical lowercase UUID4")
        return value


class CheckInAttendee(BaseModel):
    full_name: str
    email: str
    checked_in_at: datetime


class CheckInResult(BaseModel):
    result: Literal["checked_in", "already_checked_in"]
    checked_in_at: datetime
    attendee: CheckInAttendee
