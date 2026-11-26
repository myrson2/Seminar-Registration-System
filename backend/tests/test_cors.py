from starlette.testclient import TestClient

from app.core.config import Settings
from app.main import create_app


def test_preflight_from_allowed_origin() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test, https://b.test",
    )
    client = TestClient(create_app(settings))
    response = client.options(
        "/health",
        headers={
            "Origin": "http://a.test",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://a.test"


def test_preflight_from_unknown_origin_not_allowed() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test, https://b.test",
    )
    client = TestClient(create_app(settings))
    response = client.options(
        "/health",
        headers={
            "Origin": "http://evil.test",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in response.headers
