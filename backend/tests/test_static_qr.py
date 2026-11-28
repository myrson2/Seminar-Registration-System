from pathlib import Path
from starlette.testclient import TestClient

from app.core.config import Settings
from app.core.qr import ensure_qr_png
from app.main import create_app

CANONICAL_UUID = "550e8400-e29b-41d4-a716-446655440000"


def test_static_qr_serving_success_and_missing(tmp_path: Path) -> None:
    upload_dir = tmp_path / "qrcodes"
    settings = Settings(
        _env_file=None,
        database_url="mysql+pymysql://u:p@db/x",
        cors_origins="http://a.test",
        upload_dir=str(upload_dir),
    )
    app = create_app(settings)
    client = TestClient(app)

    # 1. Directory doesn't exist yet -> should return 404, not 500
    resp_no_dir = client.get(f"/static/qrcodes/{CANONICAL_UUID}.png")
    assert resp_no_dir.status_code == 404
    assert resp_no_dir.json() == {
        "code": "not_found",
        "message": "Resource not found",
    }

    # 2. Create the file and check success
    ensure_qr_png(upload_dir, CANONICAL_UUID)
    resp_ok = client.get(f"/static/qrcodes/{CANONICAL_UUID}.png")
    assert resp_ok.status_code == 200
    assert resp_ok.headers["content-type"] == "image/png"
    assert resp_ok.content.startswith(b"\x89PNG\r\n\x1a\n")

    # 3. Missing file in existing directory -> 404
    missing_uuid = "00000000-0000-4000-8000-000000000000"
    resp_missing = client.get(f"/static/qrcodes/{missing_uuid}.png")
    assert resp_missing.status_code == 404
    assert resp_missing.json() == {
        "code": "not_found",
        "message": "Resource not found",
    }
