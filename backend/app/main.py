from collections.abc import Callable
from pathlib import Path
from fastapi import APIRouter, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import ValidationError
from sqlalchemy.orm import Session
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.staticfiles import StaticFiles

from app.api import auth, events, health, public
from app.api.errors import register_exception_handlers
from app.core.config import Settings, get_settings
from app.db.session import SessionLocal


class QRStaticFiles(StaticFiles):
    async def check_config(self) -> None:
        if self.directory is None or not Path(self.directory).is_dir():
            raise StarletteHTTPException(status_code=404, detail="Resource not found")


def create_app(
    settings: Settings | None = None,
    session_factory: Callable[[], Session] | None = None,
) -> FastAPI:
    if settings is None:
        settings = get_settings()

    app = FastAPI(title="Seminar Registration API")
    app.state.settings = settings
    app.state.session_factory = session_factory or SessionLocal

    register_exception_handlers(app)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    app.include_router(health.router)

    api_router = APIRouter(prefix="/api")
    api_router.include_router(auth.router)
    api_router.include_router(events.router)
    api_router.include_router(public.router)
    app.include_router(api_router)

    app.mount(
        "/static/qrcodes",
        QRStaticFiles(directory=settings.upload_dir, check_dir=False),
        name="qrcodes",
    )

    return app


try:
    app = create_app()
except ValidationError:
    app = None  # type: ignore[assignment]
