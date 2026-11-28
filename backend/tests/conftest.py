import pytest
from starlette.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

pytest_plugins = ["tests.support.db_fixtures"]


@pytest.fixture
def settings(tmp_path: pytest.TempPathFactory) -> Settings:
    return Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@unreachable.invalid:3306/seminar_registration",
        cors_origins="http://a.test",
        app_base_url="http://127.0.0.1:5173",
        upload_dir=str(tmp_path / "qrcodes"),
    )


@pytest.fixture
def client(settings: Settings) -> TestClient:
    app = create_app(settings)
    return TestClient(app)
