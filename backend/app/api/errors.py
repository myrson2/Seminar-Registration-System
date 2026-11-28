import logging
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.errors import DomainError

logger = logging.getLogger(__name__)

STATUS_BY_CODE: dict[str, int] = {
    "invalid_token": 401,
    "organizer_not_allowed": 403,
    "event_not_found": 404,
    "registration_not_found": 404,
    "not_found": 404,
    "capacity_below_registration_count": 409,
    "event_closed": 409,
    "event_full": 409,
    "already_registered": 409,
    "wrong_event": 409,
    "validation_error": 422,
    "slug_generation_failed": 500,
    "internal_error": 500,
}

HTTP_CODE = {
    400: "bad_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    405: "method_not_allowed",
}


def envelope(
    status: int, code: str, message: str, details: list[dict[str, Any]] | None = None
) -> JSONResponse:
    content: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        content["details"] = details
    return JSONResponse(status_code=status, content=content)


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(StarletteHTTPException)
    async def http_exception_handler(
        request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        if exc.status_code == 404:
            return envelope(404, "not_found", "Resource not found")
        if exc.status_code == 405:
            return envelope(405, "method_not_allowed", "Method not allowed")
        if exc.status_code == 401 and exc.detail == "invalid_token":
            return envelope(401, "invalid_token", "Invalid or missing authentication token")

        code = HTTP_CODE.get(exc.status_code, "http_error")
        message = (
            exc.detail
            if isinstance(exc.detail, str) and exc.detail
            else "HTTP error"
        )
        return envelope(exc.status_code, code, message)

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            {"field": ".".join(map(str, err["loc"])), "message": err["msg"]}
            for err in exc.errors()
        ]
        return envelope(
            422,
            "validation_error",
            "Request validation failed",
            details=details,
        )

    @app.exception_handler(DomainError)
    async def domain_error_handler(
        request: Request, exc: DomainError
    ) -> JSONResponse:
        status = STATUS_BY_CODE.get(exc.code)
        if status is not None:
            return envelope(status, exc.code, exc.message)
        logger.warning(
            "unregistered DomainError code: %s on %s %s",
            exc.code,
            request.method,
            request.url.path,
        )
        return envelope(500, "internal_error", "Internal server error")

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(
        request: Request, exc: Exception
    ) -> JSONResponse:
        logger.exception(
            "unhandled %s %s: %s",
            request.method,
            request.url.path,
            exc.__class__.__name__,
        )
        response = envelope(500, "internal_error", "Internal server error")
        origin = request.headers.get("origin")
        settings = getattr(request.app.state, "settings", None)
        if origin and settings and origin in settings.cors_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Vary"] = "Origin"
        return response
