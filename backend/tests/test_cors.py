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


def test_500_preserves_cors_header_for_allowed_origin_only() -> None:
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
    )
    app = create_app(settings)

    @app.get("/_test/crash")
    def crash() -> None:
        raise RuntimeError("boom")

    client = TestClient(app, raise_server_exceptions=False)

    allowed = client.get("/_test/crash", headers={"Origin": "http://a.test"})
    assert allowed.status_code == 500
    assert allowed.headers.get("access-control-allow-origin") == "http://a.test"

    blocked = client.get("/_test/crash", headers={"Origin": "http://evil.test"})
    assert blocked.status_code == 500
    assert "access-control-allow-origin" not in blocked.headers
